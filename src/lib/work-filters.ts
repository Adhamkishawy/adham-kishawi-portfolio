/**
 * Pure Work filter parser and URL builder (T029, US1, contracts/routes.md §4).
 *
 * `/work` filtering is entirely shareable `<a href>` links — zero client JS —
 * so everything here is string work: parse the `category` / `skill` query
 * params defensively, and build canonical `/work?category=…&skill=…` hrefs.
 * Invalid or empty values are ignored cleanly, never an error (FR-005).
 */

/** The three project categories (data-model.md §2.3 `Projects.category`). */
export type ProjectCategory = 'client' | 'product' | 'open-source'

/** At most one category AND one skill (FR-005). */
export type WorkFilters = {
  category?: ProjectCategory
  skill?: string
}

/** What a Next.js `searchParams` promise may hand over (repeated params arrive as arrays). */
export type WorkSearchParams = {
  category?: string | string[] | undefined
  skill?: string | string[] | undefined
}

const PROJECT_CATEGORIES: readonly ProjectCategory[] = ['client', 'product', 'open-source']

/** Lowercase ASCII kebab-case, same shape as `validateSlug` (data-model.md §1.3). */
const SKILL_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

/**
 * Parse raw query values into filters: a valid `category` and/or a
 * kebab-case `skill` slug; anything unknown, empty or malformed is dropped.
 */
export function parseWorkFilters({ category, skill }: WorkSearchParams): WorkFilters {
  const rawCategory = firstValue(category)?.trim()
  const rawSkill = firstValue(skill)?.trim().toLowerCase()

  const filters: WorkFilters = {}
  if (rawCategory && (PROJECT_CATEGORIES as readonly string[]).includes(rawCategory)) {
    filters.category = rawCategory as ProjectCategory
  }
  if (rawSkill && SKILL_SLUG_PATTERN.test(rawSkill)) {
    filters.skill = rawSkill
  }
  return filters
}

/**
 * The canonical query string for the filters — `category` first, then `skill`
 * (contracts/routes.md §4), empty string when nothing is filtered. Values are
 * re-normalized so callers can pass raw shapes straight through.
 */
export function buildWorkSearchQuery(filters: WorkFilters): string {
  const { category, skill } = parseWorkFilters(filters)
  const params = new URLSearchParams()
  if (category) params.set('category', category)
  if (skill) params.set('skill', skill)
  return params.toString()
}

/** The shareable in-app href: `/work`, `/work?category=…`, `/work?skill=…` or both. */
export function buildWorkHref(filters: WorkFilters): string {
  const query = buildWorkSearchQuery(filters)
  return query ? `/work?${query}` : '/work'
}
