import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import type { Locale } from '@/i18n/routing'
import { gateTestimonials, mapTestimonials, type PublicTestimonial } from './content-mappers'
import { CONTENT_CACHE_LIFE, withOutageFallback } from './shared'

export type { PublicTestimonial } from './content-mappers'

/**
 * Cached published testimonials reader (T061, US4, FR-021,
 * contracts/public-content.md).
 *
 * The `unstable_cache` query is tagged `testimonials` **and** `projects`: the
 * optional `relatedProject` join reads the published projects list, so a
 * project save/delete must refresh this reader too (data-model.md §1.4). Both
 * queries run at `depth: 0` with `overrideAccess` and
 * `where: { status: { equals: 'published' } }` — drafts never enter a public
 * view model (FR-018) — and the join happens in memory through the pure
 * `mapTestimonials`.
 *
 * The honesty gate runs INSIDE the cache: fewer than 2 published testimonials
 * returns `[]`, so no page ever caches or renders a single-quote section.
 */
const findGatedTestimonials = unstable_cache(
  async (locale: Locale): Promise<PublicTestimonial[]> => {
    const payload = await getPayload({ config })
    const [testimonials, projects] = await Promise.all([
      payload.find({
        collection: 'testimonials',
        depth: 0,
        overrideAccess: true,
        limit: 200,
        sort: 'sortOrder',
        where: { status: { equals: 'published' } },
      }),
      payload.find({
        collection: 'projects',
        depth: 0,
        overrideAccess: true,
        limit: 200,
        sort: 'sortOrder',
        where: { status: { equals: 'published' } },
      }),
    ])

    return gateTestimonials(mapTestimonials(testimonials.docs, projects.docs, locale))
  },
  ['published-testimonials'],
  { tags: ['testimonials', 'projects'], revalidate: CONTENT_CACHE_LIFE.revalidate },
)

/**
 * Published testimonials — but ONLY while at least 2 exist (FR-021); `[]`
 * otherwise, in every locale, from every caller.
 */
export async function getPublishedTestimonials(locale: Locale): Promise<PublicTestimonial[]> {
  return findGatedTestimonials(locale)
}

/** Safe variant: `[]` on a transient data-store outage, error logged once per outage. */
export async function getPublishedTestimonialsSafe(
  locale: Locale,
): Promise<PublicTestimonial[]> {
  return withOutageFallback('testimonials', () => getPublishedTestimonials(locale), [])
}
