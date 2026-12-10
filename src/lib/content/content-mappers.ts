/**
 * Pure Payload → public view-model mappers for timeline, services, process
 * steps, FAQ and the privacy policy (T041, US2, contracts/public-content.md §2).
 *
 * PURE on purpose: no `next/cache`, no `@payload-config`, no request context —
 * only data in, data out. The cached readers in `src/lib/content/timeline.ts`,
 * `services.ts`, `faq.ts` and `privacy.ts` run the `depth: 0` queries through
 * these functions, and the unit tests import them directly.
 */
import type { Locale } from '@/i18n/routing'
import type { FaqEntry, PrivacyPolicy, ProcessStep, Service, TimelineEntry } from '@/payload-types'

import { bySortOrder, readBilingual } from './shared'

// --- Public interfaces (contracts/public-content.md §2) ---

export type FaqTopic = FaqEntry['topic']

/** The canonical `/faq` grouping order (data-model.md §2.8). */
export const FAQ_TOPICS_ORDER = ['hiring', 'freelance', 'pricing', 'technical', 'general'] as const

export interface PublicTimelineEntry {
  id: string
  entryType: 'experience' | 'education'
  organization: string
  title: string
  timeframe: string
  location?: string
  highlights: string[]
}

export interface PublicServiceOffer {
  id: string
  title: string
  idealFor: string
  summary: string
  deliverables: string[]
  startingPrice?: string
  timelineEstimate?: string
  featuredOnHome: boolean
}

export interface PublicProcessStep {
  stepNumber: number
  title: string
  description: string
}

export interface PublicFaqEntry {
  id: string
  topic: FaqTopic
  question: string
  answer: string
  featuredOnServices: boolean
}

export interface PublicFaqGroup {
  topic: FaqTopic
  entries: PublicFaqEntry[]
}

export interface PublicPrivacyPolicy {
  lastUpdated: string
  intro: string
  sections: Array<{ heading: string; body: string }>
}

// --- Timeline ---

function mapTimelineEntry(doc: TimelineEntry, locale: Locale): PublicTimelineEntry {
  const location = readBilingual(doc.location, locale).trim()
  return {
    id: String(doc.id),
    entryType: doc.entryType,
    organization: readBilingual(doc.organization, locale),
    title: readBilingual(doc.title, locale),
    timeframe: readBilingual(doc.timeframe, locale),
    // An optional location hides cleanly when blank (FR-021).
    ...(location ? { location } : {}),
    highlights: (doc.highlights ?? [])
      .map((highlight) => readBilingual(highlight.text, locale).trim())
      .filter((text) => text.length > 0),
  }
}

/**
 * Published timeline entries split into the two lists the About page and the
 * Resume render, each ordered by ascending `sortOrder` (0 = newest / top).
 */
export function mapTimelineEntries(
  docs: TimelineEntry[],
  locale: Locale,
): { experience: PublicTimelineEntry[]; education: PublicTimelineEntry[] } {
  const published = docs
    .filter((doc) => doc.status === 'published')
    .sort(bySortOrder)
    .map((doc) => mapTimelineEntry(doc, locale))
  return {
    experience: published.filter((entry) => entry.entryType === 'experience'),
    education: published.filter((entry) => entry.entryType === 'education'),
  }
}

// --- Services ---

/**
 * Published service offers ordered by ascending `sortOrder`. The optional
 * `startingPrice` / `timelineEstimate` labels are omitted (never blank, never
 * a placeholder like "$0") when the dashboard leaves them empty (Q2, FR-021).
 */
export function mapServices(docs: Service[], locale: Locale): PublicServiceOffer[] {
  return docs
    .filter((doc) => doc.status === 'published')
    .sort(bySortOrder)
    .map((doc) => {
      const startingPrice = readBilingual(doc.startingPrice, locale).trim()
      const timelineEstimate = readBilingual(doc.timelineEstimate, locale).trim()
      return {
        id: String(doc.id),
        title: readBilingual(doc.title, locale),
        idealFor: readBilingual(doc.idealFor, locale),
        summary: readBilingual(doc.summary, locale),
        deliverables: (doc.deliverables ?? [])
          .map((row) => readBilingual(row.item, locale).trim())
          .filter((item) => item.length > 0),
        ...(startingPrice ? { startingPrice } : {}),
        ...(timelineEstimate ? { timelineEstimate } : {}),
        featuredOnHome: doc.featuredOnHome === true,
      }
    })
}

/** The Home services strip: `featuredOnHome` offers in order, at most 3. */
export function selectHomeServices(services: PublicServiceOffer[]): PublicServiceOffer[] {
  return services.filter((service) => service.featuredOnHome).slice(0, 3)
}

// --- Process steps ---

/**
 * Published process steps ordered by the number visitors see (`stepNumber`
 * ascending), ties refined by the shared `bySortOrder` comparator.
 */
export function mapProcessSteps(docs: ProcessStep[], locale: Locale): PublicProcessStep[] {
  return docs
    .filter((doc) => doc.status === 'published')
    .sort((a, b) => a.stepNumber - b.stepNumber || bySortOrder(a, b))
    .map((doc) => ({
      stepNumber: doc.stepNumber,
      title: readBilingual(doc.title, locale),
      description: readBilingual(doc.description, locale),
    }))
}

// --- FAQ ---

/** Published FAQ entries ordered by ascending `sortOrder`. */
export function mapFaqEntries(docs: FaqEntry[], locale: Locale): PublicFaqEntry[] {
  return docs
    .filter((doc) => doc.status === 'published')
    .sort(bySortOrder)
    .map((doc) => ({
      id: String(doc.id),
      topic: doc.topic,
      question: readBilingual(doc.question, locale),
      answer: readBilingual(doc.answer, locale),
      featuredOnServices: doc.featuredOnServices === true,
    }))
}

/** Group entries in `FAQ_TOPICS_ORDER`; topics with zero entries are omitted (FR-021). */
export function groupFaqByTopic(entries: PublicFaqEntry[]): PublicFaqGroup[] {
  return FAQ_TOPICS_ORDER.map((topic) => ({
    topic,
    entries: entries.filter((entry) => entry.topic === topic),
  })).filter((group) => group.entries.length > 0)
}

/** The FAQ entries featured on the Services page. */
export function selectServicesFaqEntries(entries: PublicFaqEntry[]): PublicFaqEntry[] {
  return entries.filter((entry) => entry.featuredOnServices)
}

// --- Privacy policy ---

/**
 * The live privacy global, or `null` while it is not populated in the active
 * locale (missing `intro` / `lastUpdated`, or no complete section) — the page
 * renders its localized fallback instead (FR-021).
 */
export function mapPrivacyPolicy(
  doc: PrivacyPolicy | null | undefined,
  locale: Locale,
): PublicPrivacyPolicy | null {
  const intro = readBilingual(doc?.intro, locale)
  const lastUpdated = typeof doc?.lastUpdated === 'string' ? doc.lastUpdated.trim() : ''
  if (!intro || !lastUpdated) return null

  const sections = (doc?.sections ?? [])
    .map((section) => ({
      heading: readBilingual(section.heading, locale),
      body: readBilingual(section.body, locale),
    }))
    .filter((section) => section.heading && section.body)

  if (sections.length === 0) return null
  return { lastUpdated, intro, sections }
}
