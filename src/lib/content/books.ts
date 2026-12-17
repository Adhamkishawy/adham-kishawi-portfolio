import { unstable_cache } from 'next/cache'
import { getSharedPayload } from '@/lib/payload-singleton'

import type { Locale } from '@/i18n/routing'
import { mapBooks, type PublicBook } from '@/lib/content/content-mappers'
import { CONTENT_CACHE_LIFE, withOutageFallback } from './shared'

export type { PublicBook } from '@/lib/content/content-mappers'

/**
 * Cached published bookshelf reader (About page, "My bookshelf / مكتبتي").
 *
 * Same contract as every content reader: tagged `books` (the tag the
 * collection hooks drop on every save/delete), the shared CONTENT_CACHE_LIFE
 * window, a `depth: 0` Local API read with `overrideAccess`, and only
 * `status: 'published'` rows — drafts never reach the page.
 */
const findPublishedBooks = unstable_cache(
  async (locale: Locale): Promise<PublicBook[]> => {
    const payload = await getSharedPayload()
    const result = await payload.find({
      collection: 'books',
      depth: 0,
      overrideAccess: true,
      limit: 200,
      sort: 'shelfOrder',
      where: { status: { equals: 'published' } },
    })

    return mapBooks(result.docs, locale)
  },
  ['published-books'],
  { tags: ['books'], revalidate: CONTENT_CACHE_LIFE.revalidate },
)

export async function getPublishedBooks(locale: Locale): Promise<PublicBook[]> {
  return findPublishedBooks(locale)
}

/** Safe variant: `[]` on a transient data-store outage (the shelf then omits itself). */
export async function getPublishedBooksSafe(locale: Locale): Promise<PublicBook[]> {
  return withOutageFallback('books', () => getPublishedBooks(locale), [])
}
