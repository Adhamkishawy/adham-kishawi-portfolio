/**
 * Shared create/remove logic for the "fill the public sections" seeders:
 *
 * - `src/seed/dummy-preview.ts`   (`pnpm seed:dummy`)   — the TEMPORARY "DEMO —" content.
 * - `src/seed/starter-content.ts` (`pnpm seed:starter`) — Adham's honest starter content.
 *
 * Both read a JSON file with the same shape (`content/seed/dummy-preview.json`,
 * `content/seed/starter-content.json`); `testimonials` is optional because the starter
 * file has none (Principle VII: no fabricated endorsements).
 *
 * Contract (unchanged from the original dummy seeder):
 * - Idempotent creation: projects match by slug, everything else by its English title
 *   (question / organization / quote), so a partial failure can simply be re-run.
 *   Existing entries are never overwritten.
 * - `removeDemoEntries` deletes ONLY entries whose title/question/organization starts
 *   with the DEMO marker (or equals 'Sample Client — Demo'), and projects whose slug
 *   starts with `demo-` — never anything else.
 * - Every write runs with `overrideAccess: true` + `context.skipRevalidate`; the calling
 *   script makes ONE `revalidateContentTags` call at the end.
 */
import type { Payload } from 'payload'

import type { SpineColor } from '@/lib/bookshelf'

export type Bi = { en: string; ar: string }

export type ContentEntriesJson = {
  projects: Array<{
    slug: string
    category: 'client' | 'product' | 'open-source'
    featured: boolean
    sortOrder: number
    title: Bi
    summary: Bi
    outcomeHeadline: Bi
    isNda: boolean
    clientOrContext: Bi
    year: string
    duration: Bi
    role: Bi
    teamSize: Bi
    skills?: string[]
    contextProblem: Bi
    roleAndAi: Bi
    outcome: Bi
    hardPart?: Bi
    learnings?: Bi
    visuals?: Array<{
      kind: 'image' | 'video'
      layout: 'standard' | 'mobile' | 'rtl-ltr'
      src: string
      alt?: Bi
      caption?: Bi
    }>
  }>
  services: Array<{
    title: Bi
    idealFor: Bi
    summary: Bi
    deliverables: Array<{ item: Bi }>
    startingPrice?: Partial<Bi>
    timelineEstimate?: Bi
    featuredOnHome: boolean
    sortOrder: number
  }>
  testimonials?: Array<{
    authorName: Bi
    authorRole: Bi
    companyOrContext: Bi
    quote: Bi
    resultHighlight: Bi
    relatedProject: string
    sortOrder: number
  }>
  timeline: Array<{
    entryType: 'experience' | 'education'
    organization: Bi
    title: Bi
    timeframe: Bi
    location?: Bi
    highlights: Array<{ text: Bi }>
    sortOrder: number
  }>
  faq: Array<{
    topic: 'hiring' | 'freelance' | 'pricing' | 'technical' | 'general'
    question: Bi
    answer: Bi
    featuredOnServices: boolean
    sortOrder: number
  }>
  /** About-page bookshelf (starter file only): real books, seeded into an EMPTY collection. */
  books?: Array<{
    title: Bi
    author: Bi
    year?: number
    spineColor: SpineColor
    favorite: boolean
    shelfOrder: number
  }>
}

type TitledCollection = 'services' | 'testimonials' | 'timeline-entries' | 'faq-entries'
type TitleKey = 'title' | 'authorName' | 'organization' | 'question'

export const DEMO_TITLE_PREFIX = 'DEMO'
export const DEMO_AUTHOR = 'Sample Client — Demo'
export const DEMO_PROJECT_SLUG_PREFIX = 'demo-'

const emptyBi = (): Bi => ({ en: '', ar: '' })

/** True when the bilingual `key` field carries the DEMO marker. */
export function isDemoEntry(doc: { [k: string]: unknown } | undefined, key: TitleKey): boolean {
  const value = doc?.[key] as Partial<Bi> | undefined
  const en = (value?.en ?? '').trim()
  return en.startsWith(DEMO_TITLE_PREFIX) || en === DEMO_AUTHOR
}

/**
 * Existence check done by fetching and comparing in JS (limit 500): avoids relying on
 * dot-notation queries into JSON group columns across adapters, and lets callers pick ANY
 * bilingual field as the match key (e.g. the quote text, because demo testimonials share
 * one author name).
 */
async function existsByTitle(
  payload: Payload,
  collection: TitledCollection,
  key: TitleKey | 'quote',
  en: string,
): Promise<boolean> {
  const { docs } = await payload.find({ collection, overrideAccess: true, limit: 500 })
  return docs.some(
    (doc) =>
      (((doc as unknown as { [k: string]: unknown })[key] as Partial<Bi> | undefined)?.en ?? '') ===
      en,
  )
}

/** Creates every entry of `content` that does not exist yet; never overwrites. */
export async function createContentEntries(
  payload: Payload,
  content: ContentEntriesJson,
): Promise<void> {
  // Resolve real skill ids so seeded projects carry the same chips as live ones.
  const skills = await payload.find({ collection: 'skills', overrideAccess: true, limit: 500 })
  const skillIdBySlug = new Map(skills.docs.map((doc) => [doc.slug, doc.id]))

  for (const project of content.projects) {
    const existing = await payload.find({
      collection: 'projects',
      overrideAccess: true,
      limit: 1,
      where: { slug: { equals: project.slug } },
    })
    if (existing.docs.length > 0) {
      const doc = existing.docs[0]!
      // Only fills an EMPTY visuals array (the original dummy-seeder behaviour).
      if (
        (!doc.visuals || doc.visuals.length === 0) &&
        project.visuals &&
        project.visuals.length > 0
      ) {
        await payload.update({
          collection: 'projects',
          id: doc.id,
          overrideAccess: true,
          context: { skipRevalidate: true },
          data: { visuals: project.visuals },
        })
        console.log(`projects/${project.slug}: added visuals`)
      } else {
        console.log(`projects/${project.slug}: kept`)
      }
      continue
    }
    const missingSkills = (project.skills ?? []).filter((slug) => !skillIdBySlug.has(slug))
    if (missingSkills.length > 0) {
      console.warn(
        `projects/${project.slug}: skills not found (run \`pnpm seed\` first?): ${missingSkills.join(', ')}`,
      )
    }
    const skillIds = (project.skills ?? []).flatMap((slug) => {
      const id = skillIdBySlug.get(slug)
      return id === undefined ? [] : [id]
    })
    await payload.create({
      collection: 'projects',
      overrideAccess: true,
      context: { skipRevalidate: true },
      data: {
        slug: project.slug,
        category: project.category,
        featured: project.featured,
        sortOrder: project.sortOrder,
        status: 'published',
        title: project.title,
        summary: project.summary,
        outcomeHeadline: project.outcomeHeadline,
        isNda: project.isNda,
        clientOrContext: project.clientOrContext,
        year: project.year,
        duration: project.duration,
        role: project.role,
        teamSize: project.teamSize,
        ...(skillIds.length > 0 ? { skills: skillIds } : {}),
        contextProblem: project.contextProblem,
        roleAndAi: project.roleAndAi,
        outcome: project.outcome,
        ...(project.hardPart ? { hardPart: project.hardPart } : {}),
        ...(project.learnings ? { learnings: project.learnings } : {}),
        ...(project.visuals && project.visuals.length > 0 ? { visuals: project.visuals } : {}),
      },
    })
    console.log(`projects/${project.slug}: created`)
  }

  for (const service of content.services) {
    if (await existsByTitle(payload, 'services', 'title', service.title.en)) {
      console.log(`services/${service.title.en}: kept`)
      continue
    }
    await payload.create({
      collection: 'services',
      overrideAccess: true,
      context: { skipRevalidate: true },
      data: {
        title: service.title,
        idealFor: service.idealFor,
        summary: service.summary,
        deliverables: service.deliverables.map((row) => ({ item: row.item })),
        startingPrice:
          service.startingPrice?.en || service.startingPrice?.ar
            ? { ...emptyBi(), ...service.startingPrice }
            : emptyBi(),
        timelineEstimate: service.timelineEstimate ?? emptyBi(),
        featuredOnHome: service.featuredOnHome,
        sortOrder: service.sortOrder,
        status: 'published',
      },
    })
    console.log(`services/${service.title.en}: created`)
  }

  const testimonials = content.testimonials ?? []
  if (testimonials.length > 0) {
    // Testimonials reference their project by slug → id.
    const projects = await payload.find({
      collection: 'projects',
      overrideAccess: true,
      limit: 500,
    })
    const projectIdBySlug = new Map(projects.docs.map((doc) => [doc.slug, doc.id]))

    for (const testimonial of testimonials) {
      // Match on the QUOTE text: both demo testimonials share one author name.
      if (await existsByTitle(payload, 'testimonials', 'quote', testimonial.quote.en)) {
        console.log(`testimonials/${testimonial.authorName.en}: kept (first match)`)
        continue
      }
      const related = projectIdBySlug.get(testimonial.relatedProject)
      await payload.create({
        collection: 'testimonials',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          authorName: testimonial.authorName,
          authorRole: testimonial.authorRole,
          companyOrContext: testimonial.companyOrContext,
          quote: testimonial.quote,
          resultHighlight: testimonial.resultHighlight,
          ...(related !== undefined ? { relatedProject: related } : {}),
          sortOrder: testimonial.sortOrder,
          status: 'published',
        },
      })
      console.log(`testimonials/${testimonial.authorName.en}: created`)
    }
  }

  for (const entry of content.timeline) {
    if (await existsByTitle(payload, 'timeline-entries', 'organization', entry.organization.en)) {
      console.log(`timeline-entries/${entry.organization.en}: kept`)
      continue
    }
    await payload.create({
      collection: 'timeline-entries',
      overrideAccess: true,
      context: { skipRevalidate: true },
      data: {
        entryType: entry.entryType,
        organization: entry.organization,
        title: entry.title,
        timeframe: entry.timeframe,
        location: entry.location ?? emptyBi(),
        highlights: entry.highlights.map((row) => ({ text: row.text })),
        sortOrder: entry.sortOrder,
        status: 'published',
      },
    })
    console.log(`timeline-entries/${entry.organization.en}: created`)
  }

  for (const entry of content.faq) {
    if (await existsByTitle(payload, 'faq-entries', 'question', entry.question.en)) {
      console.log(`faq-entries/${entry.question.en}: kept`)
      continue
    }
    await payload.create({
      collection: 'faq-entries',
      overrideAccess: true,
      context: { skipRevalidate: true },
      data: {
        topic: entry.topic,
        question: entry.question,
        answer: entry.answer,
        featuredOnServices: entry.featuredOnServices,
        sortOrder: entry.sortOrder,
        status: 'published',
      },
    })
    console.log(`faq-entries/${entry.question.en}: created`)
  }

  await createBooks(payload, content.books ?? [])
}

/**
 * The bookshelf is seeded as a whole, and ONLY into an empty `books`
 * collection: once Adham has any book (his own or the starter set), his shelf
 * is his — a re-run never adds, re-orders or restores anything.
 */
export async function createBooks(
  payload: Payload,
  books: NonNullable<ContentEntriesJson['books']>,
): Promise<void> {
  if (books.length === 0) return
  const { totalDocs } = await payload.count({ collection: 'books', overrideAccess: true })
  if (totalDocs > 0) {
    console.log(`books: kept (${totalDocs} already on the shelf)`)
    return
  }
  for (const book of books) {
    await payload.create({
      collection: 'books',
      overrideAccess: true,
      context: { skipRevalidate: true },
      data: {
        title: book.title,
        author: book.author,
        ...(typeof book.year === 'number' ? { year: book.year } : {}),
        spineColor: book.spineColor,
        favorite: book.favorite,
        shelfOrder: book.shelfOrder,
        status: 'published',
      },
    })
  }
  console.log(`books: created ${books.length}`)
}

/** Deletes ONLY the DEMO-marked entries (see the file header); never anything else. */
export async function removeDemoEntries(payload: Payload): Promise<void> {
  const byDemoTitle = async (collection: TitledCollection, key: TitleKey) => {
    const { docs } = await payload.find({ collection, overrideAccess: true, limit: 500 })
    const ids = docs
      .filter((doc) => isDemoEntry(doc as unknown as { [k: string]: unknown }, key))
      .map((doc) => doc.id)
    if (ids.length > 0) {
      await payload.delete({
        collection,
        overrideAccess: true,
        where: { id: { in: ids } },
        context: { skipRevalidate: true },
      })
    }
    console.log(`${collection}: removed ${ids.length} DEMO`)
  }

  await byDemoTitle('services', 'title')
  await byDemoTitle('testimonials', 'authorName')
  await byDemoTitle('timeline-entries', 'organization')
  await byDemoTitle('faq-entries', 'question')

  const { docs: projects } = await payload.find({
    collection: 'projects',
    overrideAccess: true,
    limit: 500,
  })
  const projectIds = projects
    .filter((doc) => doc.slug.startsWith(DEMO_PROJECT_SLUG_PREFIX))
    .map((doc) => doc.id)
  if (projectIds.length > 0) {
    await payload.delete({
      collection: 'projects',
      overrideAccess: true,
      where: { id: { in: projectIds } },
      context: { skipRevalidate: true },
    })
  }
  console.log(`projects: removed ${projectIds.length} DEMO`)
}
