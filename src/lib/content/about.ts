import config from '@payload-config'
import { cacheLife, cacheTag } from 'next/cache'
import { getPayload } from 'payload'

import type { Locale } from '@/i18n/routing'
import type { AboutProfile } from '@/payload-types'
import { CONTENT_CACHE_LIFE, readBilingual, withOutageFallback } from './shared'

/**
 * The single site-wide About & Resume profile (T032, US1,
 * contracts/public-content.md §2 `PublicAboutProfile`).
 */
export interface PublicAboutProfile {
  heroHeadline: string
  primaryCtaHiring: string
  primaryCtaClient: string
  story: string
  photo?: { src: string; alt: string }
  values: Array<{ title: string; description: string }>
  spokenLanguages: Array<{ language: string; level: string }>
  resumeSummary: string
  cvPdfEn?: string
  cvPdfAr?: string
}

function mapAboutProfile(doc: AboutProfile | null | undefined, locale: Locale): PublicAboutProfile {
  const photoSrc = typeof doc?.photoSrc === 'string' ? doc.photoSrc.trim() : ''
  const photoAlt = readBilingual(doc?.photoAlt, locale)
  const cvPdfEn = typeof doc?.cvPdfEn === 'string' ? doc.cvPdfEn.trim() : ''
  const cvPdfAr = typeof doc?.cvPdfAr === 'string' ? doc.cvPdfAr.trim() : ''

  return {
    heroHeadline: readBilingual(doc?.heroHeadline, locale),
    primaryCtaHiring: readBilingual(doc?.primaryCtaHiring, locale),
    primaryCtaClient: readBilingual(doc?.primaryCtaClient, locale),
    story: readBilingual(doc?.story, locale),
    // A photo always carries non-empty alt when it ships
    // (contracts/public-content.md §1.4, FR-025).
    ...(photoSrc && photoAlt ? { photo: { src: photoSrc, alt: photoAlt } } : {}),
    values: (doc?.values ?? [])
      .map((value) => ({
        title: readBilingual(value.title, locale),
        description: readBilingual(value.description, locale),
      }))
      .filter((value) => value.title && value.description),
    spokenLanguages: (doc?.spokenLanguages ?? [])
      .map((spoken) => ({
        language: readBilingual(spoken.language, locale),
        level: readBilingual(spoken.level, locale),
      }))
      .filter((spoken) => spoken.language && spoken.level),
    resumeSummary: readBilingual(doc?.resumeSummary, locale),
    ...(cvPdfEn ? { cvPdfEn } : {}),
    ...(cvPdfAr ? { cvPdfAr } : {}),
  }
}

/**
 * Cached `about-profile` reader (T032). Returns `null` while the global has
 * not been populated yet — no English headline (or none in the active locale)
 * means there is nothing honest to render, so the Home hero falls back to the
 * SiteSettings owner block (FR-021).
 */
export async function getPublicAboutProfile(locale: Locale): Promise<PublicAboutProfile | null> {
  'use cache'
  cacheTag('about-profile')
  cacheLife(CONTENT_CACHE_LIFE)

  const payload = await getPayload({ config })
  const doc = await payload.findGlobal({
    slug: 'about-profile',
    depth: 0,
    overrideAccess: true,
  })

  if (!doc?.heroHeadline?.en || !doc?.heroHeadline?.[locale]) return null
  return mapAboutProfile(doc, locale)
}

/** Safe variant: `null` on a transient data-store outage, error logged once per outage. */
export async function getPublicAboutProfileSafe(locale: Locale): Promise<PublicAboutProfile | null> {
  return withOutageFallback('about-profile', () => getPublicAboutProfile(locale), null)
}
