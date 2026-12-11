import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import type { Locale } from '@/i18n/routing'
import {
  mapSkillGroupsAndSkills,
  type PublicSkillBadge,
  type PublicSkillGroup,
} from '@/lib/content/projects-mapper'
import { CONTENT_CACHE_LIFE, withOutageFallback } from './shared'

export type { PublicSkillBadge, PublicSkillGroup } from '@/lib/content/projects-mapper'

/**
 * Cached published skill readers (T030, US1, contracts/public-content.md).
 *
 * Same contract as `getPublicSettings` (src/lib/settings.ts): an
 * `unstable_cache` reader tagged `skills` with the shared 60 s revalidate window,
 * reading the Local API at `depth: 0` with `overrideAccess` and
 * `where: { status: { equals: 'published' } }` — drafts never enter a public
 * view model. Groups and skills are joined in memory (research.md §2).
 */
const readPublishedSkillGroups = unstable_cache(
  async (locale: Locale): Promise<PublicSkillGroup[]> => {
    const payload = await getPayload({ config })
    const [groups, skills] = await Promise.all([
      payload.find({
        collection: 'skill-groups',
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
    ])

    const { groups: mapped } = mapSkillGroupsAndSkills(groups.docs, skills.docs, locale)
    return mapped
  },
  ['published-skill-groups'],
  { tags: ['skills'], revalidate: CONTENT_CACHE_LIFE.revalidate },
)

export async function getPublishedSkillGroups(locale: Locale): Promise<PublicSkillGroup[]> {
  return readPublishedSkillGroups(locale)
}

/** The flat list of published skills (group order, then skill order) for the Work filter bar. */
export async function getPublishedSkills(locale: Locale): Promise<PublicSkillBadge[]> {
  const groups = await getPublishedSkillGroups(locale)
  return groups.flatMap((group) => group.skills)
}

/** Safe variant: `[]` on a transient data-store outage, error logged once per outage. */
export async function getPublishedSkillGroupsSafe(locale: Locale): Promise<PublicSkillGroup[]> {
  return withOutageFallback('skill-groups', () => getPublishedSkillGroups(locale), [])
}

/** Safe variant: `[]` on a transient data-store outage, error logged once per outage. */
export async function getPublishedSkillsSafe(locale: Locale): Promise<PublicSkillBadge[]> {
  return withOutageFallback('skills', () => getPublishedSkills(locale), [])
}
