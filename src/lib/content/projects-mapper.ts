/**
 * Pure Payload → public view-model mappers for skills and projects (T027/T029,
 * US1, contracts/public-content.md §2).
 *
 * PURE on purpose: no `next/cache`, no `@payload-config`, no request context —
 * only data in, data out. The cached readers in `src/lib/content/skills.ts`
 * and `src/lib/content/projects.ts` run the `depth: 0` queries and join in
 * memory through these functions, and the unit tests import them directly.
 */
import type { Locale } from '@/i18n/routing'
import type { Project, Skill, SkillGroup } from '@/payload-types'
import type { ProjectCategory, WorkFilters } from '@/lib/work-filters'

import { bySortOrder, readBilingual } from './shared'

// --- Public interfaces (contracts/public-content.md §2) ---

export interface PublicSkillBadge {
  slug: string
  name: string
}

export interface PublicSkillGroup {
  slug: string
  name: string
  skills: PublicSkillBadge[]
}

export interface PublicProjectCard {
  slug: string
  category: ProjectCategory
  featured: boolean
  title: string
  summary: string
  outcomeHeadline: string
  year: string
  skills: PublicSkillBadge[]
  primaryMetric?: { value: string; label: string }
  coverImage?: { src: string; alt: string }
}

export interface PublicCaseStudy extends PublicProjectCard {
  isNda: boolean
  clientOrContext: string
  duration: string
  role: string
  teamSize: string
  liveUrl?: string
  repoUrl?: string
  metrics: Array<{ value: string; label: string; source?: string }>
  contextProblem: string
  roleAndAi: string
  decisions: Array<{ decision: string; alternatives: string; rationale: string }>
  diagram?: { src: string; alt: string }
  hardPart?: string
  hardPartSnippet?: string
  hardPartSnippetCaption?: string
  outcome: string
  learnings?: string
  visuals: Array<{
    kind: 'image' | 'video'
    layout: 'standard' | 'mobile' | 'rtl-ltr'
    src: string
    alt?: string
    caption?: string
  }>
  prev?: { slug: string; title: string }
  next?: { slug: string; title: string }
}

/** Lookup for the depth-0 `projects.skills` relationship join. */
export type SkillsById = ReadonlyMap<number, PublicSkillBadge>

// --- Skill groups & skills ---

/** The `skill.group` reference at `depth: 0` (a number; populated objects also accepted). */
function skillGroupId(group: Skill['group']): number | null {
  if (typeof group === 'number') return group
  if (group && typeof group === 'object') return group.id
  return null
}

/**
 * Join published skill groups and published skills in memory (the readers query
 * both at `depth: 0`, research.md §2) and resolve the locale.
 *
 * Honesty rules: groups with zero published skills are omitted (FR-021), and a
 * skill only appears (in groups, in `skillsById`, therefore on project cards
 * too) when both the skill and its group are published.
 */
export function mapSkillGroupsAndSkills(
  groups: SkillGroup[],
  skills: Skill[],
  locale: Locale,
): { groups: PublicSkillGroup[]; skillsById: Map<number, PublicSkillBadge> } {
  const orderedGroups = groups
    .filter((group) => group.status === 'published')
    .sort(bySortOrder)

  const mapped = orderedGroups.map((group) => ({
    slug: group.slug,
    name: readBilingual(group.name, locale),
    skills: [] as PublicSkillBadge[],
  }))
  const groupIndexById = new Map<number, number>()
  orderedGroups.forEach((group, index) => groupIndexById.set(group.id, index))

  const skillsById = new Map<number, PublicSkillBadge>()
  for (const skill of skills.filter((candidate) => candidate.status === 'published').sort(bySortOrder)) {
    const groupId = skillGroupId(skill.group)
    const index = groupId === null ? undefined : groupIndexById.get(groupId)
    if (index === undefined) continue
    const badge: PublicSkillBadge = {
      slug: skill.slug,
      name: readBilingual(skill.name, locale),
    }
    mapped[index]?.skills.push(badge)
    skillsById.set(skill.id, badge)
  }

  return { groups: mapped.filter((group) => group.skills.length > 0), skillsById }
}

// --- Projects ---

/** The `project.skills` relationship ids at `depth: 0` (numbers; populated objects also accepted). */
function projectSkillIds(doc: Project): number[] {
  return (doc.skills ?? [])
    .map((ref) => (typeof ref === 'number' ? ref : ref?.id))
    .filter((id): id is number => typeof id === 'number')
}

/** Resolve the first metric complete in the locale as the card's `primaryMetric`. */
function mapPrimaryMetric(
  doc: Project,
  locale: Locale,
): { value: string; label: string } | undefined {
  for (const metric of doc.metrics ?? []) {
    const value = readBilingual(metric.value, locale)
    const label = readBilingual(metric.label, locale)
    if (value && label) return { value, label }
  }
  return undefined
}

function resolveCoverImage(
  doc: Project,
  locale: Locale,
): { src: string; alt: string } | undefined {
  for (const visual of doc.visuals ?? []) {
    if ((visual.kind ?? 'image') !== 'image') continue
    const src = typeof visual.src === 'string' ? visual.src.trim() : ''
    const alt = readBilingual(visual.alt, locale)
    if (src && alt) return { src, alt }
  }
  return undefined
}

/** Map one project doc to its Home/Work card shape. */
export function mapProjectCard(
  doc: Project,
  skillsById: SkillsById,
  locale: Locale,
): PublicProjectCard {
  const primaryMetric = mapPrimaryMetric(doc, locale)
  const coverImage = resolveCoverImage(doc, locale)
  return {
    slug: doc.slug,
    category: doc.category,
    featured: doc.featured === true,
    title: readBilingual(doc.title, locale),
    summary: readBilingual(doc.summary, locale),
    outcomeHeadline: readBilingual(doc.outcomeHeadline, locale),
    year: typeof doc.year === 'string' ? doc.year : '',
    skills: projectSkillIds(doc)
      .map((id) => skillsById.get(id))
      .filter((badge): badge is PublicSkillBadge => badge !== undefined),
    ...(primaryMetric ? { primaryMetric } : {}),
    ...(coverImage ? { coverImage } : {}),
  }
}

/**
 * The Home featured slots: featured cards in `sortOrder` order, at most 3
 * (FR-002). The caller passes cards already ordered by `sortOrder`.
 */
export function selectFeaturedProjects(cards: PublicProjectCard[]): PublicProjectCard[] {
  return cards.filter((card) => card.featured).slice(0, 3)
}

/** Filter cards by up to one category AND one skill slug (FR-005). */
export function filterProjects(cards: PublicProjectCard[], filters: WorkFilters): PublicProjectCard[] {
  const { category, skill } = filters
  if (!category && !skill) return cards
  return cards.filter(
    (card) =>
      (!category || card.category === category) &&
      (!skill || card.skills.some((badge) => badge.slug === skill)),
  )
}

/** Map one project doc to the full 9-part case-study view model (FR-007). */
export function mapCaseStudy(
  doc: Project,
  allOrderedDocs: Project[],
  skillsById: SkillsById,
  locale: Locale,
): PublicCaseStudy {
  const index = allOrderedDocs.findIndex((candidate) => candidate.slug === doc.slug)
  const prevDoc = index > 0 ? allOrderedDocs[index - 1] : undefined
  const nextDoc =
    index >= 0 && index < allOrderedDocs.length - 1 ? allOrderedDocs[index + 1] : undefined

  const liveUrl = typeof doc.liveUrl === 'string' ? doc.liveUrl.trim() : ''
  const repoUrl = typeof doc.repoUrl === 'string' ? doc.repoUrl.trim() : ''
  const hardPart = readBilingual(doc.hardPart, locale)
  const hardPartSnippet =
    typeof doc.hardPartSnippet === 'string' && doc.hardPartSnippet.trim().length > 0
      ? doc.hardPartSnippet
      : undefined
  const hardPartSnippetCaption = readBilingual(doc.hardPartSnippetCaption, locale)
  const learnings = readBilingual(doc.learnings, locale)
  const diagramSrc = typeof doc.diagramSrc === 'string' ? doc.diagramSrc.trim() : ''
  const diagramAlt = readBilingual(doc.diagramAlt, locale)

  return {
    ...mapProjectCard(doc, skillsById, locale),
    isNda: doc.isNda === true,
    clientOrContext: readBilingual(doc.clientOrContext, locale),
    duration: readBilingual(doc.duration, locale),
    role: readBilingual(doc.role, locale),
    teamSize: readBilingual(doc.teamSize, locale),
    // Optional links hide cleanly when empty (NDA projects simply leave them blank, FR-008).
    ...(liveUrl ? { liveUrl } : {}),
    ...(repoUrl ? { repoUrl } : {}),
    metrics: (doc.metrics ?? [])
      .map((metric) => {
        const value = readBilingual(metric.value, locale)
        const label = readBilingual(metric.label, locale)
        const source = readBilingual(metric.source, locale)
        return { value, label, ...(source ? { source } : {}) }
      })
      .filter((metric) => metric.value && metric.label),
    contextProblem: readBilingual(doc.contextProblem, locale),
    roleAndAi: readBilingual(doc.roleAndAi, locale),
    decisions: (doc.decisions ?? [])
      .map((decision) => ({
        decision: readBilingual(decision.decision, locale),
        alternatives: readBilingual(decision.alternatives, locale),
        rationale: readBilingual(decision.rationale, locale),
      }))
      .filter((decision) => decision.decision || decision.alternatives || decision.rationale),
    // A diagram always carries non-empty alt when it ships (contracts/public-content.md §1.4).
    ...(diagramSrc && diagramAlt ? { diagram: { src: diagramSrc, alt: diagramAlt } } : {}),
    ...(hardPart ? { hardPart } : {}),
    ...(hardPartSnippet ? { hardPartSnippet } : {}),
    ...(hardPartSnippet && hardPartSnippetCaption ? { hardPartSnippetCaption } : {}),
    outcome: readBilingual(doc.outcome, locale),
    ...(learnings ? { learnings } : {}),
    visuals: (doc.visuals ?? []).map((visual) => {
      const alt = readBilingual(visual.alt, locale)
      const caption = readBilingual(visual.caption, locale)
      return {
        kind: visual.kind ?? 'image',
        layout: visual.layout ?? 'standard',
        src: visual.src,
        ...(alt ? { alt } : {}),
        ...(caption ? { caption } : {}),
      }
    }),
    ...(prevDoc
      ? { prev: { slug: prevDoc.slug, title: readBilingual(prevDoc.title, locale) } }
      : {}),
    ...(nextDoc
      ? { next: { slug: nextDoc.slug, title: readBilingual(nextDoc.title, locale) } }
      : {}),
  }
}
