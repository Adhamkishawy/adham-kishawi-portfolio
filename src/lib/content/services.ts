import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import type { Locale } from '@/i18n/routing'
import {
  mapProcessSteps,
  mapServices,
  selectHomeServices,
  type PublicProcessStep,
  type PublicServiceOffer,
} from '@/lib/content/content-mappers'
import { CONTENT_CACHE_LIFE, withOutageFallback } from './shared'

export type { PublicProcessStep, PublicServiceOffer } from '@/lib/content/content-mappers'

/**
 * Cached published services & process-steps readers (T044, US2,
 * contracts/public-content.md).
 *
 * Every reader uses `unstable_cache` tagged `services` — the single tag
 * both collections share (data-model.md §1.4), so one revalidation drop
 * refreshes the whole Services page — with the shared 60 s revalidate window.
 * Queries run at `depth: 0` with `overrideAccess` and
 * `where: { status: { equals: 'published' } }` — drafts never enter a public
 * view model (FR-018).
 */
const readPublishedServices = unstable_cache(
  async (locale: Locale): Promise<PublicServiceOffer[]> => {
    const payload = await getPayload({ config })
    const result = await payload.find({
      collection: 'services',
      depth: 0,
      overrideAccess: true,
      limit: 200,
      sort: 'sortOrder',
      where: { status: { equals: 'published' } },
    })

    return mapServices(result.docs, locale)
  },
  ['published-services'],
  { tags: ['services'], revalidate: CONTENT_CACHE_LIFE.revalidate },
)

export async function getPublishedServices(locale: Locale): Promise<PublicServiceOffer[]> {
  return readPublishedServices(locale)
}

const readPublishedProcessSteps = unstable_cache(
  async (locale: Locale): Promise<PublicProcessStep[]> => {
    const payload = await getPayload({ config })
    const result = await payload.find({
      collection: 'process-steps',
      depth: 0,
      overrideAccess: true,
      limit: 200,
      sort: 'sortOrder',
      where: { status: { equals: 'published' } },
    })

    return mapProcessSteps(result.docs, locale)
  },
  ['published-process-steps'],
  { tags: ['services'], revalidate: CONTENT_CACHE_LIFE.revalidate },
)

/** The numbered "how we'll work" flow on the Services page. */
export async function getPublishedProcessSteps(locale: Locale): Promise<PublicProcessStep[]> {
  return readPublishedProcessSteps(locale)
}

// --- Safe variants (withOutageFallback, src/lib/settings.ts contract) ---

/** Safe variant: `[]` on a transient data-store outage, error logged once per outage. */
export async function getPublishedServicesSafe(locale: Locale): Promise<PublicServiceOffer[]> {
  return withOutageFallback('services', () => getPublishedServices(locale), [])
}

/** Safe variant: `[]` on a transient data-store outage, error logged once per outage. */
export async function getPublishedProcessStepsSafe(locale: Locale): Promise<PublicProcessStep[]> {
  return withOutageFallback('process-steps', () => getPublishedProcessSteps(locale), [])
}

/** The Home services strip (`featuredOnHome`, ≤ 3) — safe on outage. */
export async function getHomeServicesSafe(locale: Locale): Promise<PublicServiceOffer[]> {
  return withOutageFallback(
    'home-services',
    async () => selectHomeServices(await getPublishedServices(locale)),
    [],
  )
}
