/**
 * Pure Payload → public view-model mappers for timeline, services, process
 * steps, FAQ, the privacy policy, the about profile and testimonials (T041/T059,
 * US2/US4, contracts/public-content.md §2).
 *
 * PURE on purpose: no `next/cache`, no `@payload-config`, no request context —
 * only data in, data out. The cached readers in `src/lib/content/timeline.ts`,
 * `services.ts`, `faq.ts`, `privacy.ts`, `about.ts` and `testimonials.ts` run
 * the `depth: 0` queries through these functions, and the unit tests
 * (tests/unit/content-mappers.test.ts, tests/unit/honesty-rules.test.ts)
 * import them directly.
 */
import type { Locale } from '@/i18n/routing'
import { DEFAULT_SPINE_COLOR, isSpineColor, type SpineColor } from '@/lib/bookshelf'
import type {
  AboutProfile,
  Book,
  FaqEntry,
  PrivacyPolicy,
  ProcessStep,
  Project,
  Service,
  Testimonial,
  TimelineEntry,
} from '@/payload-types'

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
  /** Other ways people ask it (dashboard), for the companion's answers. */
  aliases?: string[]
}

export interface PublicFaqGroup {
  topic: FaqTopic
  entries: PublicFaqEntry[]
}

/** One book on the About-page shelf (titles and authors only: no covers, no notes). */
export interface PublicBook {
  id: string
  title: string
  author: string
  year?: number
  spineColor: SpineColor
  favorite: boolean
}

export interface PublicPrivacyPolicy {
  lastUpdated: string
  intro: string
  sections: Array<{ heading: string; body: string }>
}

export interface PublicAboutProfile {
  heroHeadline: string
  primaryCtaHiring: string
  primaryCtaClient: string
  story: string
  photo?: { src: string; alt: string }
  values: Array<{ title: string; description: string }>
  spokenLanguages: Array<{ language: string; level: string }>
  resumeSummary: string
  cvPdfEn?: string
  cvPdfAr?: string
}

export interface PublicTestimonial {
  id: string
  authorName: string
  authorRole: string
  quote: string
  companyOrContext?: string
  resultHighlight?: string
  relatedProject?: { slug: string; title: string }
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

/** One row of the compact Home experience timeline (the frames station). */
export interface HomeExperienceEntry {
  id: string
  title: string
  organization: string
  timeframe: string
  /** What he does there, one line each: every line hangs beside its painting. */
  works: string[]
}

/**
 * The Home experience rows: the newest `limit` experience entries (already in
 * `sortOrder`), each reduced to role, organization, timeframe and one line.
 * Entries missing a role or an organization in this locale are skipped.
 */
export function selectHomeExperience(
  experience: PublicTimelineEntry[],
  limit = 3,
): HomeExperienceEntry[] {
  return experience
    .filter((entry) => entry.title.trim() && entry.organization.trim())
    .slice(0, limit)
    .map((entry) => ({
      id: entry.id,
      title: entry.title,
      organization: entry.organization,
      timeframe: entry.timeframe,
      works: entry.highlights.map((line) => line.trim()).filter(Boolean),
    }))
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

/**
 * The starting price a service card may show: only while the Site settings
 * `showServicePrices` toggle is on AND the offer has a non-blank price.
 * Anything else renders no price at all (never "$0", never a placeholder).
 */
export function visibleStartingPrice(
  service: Pick<PublicServiceOffer, 'startingPrice'>,
  showServicePrices: boolean,
): string | undefined {
  if (showServicePrices !== true) return undefined
  const price = service.startingPrice?.trim()
  return price ? price : undefined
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
    .map((doc) => {
      const aliases = (doc.aliases ?? []).map(({ phrase }) => phrase.trim()).filter(Boolean)
      return {
        id: String(doc.id),
        topic: doc.topic,
        question: readBilingual(doc.question, locale),
        answer: readBilingual(doc.answer, locale),
        featuredOnServices: doc.featuredOnServices === true,
        ...(aliases.length > 0 ? { aliases } : {}),
      }
    })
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

// --- Bookshelf ---

/**
 * Published books in ascending `shelfOrder` (ties: newer first). A book missing
 * its title or author in the active locale is skipped rather than shown as a
 * blank spine; an unknown colour falls back to the default cloth.
 */
export function mapBooks(docs: Book[], locale: Locale): PublicBook[] {
  return docs
    .filter((doc) => doc.status === 'published')
    .map((doc) => ({ doc, sortOrder: doc.shelfOrder, updatedAt: doc.updatedAt }))
    .sort(bySortOrder)
    .flatMap(({ doc }) => {
      const title = readBilingual(doc.title, locale).trim()
      const author = readBilingual(doc.author, locale).trim()
      if (!title || !author) return []
      const year =
        typeof doc.year === 'number' && Number.isInteger(doc.year) ? doc.year : undefined
      return [
        {
          id: String(doc.id),
          title,
          author,
          ...(year !== undefined ? { year } : {}),
          spineColor: isSpineColor(doc.spineColor) ? doc.spineColor : DEFAULT_SPINE_COLOR,
          favorite: doc.favorite === true,
        },
      ]
    })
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

// --- About profile (moved here from about.ts so the honesty unit tests stay pure) ---

/**
 * Map the stored `about-profile` global. Honest omission (FR-021): a blank
 * `photoSrc` (or one without alt), and blank `cvPdfEn` / `cvPdfAr` downloads
 * never enter the view model — the Resume page renders no dead anchors.
 */
export function mapAboutProfile(doc: AboutProfile | null | undefined, locale: Locale): PublicAboutProfile {
  const photoSrc = typeof doc?.photoSrc === 'string' ? doc.photoSrc.trim() : ''
  const photoAlt = readBilingual(doc?.photoAlt, locale)
  const cvPdfEn = typeof doc?.cvPdfEn === 'string' ? doc.cvPdfEn.trim() : ''
  const cvPdfAr = typeof doc?.cvPdfAr === 'string' ? doc.cvPdfAr.trim() : ''

  return {
    heroHeadline: readBilingual(doc?.heroHeadline, locale),
    primaryCtaHiring: readBilingual(doc?.primaryCtaHiring, locale),
    primaryCtaClient: readBilingual(doc?.primaryCtaClient, locale),
    story: readBilingual(doc?.story, locale),
    // A photo always carries non-empty alt when it ships
    // (contracts/public-content.md §1.4, FR-025).
    ...(photoSrc && photoAlt ? { photo: { src: photoSrc, alt: photoAlt } } : {}),
    values: (doc?.values ?? [])
      .map((value) => ({
        title: readBilingual(value.title, locale),
        description: readBilingual(value.description, locale),
      }))
      .filter((value) => value.title && value.description),
    spokenLanguages: (doc?.spokenLanguages ?? [])
      .map((spoken) => ({
        language: readBilingual(spoken.language, locale),
        level: readBilingual(spoken.level, locale),
      }))
      .filter((spoken) => spoken.language && spoken.level),
    resumeSummary: readBilingual(doc?.resumeSummary, locale),
    ...(cvPdfEn ? { cvPdfEn } : {}),
    ...(cvPdfAr ? { cvPdfAr } : {}),
  }
}

// --- Testimonials (US4, T061) ---

/** The `testimonial.relatedProject` reference at `depth: 0` (number; populated objects too). */
function relatedProjectId(doc: Testimonial): number | null {
  const ref = doc.relatedProject
  if (typeof ref === 'number') return ref
  if (ref && typeof ref === 'object') return ref.id
  return null
}

/**
 * Map published testimonials, ordered by ascending `sortOrder`.
 *
 * Honesty rules (FR-021, Principle VIII): drafts are dropped; blank
 * `companyOrContext` / `resultHighlight` fields are omitted entirely; and the
 * optional `relatedProject` joins ONLY against published projects — a draft or
 * deleted project never leaves a public link pointing at a 404.
 */
export function mapTestimonials(
  docs: Testimonial[],
  projects: Project[],
  locale: Locale,
): PublicTestimonial[] {
  const publishedProjectsById = new Map<number, { slug: string; title: string }>()
  for (const project of projects) {
    if (project.status !== 'published') continue
    publishedProjectsById.set(project.id, {
      slug: project.slug,
      title: readBilingual(project.title, locale),
    })
  }

  return docs
    .filter((doc) => doc.status === 'published')
    .sort(bySortOrder)
    .map((doc) => {
      const companyOrContext = readBilingual(doc.companyOrContext, locale).trim()
      const resultHighlight = readBilingual(doc.resultHighlight, locale).trim()
      const relatedId = relatedProjectId(doc)
      const relatedProject = relatedId === null ? undefined : publishedProjectsById.get(relatedId)
      return {
        id: String(doc.id),
        authorName: readBilingual(doc.authorName, locale),
        authorRole: readBilingual(doc.authorRole, locale),
        quote: readBilingual(doc.quote, locale),
        ...(companyOrContext ? { companyOrContext } : {}),
        ...(resultHighlight ? { resultHighlight } : {}),
        ...(relatedProject ? { relatedProject } : {}),
      }
    })
}

/**
 * The FR-021 honesty gate: with fewer than 2 published testimonials the public
 * gets NOTHING — zero quotes read as "not yet collected" (the honest state),
 * but exactly one reads as cherry-picking. The readers apply this BEFORE
 * anything reaches a page, and `TestimonialStrip` re-checks it as a
 * belt-and-suspenders guard.
 */
export function gateTestimonials(items: PublicTestimonial[]): PublicTestimonial[] {
  return items.length >= 2 ? items : []
}
