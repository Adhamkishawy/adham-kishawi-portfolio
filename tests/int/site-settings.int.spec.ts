import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { getPayload, type Payload } from 'payload'

import config from '@payload-config'

import seedJson from '../../content/seed/site-settings.json'
import type { SiteSetting } from '../../src/payload-types'
import { mapSeedSettings, type SeedSettingsJson } from '../../src/seed/run-seed'

// T043: every save runs the afterChange hook, whose revalidateTag comes from
// next/cache — mocked here so the assertion is on the call itself.
const { revalidateTagMock } = vi.hoisted(() => ({ revalidateTagMock: vi.fn() }))
vi.mock('next/cache', () => ({
  revalidateTag: revalidateTagMock,
  unstable_cache: (fn: unknown) => fn,
  cacheTag: vi.fn(),
  cacheLife: vi.fn(),
}))

const seed = seedJson as SeedSettingsJson

/** The update payload shape (everything except Payload's own meta fields). */
type SettingsData = Omit<SiteSetting, 'id' | 'createdAt' | 'updatedAt'>

// US2: the dashboard must refuse invalid SiteSettings saves and say what to fix
// (FR-011 / FR-012). This file runs on its own fresh Miniflare D1 (tests/int/setup.ts)
// and never touches users, unlike seed.int.spec.ts.
describe('SiteSettings validation (US2: dashboard saves)', () => {
  let payload: Payload
  let originalSiteUrl: string | undefined
  let originalRevalidateSecret: string | undefined

  beforeAll(async () => {
    // Keep the test hermetic: with these unset, the afterChange hook (T043) never
    // POSTs to the live site, whatever the developer's .env contains.
    originalSiteUrl = process.env.PUBLIC_SITE_URL
    originalRevalidateSecret = process.env.REVALIDATE_SECRET
    delete process.env.PUBLIC_SITE_URL
    delete process.env.REVALIDATE_SECRET

    payload = await getPayload({ config })
    // Canary for the isolation contract: this file must not share a database with
    // seed.int.spec.ts, which creates exactly one owner user in its own D1.
    const users = await payload.count({ collection: 'users', overrideAccess: true })
    expect(users.totalDocs).toBe(0)
  })

  afterAll(() => {
    if (originalSiteUrl !== undefined) {
      process.env.PUBLIC_SITE_URL = originalSiteUrl
    }
    if (originalRevalidateSecret !== undefined) {
      process.env.REVALIDATE_SECRET = originalRevalidateSecret
    }
  })

  /** A full, valid settings object (data-model.md §1) every save starts from. */
  const validSettings = (): SettingsData => mapSeedSettings(seed)

  const save = (data: SettingsData) =>
    payload.updateGlobal({ slug: 'site-settings', overrideAccess: true, data })

  /** Runs the save and returns the rejection text (message + serialized error data). */
  async function rejectionText(data: SettingsData): Promise<string> {
    try {
      await save(data)
    } catch (error) {
      const err = error as { message?: unknown; data?: unknown }
      let details = ''
      try {
        details = JSON.stringify(err.data ?? {})
      } catch {
        details = '[unserializable]'
      }
      return `${String(err.message ?? '')} ${details}`
    }
    throw new Error('Expected the save to be rejected, but Payload accepted it')
  }

  it('rejects a save with the Arabic role empty and names Arabic (FR-011)', async () => {
    const text = await rejectionText({
      ...validSettings(),
      ownerRole: { en: 'Web Developer', ar: '' },
    })
    expect(text).toMatch(/Arabic|العربي/)
  })

  it('rejects an invalid email and the rejection comes from our validator (FR-012)', async () => {
    const settings = validSettings()
    const text = await rejectionText({
      ...settings,
      contact: { ...settings.contact, email: 'not-an-email' },
    })
    expect(text).toContain('name@example.com')
  })

  it('rejects a local-format phone with the E.164 example (FR-012)', async () => {
    const settings = validSettings()
    const text = await rejectionText({
      ...settings,
      contact: { ...settings.contact, phone: '01031445949' },
    })
    expect(text).toContain('+201031445949')
  })

  it('rejects a GitHub link from the wrong site and names the expected form (FR-012)', async () => {
    const settings = validSettings()
    const text = await rejectionText({
      ...settings,
      social: { ...settings.social, github: 'http://gitlab.com/x' },
    })
    expect(text).toContain('github.com/username')
  })

  it('accepts an empty optional social link (FR-014)', async () => {
    const settings = validSettings()
    const saved = await save({
      ...settings,
      social: { ...settings.social, facebook: '' },
    })
    expect(saved.social?.facebook).toBe('')
  })

  it('stores the email trimmed and lowercased (FR-012)', async () => {
    const settings = validSettings()
    const saved = await save({
      ...settings,
      contact: { ...settings.contact, email: '  AdhamKishawi@GMAIL.com ' },
    })
    expect(saved.contact?.email).toBe('adhamkishawi@gmail.com')
  })

  it('rejects an availability note with only one locale and names Arabic (FR-011)', async () => {
    const settings = validSettings()
    const text = await rejectionText({
      ...settings,
      availability: {
        ...settings.availability,
        note: { en: 'Available from January 2027', ar: '' },
      },
    })
    expect(text).toMatch(/Arabic|العربي/)
  })

  it('rejects out-of-range season, ambientEffects, and availability values (FR-010 / FR-015)', async () => {
    await expect(
      save({ ...validSettings(), activeSeason: 'monsoon' as SiteSetting['activeSeason'] }),
    ).rejects.toThrow()
    await expect(
      save({ ...validSettings(), ambientEffects: 'extreme' as SiteSetting['ambientEffects'] }),
    ).rejects.toThrow()
    await expect(
      save({
        ...validSettings(),
        availability: {
          ...validSettings().availability,
          status: 'busy' as SiteSetting['availability']['status'],
        },
      }),
    ).rejects.toThrow()
  })

  it('persists SiteSettings.ambientEffects across off, subtle, normal and revalidates cache (T008)', async () => {
    for (const level of ['off', 'normal', 'subtle'] as const) {
      revalidateTagMock.mockClear()
      const saved = await save({ ...validSettings(), ambientEffects: level })
      expect(saved.ambientEffects).toBe(level)
      expect(revalidateTagMock).toHaveBeenCalledWith('site-settings', { expire: 0 })
    }
  })
})
