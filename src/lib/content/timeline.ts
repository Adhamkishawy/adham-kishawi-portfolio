import config from '@payload-config'
import { cacheLife, cacheTag } from 'next/cache'
import { getPayload } from 'payload'

import type { Locale } from '@/i18n/routing'
import { mapTimelineEntries, type PublicTimelineEntry } from '@/lib/content/content-mappers'
import { CONTENT_CACHE_LIFE, withOutageFallback } from './shared'

export type { PublicTimelineEntry } from '@/lib/content/content-mappers'

/** What the About page and the Resume render: the two timeline lists. */
export type PublicTimeline = {
  experience: PublicTimelineEntry[]
  education: PublicTimelineEntry[]
}

/** The safe empty timeline used as the outage fallback. */
const EMPTY_TIMELINE: PublicTimeline = { experience: [], education: [] }

/**
 * Cached published timeline reader (T043, US2, contracts/public-content.md).
 *
 * Same contract as the other readers: a `'use cache'` function tagged
 * `timeline` (the tag the collection hooks drop on every save/delete) with the
 * shared content cache profile, reading the Local API at `depth: 0` with
 * `overrideAccess` and `where: { status: { equals: 'published' } }` — drafts
 * never enter a public view model (FR-018).
 */
export async function getPublishedTimeline(locale: Locale): Promise<PublicTimeline> {
  'use cache'
  cacheTag('timeline')
  cacheLife(CONTENT_CACHE_LIFE)

  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'timeline-entries',
    depth: 0,
    overrideAccess: true,
    limit: 200,
    sort: 'sortOrder',
    where: { status: { equals: 'published' } },
  })

  return mapTimelineEntries(result.docs, locale)
}

/** Safe variant: empty lists on a transient data-store outage, error logged once per outage. */
export async function getPublishedTimelineSafe(locale: Locale): Promise<PublicTimeline> {
  return withOutageFallback('timeline', () => getPublishedTimeline(locale), EMPTY_TIMELINE)
}
