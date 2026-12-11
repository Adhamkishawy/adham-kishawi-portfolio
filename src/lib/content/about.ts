import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import type { Locale } from '@/i18n/routing'
import { mapAboutProfile, type PublicAboutProfile } from './content-mappers'
import { CONTENT_CACHE_LIFE, withOutageFallback } from './shared'

export type { PublicAboutProfile } from './content-mappers'

/**
 * Cached `about-profile` reader (T032). Returns `null` while the global has
 * not been populated yet — no English headline (or none in the active locale)
 * means there is nothing honest to render, so the Home hero falls back to the
 * SiteSettings owner block (FR-021). The pure `mapAboutProfile` lives in
 * `content-mappers.ts` so the honesty unit tests stay node-only.
 */
const readPublicAboutProfile = unstable_cache(
  async (locale: Locale): Promise<PublicAboutProfile | null> => {
    const payload = await getPayload({ config })
    const doc = await payload.findGlobal({
      slug: 'about-profile',
      depth: 0,
      overrideAccess: true,
    })

    if (!doc?.heroHeadline?.en || !doc?.heroHeadline?.[locale]) return null
    return mapAboutProfile(doc, locale)
  },
  ['public-about-profile'],
  { tags: ['about-profile'], revalidate: CONTENT_CACHE_LIFE.revalidate },
)

export async function getPublicAboutProfile(locale: Locale): Promise<PublicAboutProfile | null> {
  return readPublicAboutProfile(locale)
}

/** Safe variant: `null` on a transient data-store outage, error logged once per outage. */
export async function getPublicAboutProfileSafe(locale: Locale): Promise<PublicAboutProfile | null> {
  return withOutageFallback('about-profile', () => getPublicAboutProfile(locale), null)
}
