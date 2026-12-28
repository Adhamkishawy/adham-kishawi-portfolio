import { unstable_cache } from 'next/cache'

import type { Locale } from '@/i18n/routing'
import {
  DEFAULT_COMPANION_TOUR,
  STARTER_COMPANION_TOUR_DATA,
  TOUR_ROUTE_HREFS,
  mapCompanionTour,
  type PublicCompanionTour,
  type PublicTourBranch,
  type RawCompanionTourDoc,
  type TourBranchId,
  type TourRouteHref,
} from '@/lib/companion-tour-defaults'
import { CONTENT_CACHE_LIFE, readText, withOutageFallback } from '@/lib/content/shared'
import { getSharedPayload } from '@/lib/payload-singleton'

export {
  DEFAULT_COMPANION_TOUR,
  STARTER_COMPANION_TOUR_DATA,
  TOUR_ROUTE_HREFS,
  mapCompanionTour,
  readText,
  type PublicCompanionTour,
  type PublicTourBranch,
  type RawCompanionTourDoc,
  type TourBranchId,
  type TourRouteHref,
}

const readPublicCompanionTour = unstable_cache(
  async (locale: Locale): Promise<PublicCompanionTour> => {
    const payload = await getSharedPayload()
    const doc = (await payload.findGlobal({
      slug: 'companion-tour' as never,
      depth: 0,
      overrideAccess: true,
    })) as unknown as RawCompanionTourDoc
    return mapCompanionTour(doc, locale)
  },
  ['public-companion-tour-v4'],
  { tags: ['companion-tour'], revalidate: CONTENT_CACHE_LIFE.revalidate },
)

/** The dashboard's switch for the model's answers; on until Adham turns it off. */
const readModelAllowed = unstable_cache(
  async (): Promise<boolean> => {
    const payload = await getSharedPayload()
    const doc = (await payload.findGlobal({
      slug: 'companion-tour' as never,
      depth: 0,
      overrideAccess: true,
    })) as unknown as RawCompanionTourDoc
    return doc?.ask?.aiEnabled !== false
  },
  ['companion-model-allowed'],
  { tags: ['companion-tour'], revalidate: CONTENT_CACHE_LIFE.revalidate },
)

export async function isModelAllowed(): Promise<boolean> {
  return withOutageFallback('companion-model', readModelAllowed, false)
}

export async function getPublicCompanionTourSafe(locale: Locale): Promise<PublicCompanionTour> {
  return withOutageFallback(
    'companion-tour',
    () => readPublicCompanionTour(locale),
    DEFAULT_COMPANION_TOUR[locale],
  )
}
