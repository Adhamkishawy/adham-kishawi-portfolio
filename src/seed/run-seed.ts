import type { Payload } from 'payload'

import { normalizeAmbientEffectsLevel, type AmbientEffectsLevel, type SeasonId } from '@/lib/seasons'

import { seedContent, type SeedContentJson, type SeedContentResult } from './seed-content'

/**
 * Idempotent seed for US4/US5 (tasks T061–T068): fills a fresh environment with the owner
 * account, the approved settings and (optionally) the honest baseline content from
 * `content/seed/portfolio-content.json`, and never overwrites anything that already exists
 * (FR-021). Called from `src/seed/seed.ts` (`pnpm seed` / `pnpm seed:remote`), the 3101
 * e2e seed (WITHOUT content — it ships its own fixtures) and directly from the
 * integration tests.
 */

/**
 * Shape of `content/seed/site-settings.json`. Its keys differ from the SiteSettings global
 * (data-model.md §1): `owner.name/role/intro` map to the `ownerName/ownerRole/ownerIntro`
 * `{en, ar}` pairs, and only `contact.whatsapp.prefill` is stored — `number` and `link` are
 * derived values computed at read time (src/lib/whatsapp.ts) and are ignored here.
 */
export type SeedSettingsJson = {
  owner: {
    name: { en: string; ar: string }
    role: { en: string; ar: string }
    intro: { en: string; ar: string }
  }
  contact: {
    whatsapp: {
      number: string
      link: string
      prefill: { en: string; ar: string }
    }
    phone: string
    email: string
  }
  social: {
    linkedin: string
    github: string
    facebook: string
    instagram: string
  }
  availability: {
    status: 'available' | 'limited' | 'unavailable'
    note: { en: string; ar: string } | null
  }
  activeSeason: SeasonId
  ambientEffects?: AmbientEffectsLevel
}

export type SeedOptions = {
  /** Only required while the database has no users yet. */
  ownerEmail?: string
  ownerPassword?: string
  settings: SeedSettingsJson
  /**
   * Optional baseline portfolio content (US5, `portfolio-content.json`).
   * Skipped entirely when absent — callers with their own fixtures (the e2e
   * seed) and the older integration tests keep working unchanged.
   */
  content?: SeedContentJson
}

export type SeedResult = {
  settings: 'created' | 'kept'
  owner: 'created' | 'kept'
  /** Present only when `content` was passed (US5 baseline, per entity). */
  content?: SeedContentResult
}

/** What runSeed needs to know about the stored global (data-model.md §1). */
type StoredSettings = { ownerName?: { en?: string | null } | null } | null | undefined

/** Map the approved JSON onto the SiteSettings global fields (data-model.md §1). */
export function mapSeedSettings(json: SeedSettingsJson) {
  return {
    ownerName: json.owner.name,
    ownerRole: json.owner.role,
    ownerIntro: json.owner.intro,
    contact: {
      email: json.contact.email,
      phone: json.contact.phone,
      whatsappPrefill: json.contact.whatsapp.prefill,
      // 004 data-model.md §2: seeded once; the migration backfills the same
      // defaults for rows that already exist.
      responseTimePromise: {
        en: 'I usually reply within 24 hours.',
        ar: 'بردّ عادةً خلال ٢٤ ساعة.',
      },
    },
    social: json.social,
    availability: {
      status: json.availability.status,
      // `null` in the JSON means "no note": seed an empty pair, not a missing group.
      note: json.availability.note ?? { en: '', ar: '' },
    },
    activeSeason: json.activeSeason,
    ambientEffects: normalizeAmbientEffectsLevel(json.ambientEffects),
  }
}

export async function runSeed(payload: Payload, opts: SeedOptions): Promise<SeedResult> {
  const [{ totalDocs: userCount }, stored] = await Promise.all([
    payload.count({ collection: 'users', overrideAccess: true }),
    payload.findGlobal({ slug: 'site-settings', overrideAccess: true }),
  ])

  // Decide by content first, so a missing owner credential fails before anything is written.
  // Owner (data-model.md §2): exactly one account, created only when none exists.
  const createOwner = userCount === 0
  if (createOwner && (!opts.ownerEmail || !opts.ownerPassword)) {
    throw new Error('OWNER_EMAIL and OWNER_PASSWORD must be set to create the owner account')
  }

  // A Payload global always "exists" (findGlobal returns field defaults), so judge by content:
  // no ownerName.en yet means the seed has never run (FR-021: after that, never overwrite).
  const createSettings = !((stored as StoredSettings)?.ownerName?.en ?? null)

  if (createSettings) {
    await payload.updateGlobal({
      slug: 'site-settings',
      data: mapSeedSettings(opts.settings),
      overrideAccess: true,
    })
  }

  if (createOwner && opts.ownerEmail && opts.ownerPassword) {
    await payload.create({
      collection: 'users',
      data: {
        email: opts.ownerEmail,
        password: opts.ownerPassword,
        // Required at create (T052): data-model.md defaults the dashboard language to en.
        preferredAdminLanguage: 'en',
      },
      overrideAccess: true,
    })
  }

  // US5 (T068): the optional baseline content — guarded per entity inside, so
  // re-runs never overwrite owner edits.
  const content = opts.content ? await seedContent(payload, opts.content) : undefined

  return {
    settings: createSettings ? 'created' : 'kept',
    owner: createOwner ? 'created' : 'kept',
    ...(content ? { content } : {}),
  }
}
