import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { buildWhatsAppUrl } from '@/lib/whatsapp'
import type { SiteSetting } from '@/payload-types'

export interface PublicSiteSettings {
  locale: 'en' | 'ar'
  dir: 'ltr' | 'rtl'
  owner: {
    name: string
    role: string
    intro: string
  }
  contact: {
    email: string
    phone: string
    whatsappUrl: string
  }
  social: {
    linkedin?: string
    github?: string
    facebook?: string
    instagram?: string
  }
  availability: {
    status: 'available' | 'limited' | 'unavailable'
    note?: string
  }
  activeSeason: 'default' | 'winter' | 'spring' | 'summer' | 'autumn'
  updatedAt: string
}

type BilingualField = { en?: string | null; ar?: string | null } | null | undefined

const SOCIAL_KEYS = ['linkedin', 'github', 'facebook', 'instagram'] as const

function readString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function readBilingual(field: BilingualField, locale: 'en' | 'ar'): string {
  return readString(field?.[locale])
}

function readIsoString(value: unknown): string {
  if (typeof value === 'string') return value
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString()
  return ''
}

function normalizeAvailabilityStatus(
  value: unknown,
): PublicSiteSettings['availability']['status'] {
  switch (value) {
    case 'available':
    case 'limited':
    case 'unavailable':
      return value
    default:
      return 'available'
  }
}

function normalizeActiveSeason(value: unknown): PublicSiteSettings['activeSeason'] {
  switch (value) {
    case 'default':
    case 'winter':
    case 'spring':
    case 'summer':
    case 'autumn':
      return value
    default:
      return 'default'
  }
}

export function mapSiteSettings(
  doc: Partial<SiteSetting> | null | undefined,
  locale: 'en' | 'ar',
): PublicSiteSettings {
  const email = readString(doc?.contact?.email)
  const phone = readString(doc?.contact?.phone)
  const whatsappPrefill = readBilingual(doc?.contact?.whatsappPrefill, locale)
  const whatsappUrl = buildWhatsAppUrl(phone, whatsappPrefill)

  const social: PublicSiteSettings['social'] = {}
  for (const key of SOCIAL_KEYS) {
    const raw = doc?.social?.[key]
    if (typeof raw === 'string') {
      const trimmed = raw.trim()
      if (trimmed.length > 0) {
        social[key] = trimmed
      }
    }
  }

  const status = normalizeAvailabilityStatus(doc?.availability?.status)
  const note = readBilingual(doc?.availability?.note, locale).trim()
  const availability: PublicSiteSettings['availability'] = note ? { status, note } : { status }

  return {
    locale,
    dir: locale === 'ar' ? 'rtl' : 'ltr',
    owner: {
      name: readBilingual(doc?.ownerName, locale),
      role: readBilingual(doc?.ownerRole, locale),
      intro: readBilingual(doc?.ownerIntro, locale),
    },
    contact: {
      email,
      phone,
      whatsappUrl,
    },
    social,
    availability,
    activeSeason: normalizeActiveSeason(doc?.activeSeason),
    updatedAt: readIsoString(doc?.updatedAt),
  }
}

// The public site reads SiteSettings through the server-side local API with overrideAccess
// because the REST endpoint is owner-only and rejects unauthenticated requests (FR-019).
// It keeps throwing inside the cache so a failure is never cached (T045): every
// request retries D1 instead of serving a cached error.
const readPublicSettings = unstable_cache(
  async (locale: 'en' | 'ar'): Promise<PublicSiteSettings> => {
    const payload = await getPayload({ config })
    const doc = await payload.findGlobal({
      slug: 'site-settings',
      depth: 0,
      overrideAccess: true,
    })

    return mapSiteSettings(doc, locale)
  },
  ['public-site-settings'],
  { tags: ['site-settings'], revalidate: 60 },
)

export async function getPublicSettings(locale: 'en' | 'ar'): Promise<PublicSiteSettings> {
  return readPublicSettings(locale)
}

let settingsUnavailableLogged = false

/**
 * T045 (FR-022): what public pages call. With the data store unreachable on a cold
 * miss this returns null (callers render a localized fallback from the message
 * files) instead of throwing. The failure is logged once per outage, message only —
 * no stack, no query, nothing that could leak connection details.
 */
export async function getPublicSettingsSafe(
  locale: 'en' | 'ar',
): Promise<PublicSiteSettings | null> {
  try {
    const settings = await getPublicSettings(locale)
    settingsUnavailableLogged = false
    return settings
  } catch (error) {
    if (!settingsUnavailableLogged) {
      settingsUnavailableLogged = true
      console.error(
        `SiteSettings could not be read (showing the localized fallback): ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      )
    }
    return null
  }
}
