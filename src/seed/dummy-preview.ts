/**
 * TEMPORARY demo-content seeder for the preview deploy (agreed with Adham,
 * 2026-12-12). Fills every public section with clearly-marked DEMO content so
 * the final look can be judged before real content exists, then removes itself
 * cleanly afterwards.
 *
 *   create:  pnpm seed:dummy:remote          (needs .env + .env.deploy env)
 *   remove:  pnpm seed:dummy:remote -- --remove
 *
 * Design notes:
 * - Every string in content/seed/dummy-preview.json carries a visible DEMO
 *   marker (constitution Principle VIII: no fabricated clients, testimonials or
 *   metrics — the demo never pretends to be real).
 * - Idempotent: re-running creates only what is missing (projects by slug,
 *   everything else by its bilingual title match), so a partial failure can
 *   simply be re-run.
 * - `--remove` deletes ONLY entries whose title/question/organization carries
 *   the DEMO marker (or 'Sample Client — Demo'), never anything else.
 * - All writes run with `overrideAccess: true` + `context.skipRevalidate`
 *   (same contract as the baseline seed); ONE revalidate call drops the five
 *   affected cache tags on the live Worker at the end.
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { getPayload, type Payload } from 'payload'

import config from '@payload-config'

import { revalidateContentTags } from '@/hooks/revalidateContent'

type Bi = { en: string; ar: string }

type DummyJson = {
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
  testimonials: Array<{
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
}

/** Reuse the "title" key of each JSON entity as the bilingual match field. */
type TitleKey = 'title' | 'authorName' | 'organization' | 'question'

const REMOVE = process.argv.includes('--remove')
const DEMO_TITLE_PREFIX = 'DEMO'
const DEMO_AUTHOR = 'Sample Client — Demo'

const emptyBi = (): Bi => ({ en: '', ar: '' })

function isDemo(doc: { [k: string]: unknown } | undefined, key: TitleKey): boolean {
  const value = doc?.[key] as Partial<Bi> | undefined
  const en = (value?.en ?? '').trim()
  return en.startsWith(DEMO_TITLE_PREFIX) || en === DEMO_AUTHOR
}

/**
 * Existence check done by fetching and comparing in JS (limit 500): avoids
 * relying on dot-notation queries into JSON group columns across adapters, and
 * lets callers pick ANY bilingual field as the match key (e.g. the quote text,
 * because demo testimonials share one author name).
 */
async function findByTitle(
  payload: Payload,
  collection: 'services' | 'testimonials' | 'timeline-entries' | 'faq-entries',
  key: 'title' | 'authorName' | 'organization' | 'question' | 'quote',
  en: string,
): Promise<boolean> {
  const { docs } = await payload.find({ collection, overrideAccess: true, limit: 500 })
  return docs.some(
    (doc) => (((doc as unknown as { [k: string]: unknown })[key] as Partial<Bi> | undefined)?.en ?? '') === en,
  )
}

async function createDummy(payload: Payload, dummy: DummyJson): Promise<void> {
  // Resolve real skill ids so demo projects carry the same chips as live ones.
  const skills = await payload.find({ collection: 'skills', overrideAccess: true, limit: 500 })
  const skillIdBySlug = new Map(skills.docs.map((doc) => [doc.slug, doc.id]))

  for (const project of dummy.projects) {
    const existing = await payload.find({
      collection: 'projects',
      overrideAccess: true,
      limit: 1,
      where: { slug: { equals: project.slug } },
    })
    if (existing.docs.length > 0) {
      const doc = existing.docs[0]!
      if ((!doc.visuals || doc.visuals.length === 0) && project.visuals && project.visuals.length > 0) {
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
        ...(project.visuals && project.visuals.length > 0 ? { visuals: project.visuals } : {}),
      },
    })
    console.log(`projects/${project.slug}: created`)
  }

  for (const service of dummy.services) {
    if (await findByTitle(payload, 'services', 'title', service.title.en)) {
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

  // Testimonials reference their demo project by slug → id.
  const projects = await payload.find({ collection: 'projects', overrideAccess: true, limit: 500 })
  const projectIdBySlug = new Map(projects.docs.map((doc) => [doc.slug, doc.id]))

  for (const testimonial of dummy.testimonials) {
    // Match on the QUOTE text: both demo testimonials share one author name.
    if (await findByTitle(payload, 'testimonials', 'quote', testimonial.quote.en)) {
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

  for (const entry of dummy.timeline) {
    if (await findByTitle(payload, 'timeline-entries', 'organization', entry.organization.en)) {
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

  for (const entry of dummy.faq) {
    if (await findByTitle(payload, 'faq-entries', 'question', entry.question.en)) {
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
}

async function removeDummy(payload: Payload): Promise<void> {
  const byDemoTitle = async (
    collection: 'services' | 'testimonials' | 'timeline-entries' | 'faq-entries',
    key: TitleKey,
  ) => {
    const { docs } = await payload.find({ collection, overrideAccess: true, limit: 500 })
    const ids = docs
      .filter((doc) => isDemo(doc as unknown as { [k: string]: unknown }, key))
      .map((doc) => doc.id)
    if (ids.length > 0) {
      await payload.delete({
        collection,
        overrideAccess: true,
        where: { id: { in: ids } },
        context: { skipRevalidate: true },
      })
    }
    console.log(`${collection}: removed ${ids.length}`)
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
  const projectIds = projects.filter((doc) => doc.slug.startsWith('demo-')).map((doc) => doc.id)
  if (projectIds.length > 0) {
    await payload.delete({
      collection: 'projects',
      overrideAccess: true,
      where: { id: { in: projectIds } },
      context: { skipRevalidate: true },
    })
  }
  console.log(`projects: removed ${projectIds.length}`)
}

try {
  const file = path.resolve(process.cwd(), 'content/seed/dummy-preview.json')
  const payload = await getPayload({ config })

  if (REMOVE) {
    await removeDummy(payload)
  } else {
    await createDummy(payload, JSON.parse(await readFile(file, 'utf8')) as DummyJson)
  }

  // One signed drop for the whole run: the live Worker re-reads D1 immediately
  // instead of waiting out the 60 s cacheLife.
  await revalidateContentTags(['projects', 'services', 'testimonials', 'timeline', 'faq'])

  await payload.destroy()
  process.exit(0)
} catch (error) {
  console.error(`dummy-preview seed failed: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
