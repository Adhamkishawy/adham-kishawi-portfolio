import config from '@payload-config'
import { cacheLife, cacheTag } from 'next/cache'
import { getPayload } from 'payload'

import type { Locale } from '@/i18n/routing'
import {
  groupFaqByTopic,
  mapFaqEntries,
  selectServicesFaqEntries,
  type PublicFaqEntry,
  type PublicFaqGroup,
} from '@/lib/content/content-mappers'
import { CONTENT_CACHE_LIFE, withOutageFallback } from './shared'

export type { PublicFaqEntry, PublicFaqGroup } from '@/lib/content/content-mappers'

/**
 * Cached published FAQ readers (T045, US2, contracts/public-content.md).
 *
 * The `'use cache'` query is tagged `faq` (the tag the collection hooks drop
 * on every save/delete) with the shared content cache profile and reads the
 * Local API at `depth: 0` with `overrideAccess` and
 * `where: { status: { equals: 'published' } }` — drafts never enter a public
 * view model (FR-018). Grouping and the Services selection run outside the
 * cache on the already-cached entries.
 */
async function findPublishedFaqEntries(locale: Locale): Promise<PublicFaqEntry[]> {
  'use cache'
  cacheTag('faq')
  cacheLife(CONTENT_CACHE_LIFE)

  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'faq-entries',
    depth: 0,
    overrideAccess: true,
    limit: 200,
    sort: 'sortOrder',
    where: { status: { equals: 'published' } },
  })

  return mapFaqEntries(result.docs, locale)
}

/** Published FAQs grouped by topic in `FAQ_TOPICS_ORDER` (empty topics omitted). */
export async function getPublishedFaqGroups(locale: Locale): Promise<PublicFaqGroup[]> {
  return groupFaqByTopic(await findPublishedFaqEntries(locale))
}

/** The FAQ entries featured on the Services page. */
export async function getServicesFaqEntries(locale: Locale): Promise<PublicFaqEntry[]> {
  return selectServicesFaqEntries(await findPublishedFaqEntries(locale))
}

// --- Safe variants (withOutageFallback, src/lib/settings.ts contract) ---

/** Safe variant: `[]` on a transient data-store outage, error logged once per outage. */
export async function getPublishedFaqGroupsSafe(locale: Locale): Promise<PublicFaqGroup[]> {
  return withOutageFallback('faq-groups', () => getPublishedFaqGroups(locale), [])
}

/** Safe variant: `[]` on a transient data-store outage, error logged once per outage. */
export async function getServicesFaqEntriesSafe(locale: Locale): Promise<PublicFaqEntry[]> {
  return withOutageFallback('services-faq', () => getServicesFaqEntries(locale), [])
}
