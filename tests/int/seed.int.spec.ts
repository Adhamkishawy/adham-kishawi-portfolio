import { beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import config from '@payload-config'

import { runSeed, type SeedSettingsJson } from '../../src/seed/run-seed'

import seedJson from '../../content/seed/site-settings.json'

// Fake credentials: never the real owner's (tests only).
const OWNER_EMAIL = 'owner@example.test'
const OWNER_PASSWORD = 'not-a-real-password'

const seed = seedJson as SeedSettingsJson

describe('runSeed (US4: fresh environments, idempotent)', () => {
  let payload: Payload

  beforeAll(async () => {
    // tests/int/setup.ts points WRANGLER_PERSIST_PATH at a fresh temp D1 per run. In dev/test
    // mode the D1 adapter pushes the schema itself during getPayload init (it records a
    // batch -1 "dev migration" row), so payload.db.migrate() is neither needed nor possible
    // here — it would stop on an interactive data-loss prompt against the pushed schema.
    payload = await getPayload({ config })
    // Fail fast with a clear error if the schema were ever missing.
    await payload.count({ collection: 'users', overrideAccess: true })
  })

  // Must run first, while the database still has zero users.
  it('throws a clear message when no user exists and OWNER_EMAIL/OWNER_PASSWORD are unset', async () => {
    await expect(runSeed(payload, { settings: seed })).rejects.toThrow(
      'OWNER_EMAIL and OWNER_PASSWORD must be set to create the owner account',
    )
  })

  it('seeds SiteSettings and the owner on a fresh database', async () => {
    const result = await runSeed(payload, {
      ownerEmail: OWNER_EMAIL,
      ownerPassword: OWNER_PASSWORD,
      settings: seed,
    })

    expect(result).toEqual({ settings: 'created', owner: 'created' })

    const settings = await payload.findGlobal({ slug: 'site-settings', overrideAccess: true })
    expect(settings?.ownerName).toEqual({ en: 'Adham Kishawi', ar: 'أدهم قيشاوي' })
    expect(settings?.ownerRole).toEqual({ en: 'Full-stack developer', ar: 'مطوّر Full-stack' })
    expect(settings?.ownerIntro).toEqual({
      en: 'Arabic and English from the first line of code, pages that open fast on any phone, and a dashboard so you can edit it all yourself.',
      ar: 'عربي وإنجليزي من أول سطر كود، وصفحات بتفتح بسرعة على أي موبايل، ولوحة تحكم تعدّل منها كل حاجة بنفسك.',
    })
    expect(settings?.contact).toMatchObject({
      email: 'adhamkishawi@gmail.com',
      phone: '+201031445949',
      whatsappPrefill: {
        en: 'Hi Adham, I came from your portfolio and ',
        ar: 'أهلاً أدهم، جاي من البورتفوليو بتاعك و',
      },
    })
    expect(settings?.social?.github).toBe('https://github.com/Adhamkishawy')
    expect(settings?.activeSeason).toBe('winter')
    expect(settings?.availability?.status).toBe('available')
    // The seed JSON has availability.note: null -> the stored pair stays empty.
    expect(settings?.availability?.note?.en ?? '').toBe('')
    expect(settings?.availability?.note?.ar ?? '').toBe('')

    const users = await payload.count({ collection: 'users', overrideAccess: true })
    expect(users.totalDocs).toBe(1)
  })

  it('keeps manual edits and does not duplicate the owner on re-run (FR-021)', async () => {
    await payload.updateGlobal({
      slug: 'site-settings',
      overrideAccess: true,
      data: { activeSeason: 'spring' },
    })

    const result = await runSeed(payload, {
      ownerEmail: OWNER_EMAIL,
      ownerPassword: OWNER_PASSWORD,
      settings: seed,
    })

    expect(result).toEqual({ settings: 'kept', owner: 'kept' })

    const settings = await payload.findGlobal({ slug: 'site-settings', overrideAccess: true })
    expect(settings?.activeSeason).toBe('spring')
    expect(settings?.ownerName).toEqual({ en: 'Adham Kishawi', ar: 'أدهم قيشاوي' })

    const users = await payload.count({ collection: 'users', overrideAccess: true })
    expect(users.totalDocs).toBe(1)
  })

  it('does not require OWNER_EMAIL/OWNER_PASSWORD once a user exists', async () => {
    const result = await runSeed(payload, { settings: seed })
    expect(result).toEqual({ settings: 'kept', owner: 'kept' })
  })
})
