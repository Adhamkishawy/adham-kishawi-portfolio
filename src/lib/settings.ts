import config from '@payload-config'
import { cacheLife, cacheTag } from 'next/cache'
import { getPayload } from 'payload'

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
  const phoneDigits = phone.replace(/^\+/, '')
  const whatsappUrl = phoneDigits
    ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(whatsappPrefill)}`
    : ''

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
export async function getPublicSettings(locale: 'en' | 'ar'): Promise<PublicSiteSettings> {
  'use cache'
  cacheTag('site-settings')
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 })

  const payload = await getPayload({ config })
  const doc = await payload.findGlobal({
    slug: 'site-settings',
    depth: 0,
    overrideAccess: true,
  })

  return mapSiteSettings(doc, locale)
}
