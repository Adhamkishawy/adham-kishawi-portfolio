import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import Ajv2020 from 'ajv/dist/2020'
import { describe, expect, it, vi } from 'vitest'

import { mapSiteSettings } from '@/lib/settings'
import type { SiteSetting } from '@/payload-types'

// Only the pure mapper is under test here. Importing the real @payload-config
// would boot wrangler's getPlatformProxy (Miniflare) at import time, which the
// unit project is not set up for — and these tests never reach getPayload,
// so an inert mock config is enough.
vi.mock('@payload-config', () => ({ default: {} }))

const schemaPath = fileURLToPath(
  new URL('../../specs/001-site-foundation/contracts/public-settings.schema.json', import.meta.url),
)
const schema = JSON.parse(readFileSync(schemaPath, 'utf8'))

// ajv-formats is not installed in this repo, so format assertions
// (email/uri/date-time) are skipped on purpose: types, enums, patterns
// and lengths are still enforced.
const validate = new Ajv2020({ strict: false, validateFormats: false }).compile(schema)

// Obviously fake fixture data — never real personal data.
const doc: SiteSetting = {
  id: 1,
  ownerName: { en: 'Test Owner', ar: 'مالك تجريبي' },
  ownerRole: { en: 'Web Developer', ar: 'مطور ويب' },
  ownerIntro: {
    en: 'A short intro used only by unit tests.',
    ar: 'مقدمة قصيرة للاختبارات فقط.',
  },
  contact: {
    email: 'test-owner@example.com',
    phone: '+201000000000',
    whatsappPrefill: {
      en: 'Hello, I found your portfolio.',
      ar: 'أهلاً، وصلت للبورتفوليو بتاعك.',
    },
    responseTimePromise: {
      en: 'I reply within one business day.',
      ar: 'بردّ خلال يوم عمل واحد.',
    },
  },
  social: {
    linkedin: 'https://www.linkedin.com/in/test-owner',
    github: 'https://github.com/test-owner',
    facebook: '',
    instagram: null,
  },
  availability: {
    status: 'limited',
    note: { en: 'One slot left.', ar: 'مكان واحد فاضل.' },
  },
  activeSeason: 'winter',
  ambientEffects: 'subtle',
  updatedAt: '2026-12-09T10:30:00.000Z',
}

const LOCALES = ['en', 'ar'] as const

describe('mapSiteSettings', () => {
  it('validates against the public-settings contract for both locales', () => {
    for (const locale of LOCALES) {
      const ok = validate(mapSiteSettings(doc, locale))
      expect(ok, `locale ${locale}: ${JSON.stringify(validate.errors)}`).toBe(true)
    }
  })

  it('omits empty social links and keeps the set ones', () => {
    for (const locale of LOCALES) {
      const social = mapSiteSettings(doc, locale).social

      expect(social).not.toHaveProperty('facebook') // empty string in the doc
      expect(social).not.toHaveProperty('instagram') // null in the doc
      expect(social.linkedin).toBe(doc.social?.linkedin)
      expect(social.github).toBe(doc.social?.github)
    }
  })

  it('sets dir per locale and resolves the localized owner name', () => {
    expect(mapSiteSettings(doc, 'en').dir).toBe('ltr')

    const ar = mapSiteSettings(doc, 'ar')
    expect(ar.dir).toBe('rtl')
    expect(ar.owner.name).toBe('مالك تجريبي')
  })

  it('maps ambientEffects across off/subtle/normal and falls back to subtle when missing', () => {
    for (const level of ['off', 'subtle', 'normal'] as const) {
      const mapped = mapSiteSettings({ ...doc, ambientEffects: level }, 'en')
      expect(mapped.ambientEffects).toBe(level)
      expect(validate(mapped), `${level}: ${JSON.stringify(validate.errors)}`).toBe(true)
    }

    const { ambientEffects: _omitted, ...legacyDoc } = doc
    const fallbackMapped = mapSiteSettings(legacyDoc as Partial<SiteSetting>, 'ar')
    expect(fallbackMapped.ambientEffects).toBe('subtle')
    expect(validate(fallbackMapped), `legacy fallback: ${JSON.stringify(validate.errors)}`).toBe(true)
  })

  it('resolves responseTimePromise per locale and falls back safely for legacy rows', () => {
    expect(mapSiteSettings(doc, 'en').contact.responseTimePromise).toBe(
      'I reply within one business day.',
    )
    expect(mapSiteSettings(doc, 'ar').contact.responseTimePromise).toBe(
      'بردّ خلال يوم عمل واحد.',
    )

    const legacyDoc: Partial<SiteSetting> = { ...doc, contact: { ...doc.contact! } }
    delete legacyDoc.contact?.responseTimePromise
    for (const locale of LOCALES) {
      const mapped = mapSiteSettings(legacyDoc, locale)
      expect(mapped.contact.responseTimePromise.length).toBeGreaterThan(0)
      expect(validate(mapped), `legacy ${locale}: ${JSON.stringify(validate.errors)}`).toBe(true)
    }
  })

  it('maps showServicePrices: true only when the toggle is on, false for off/legacy rows', () => {
    expect(mapSiteSettings({ ...doc, showServicePrices: true }, 'en').showServicePrices).toBe(true)
    expect(mapSiteSettings({ ...doc, showServicePrices: false }, 'ar').showServicePrices).toBe(false)
    expect(mapSiteSettings({ ...doc, showServicePrices: null }, 'en').showServicePrices).toBe(false)

    const { showServicePrices: _omitted, ...legacyDoc } = { ...doc, showServicePrices: true }
    const mapped = mapSiteSettings(legacyDoc, 'en')
    expect(mapped.showServicePrices).toBe(false)
    expect(validate(mapped), `legacy: ${JSON.stringify(validate.errors)}`).toBe(true)
  })

  it('maps mascotEnabled (default true) and mascotOnMobile (default false) safely', () => {
    expect(mapSiteSettings({ ...doc, mascotEnabled: true }, 'en').mascotEnabled).toBe(true)
    expect(mapSiteSettings({ ...doc, mascotEnabled: false }, 'ar').mascotEnabled).toBe(false)
    expect(mapSiteSettings({ ...doc, mascotEnabled: null }, 'en').mascotEnabled).toBe(true)

    expect(mapSiteSettings({ ...doc, mascotOnMobile: true }, 'ar').mascotOnMobile).toBe(true)
    expect(mapSiteSettings({ ...doc, mascotOnMobile: false }, 'en').mascotOnMobile).toBe(false)
    expect(mapSiteSettings({ ...doc, mascotOnMobile: null }, 'en').mascotOnMobile).toBe(false)

    const { mascotEnabled: _e, mascotOnMobile: _m, ...legacyDoc } = {
      ...doc,
      mascotEnabled: false,
      mascotOnMobile: true,
    }
    const mapped = mapSiteSettings(legacyDoc, 'ar')
    expect(mapped.mascotEnabled).toBe(true)
    expect(mapped.mascotOnMobile).toBe(false)
    expect(validate(mapped), `legacy mascot: ${JSON.stringify(validate.errors)}`).toBe(true)
  })
})
