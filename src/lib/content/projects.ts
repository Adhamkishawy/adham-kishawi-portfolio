import { unstable_cache } from 'next/cache'
import { getSharedPayload } from '@/lib/payload-singleton'

import type { Locale } from '@/i18n/routing'
import {
  mapCaseStudy,
  mapProjectCard,
  mapSkillGroupsAndSkills,
  selectFeaturedProjects,
  type PublicCaseStudy,
  type PublicProjectCard,
} from '@/lib/content/projects-mapper'
import { CONTENT_CACHE_LIFE, bySortOrder, withOutageFallback } from './shared'

export type { PublicCaseStudy, PublicProjectCard } from '@/lib/content/projects-mapper'

/** Demo projects (seed:dummy) fill the page while there are few real ones; production never shows them. */
const isPublicSlug = (slug: string) => process.env.NODE_ENV !== 'production' || !slug.startsWith('demo-')

/**
 * Cached published project readers (T031, US1, contracts/public-content.md).
 *
 * Every reader uses `unstable_cache` tagged `projects` **and** `skills`
 * (cards join skills, so a skill save must refresh them too) with the shared
 * CONTENT_CACHE_LIFE revalidate window. Queries run at `depth: 0` with `overrideAccess` and
 * `where: { status: { equals: 'published' } }` — drafts never enter a public
 * view model (FR-018) — and the skill relationship is joined in memory.
 */
async function findPublishedProjectDocs(locale: Locale) {
  const payload = await getSharedPayload()
  const [projects, skills, groups] = await Promise.all([
    payload.find({
      collection: 'projects',
      depth: 0,
      overrideAccess: true,
      limit: 200,
      sort: 'sortOrder',
      where: { status: { equals: 'published' } },
    }),
    payload.find({
      collection: 'skills',
      depth: 0,
      overrideAccess: true,
      limit: 200,
      sort: 'sortOrder',
      where: { status: { equals: 'published' } },
    }),
    payload.find({
      collection: 'skill-groups',
      depth: 0,
      overrideAccess: true,
      limit: 200,
      sort: 'sortOrder',
      where: { status: { equals: 'published' } },
    }),
  ])

  // Ascending `sortOrder` decides card order, featured slots and prev/next
  // neighbors; the in-memory sort makes the order deterministic even if the
  // query's tie-breaking ever changes.
  return {
    docs: projects.docs.filter((doc) => isPublicSlug(doc.slug)).sort(bySortOrder),
    skillsById: mapSkillGroupsAndSkills(groups.docs, skills.docs, locale).skillsById,
  }
}

const readPublishedProjects = unstable_cache(
  async (locale: Locale): Promise<PublicProjectCard[]> => {
    const { docs, skillsById } = await findPublishedProjectDocs(locale)
    return docs.map((doc) => mapProjectCard(doc, skillsById, locale))
  },
  ['published-projects'],
  { tags: ['projects', 'skills'], revalidate: CONTENT_CACHE_LIFE.revalidate },
)

/** All published projects as public cards, ordered by `sortOrder`. */
export async function getPublishedProjects(locale: Locale): Promise<PublicProjectCard[]> {
  return readPublishedProjects(locale)
}

const readPublishedProjectBySlug = unstable_cache(
  async (slug: string, locale: Locale): Promise<PublicCaseStudy | null> => {
    const { docs, skillsById } = await findPublishedProjectDocs(locale)
    const doc = docs.find((candidate) => candidate.slug === slug)
    if (!doc) return null
    return mapCaseStudy(doc, docs, skillsById, locale)
  },
  ['published-project-by-slug'],
  { tags: ['projects', 'skills'], revalidate: CONTENT_CACHE_LIFE.revalidate },
)

/**
 * One published case study by its language-neutral slug, with `prev` / `next`
 * computed across all published projects ordered by `sortOrder` (FR-007 part 9).
 * Unknown and draft slugs resolve to `null` — the page answers `notFound()`
 * (FR-009).
 */
export async function getPublishedProjectBySlug(
  slug: string,
  locale: Locale,
): Promise<PublicCaseStudy | null> {
  return readPublishedProjectBySlug(slug, locale)
}

const readPublishedProjectSlugs = unstable_cache(
  async (): Promise<string[]> => {
    const payload = await getSharedPayload()
    const result = await payload.find({
      collection: 'projects',
      depth: 0,
      overrideAccess: true,
      limit: 200,
      sort: 'sortOrder',
      where: { status: { equals: 'published' } },
    })
    return result.docs.map((doc) => doc.slug).filter(isPublicSlug)
  },
  ['published-project-slugs'],
  { tags: ['projects'], revalidate: CONTENT_CACHE_LIFE.revalidate },
)

/** The language-neutral slugs of every published project (`generateStaticParams`). */
export async function getPublishedProjectSlugs(): Promise<string[]> {
  return readPublishedProjectSlugs()
}

// --- Safe variants (withOutageFallback, src/lib/settings.ts contract) ---

/** Safe variant: `[]` on a transient data-store outage, error logged once per outage. */
export async function getPublishedProjectsSafe(locale: Locale): Promise<PublicProjectCard[]> {
  return withOutageFallback('projects', () => getPublishedProjects(locale), [])
}

/** Safe variant: `null` on a transient data-store outage, error logged once per outage. */
export async function getPublishedProjectBySlugSafe(
  slug: string,
  locale: Locale,
): Promise<PublicCaseStudy | null> {
  return withOutageFallback('project-by-slug', () => getPublishedProjectBySlug(slug, locale), null)
}

/** Safe variant: `[]` on a transient data-store outage, error logged once per outage. */
export async function getPublishedProjectSlugsSafe(): Promise<string[]> {
  return withOutageFallback('project-slugs', () => getPublishedProjectSlugs(), [])
}

/** The Home featured slots (≤ 3, `sortOrder` order) — safe on outage. */
export async function getFeaturedProjectsSafe(locale: Locale): Promise<PublicProjectCard[]> {
  return withOutageFallback(
    'featured-projects',
    async () => selectFeaturedProjects(await getPublishedProjects(locale)),
    [],
  )
}
