import config from '@payload-config'
import { unstable_cache } from 'next/cache'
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
 * Same contract as the other readers: an `unstable_cache` helper tagged
 * `timeline` (the tag the collection hooks drop on every save/delete) with the
 * shared 60 s revalidate window, reading the Local API at `depth: 0` with
 * `overrideAccess` and `where: { status: { equals: 'published' } }` — drafts
 * never enter a public view model (FR-018).
 */
const readPublishedTimeline = unstable_cache(
  async (locale: Locale): Promise<PublicTimeline> => {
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
  },
  ['published-timeline'],
  { tags: ['timeline'], revalidate: CONTENT_CACHE_LIFE.revalidate },
)

export async function getPublishedTimeline(locale: Locale): Promise<PublicTimeline> {
  return readPublishedTimeline(locale)
}

/** Safe variant: empty lists on a transient data-store outage, error logged once per outage. */
export async function getPublishedTimelineSafe(locale: Locale): Promise<PublicTimeline> {
  return withOutageFallback('timeline', () => getPublishedTimeline(locale), EMPTY_TIMELINE)
}
