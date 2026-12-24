import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { mapSeedSettings, runSeed, type SeedSettingsJson } from '@/seed/run-seed'
import type { SeedContentJson } from '@/seed/seed-content'

const seedContent = vi.hoisted(() => vi.fn())
vi.mock('@/seed/seed-content', () => ({ seedContent }))

const settings = JSON.parse(
  readFileSync(join(process.cwd(), 'content/seed/site-settings.json'), 'utf8'),
) as SeedSettingsJson
const owner = { ownerEmail: 'owner@example.com', ownerPassword: 'not-a-real-password' }

function fakePayload({ users = 0, stored = {} as unknown } = {}) {
  const mocks = {
    count: vi.fn(async () => ({ totalDocs: users })),
    findGlobal: vi.fn(async () => stored),
    updateGlobal: vi.fn(),
    create: vi.fn(),
  }
  return { payload: mocks as never, mocks }
}

const seeded = { ownerName: { en: 'Someone' } }

beforeEach(() => seedContent.mockReset())

describe('mapSeedSettings', () => {
  it('maps the JSON onto the global fields, keeping both locales', () => {
    const data = mapSeedSettings(settings)
    expect(data).toMatchObject({
      ownerName: settings.owner.name,
      ownerRole: settings.owner.role,
      ownerIntro: settings.owner.intro,
      social: settings.social,
      activeSeason: settings.activeSeason,
    })
    expect(data.contact.whatsappPrefill).toEqual(settings.contact.whatsapp.prefill)
    expect(data.contact.responseTimePromise.en).toBeTruthy()
    expect(data.contact.responseTimePromise.ar).toBeTruthy()
  })

  it('does not store the derived WhatsApp number or link', () => {
    const { contact } = mapSeedSettings(settings)
    expect(Object.keys(contact).sort()).toEqual([
      'email',
      'phone',
      'responseTimePromise',
      'whatsappPrefill',
    ])
  })

  it('turns a null availability note into an empty pair and keeps a real one', () => {
    const note = { en: 'Busy', ar: 'مشغول' }
    const availability = (value: typeof note | null) =>
      mapSeedSettings({ ...settings, availability: { status: 'limited', note: value } })
        .availability
    expect(availability(null)).toEqual({ status: 'limited', note: { en: '', ar: '' } })
    expect(availability(note)).toEqual({ status: 'limited', note })
  })

  it('normalises the ambient effects level', () => {
    const level = (ambientEffects: unknown) =>
      mapSeedSettings({ ...settings, ambientEffects } as SeedSettingsJson).ambientEffects
    expect(level(undefined)).toBe('subtle')
    expect(level('loud')).toBe('subtle')
    expect(level('off')).toBe('off')
  })
})

describe('runSeed', () => {
  it('creates settings and the owner on a fresh database', async () => {
    const { payload, mocks } = fakePayload()
    await expect(runSeed(payload, { settings, ...owner })).resolves.toEqual({
      settings: 'created',
      owner: 'created',
    })
    expect(mocks.count).toHaveBeenCalledWith({ collection: 'users', overrideAccess: true })
    expect(mocks.updateGlobal).toHaveBeenCalledWith({
      slug: 'site-settings',
      data: mapSeedSettings(settings),
      overrideAccess: true,
    })
    expect(mocks.create).toHaveBeenCalledExactlyOnceWith({
      collection: 'users',
      data: {
        email: owner.ownerEmail,
        password: owner.ownerPassword,
        preferredAdminLanguage: 'en',
      },
      overrideAccess: true,
    })
    expect(seedContent).not.toHaveBeenCalled()
  })

  it('keeps both on a seeded database and needs no credentials', async () => {
    const { payload, mocks } = fakePayload({ users: 1, stored: seeded })
    await expect(runSeed(payload, { settings })).resolves.toEqual({
      settings: 'kept',
      owner: 'kept',
    })
    expect(mocks.updateGlobal).not.toHaveBeenCalled()
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('never adds a second account, even with credentials', async () => {
    const { payload, mocks } = fakePayload({ users: 1 })
    await expect(runSeed(payload, { settings, ...owner })).resolves.toEqual({
      settings: 'created',
      owner: 'kept',
    })
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it.each([
    ['nothing', {}],
    ['only an email', { ownerEmail: owner.ownerEmail }],
    ['only a password', { ownerPassword: owner.ownerPassword }],
    ['empty strings', { ownerEmail: '', ownerPassword: '' }],
  ])('fails before writing anything when given %s', async (_label, credentials) => {
    const { payload, mocks } = fakePayload()
    await expect(
      runSeed(payload, { settings, ...credentials, content: {} as SeedContentJson }),
    ).rejects.toThrow('OWNER_EMAIL and OWNER_PASSWORD must be set')
    expect(mocks.updateGlobal).not.toHaveBeenCalled()
    expect(mocks.create).not.toHaveBeenCalled()
    expect(seedContent).not.toHaveBeenCalled()
  })

  it('passes content to seedContent and returns its result', async () => {
    const content = {} as SeedContentJson
    seedContent.mockResolvedValue({ projects: 'created' })
    const { payload } = fakePayload({ users: 1, stored: seeded })
    await expect(runSeed(payload, { settings, content })).resolves.toEqual({
      settings: 'kept',
      owner: 'kept',
      content: { projects: 'created' },
    })
    expect(seedContent).toHaveBeenCalledExactlyOnceWith(payload, content)
  })

  it('does not create the owner when writing settings fails', async () => {
    const { payload, mocks } = fakePayload()
    mocks.updateGlobal.mockRejectedValue(new Error('invalid'))
    await expect(runSeed(payload, { settings, ...owner })).rejects.toThrow('invalid')
    expect(mocks.create).not.toHaveBeenCalled()
  })
})
