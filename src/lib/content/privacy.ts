import config from '@payload-config'
import { cacheLife, cacheTag } from 'next/cache'
import { getPayload } from 'payload'

import type { Locale } from '@/i18n/routing'
import { mapPrivacyPolicy, type PublicPrivacyPolicy } from '@/lib/content/content-mappers'
import { CONTENT_CACHE_LIFE, withOutageFallback } from './shared'

export type { PublicPrivacyPolicy } from '@/lib/content/content-mappers'

/**
 * Cached privacy-policy reader (T046, US2, contracts/public-content.md).
 *
 * Same contract as `getPublicAboutProfile`: a `'use cache'` function tagged
 * `privacy-policy` (the tag the global hook drops on every save) with the
 * shared content cache profile, reading the global at `depth: 0` with
 * `overrideAccess`. Returns `null` while the global is not populated in the
 * active locale — the page renders its localized fallback (FR-021).
 */
export async function getPublicPrivacyPolicy(locale: Locale): Promise<PublicPrivacyPolicy | null> {
  'use cache'
  cacheTag('privacy-policy')
  cacheLife(CONTENT_CACHE_LIFE)

  const payload = await getPayload({ config })
  const doc = await payload.findGlobal({
    slug: 'privacy-policy',
    depth: 0,
    overrideAccess: true,
  })

  return mapPrivacyPolicy(doc, locale)
}

/** Safe variant: `null` on a transient data-store outage, error logged once per outage. */
export async function getPublicPrivacyPolicySafe(
  locale: Locale,
): Promise<PublicPrivacyPolicy | null> {
  return withOutageFallback('privacy-policy', () => getPublicPrivacyPolicy(locale), null)
}
