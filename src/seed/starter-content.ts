/**
 * Starter-content seeder (Feature 007, docs/rnd/05-studio-day-direction.md §8):
 * replaces the TEMPORARY "DEMO —" preview content with honest, specific starter
 * entries that Adham edits later from the dashboard.
 *
 *   local:   pnpm seed:starter
 *   remote:  pnpm seed:starter:remote        (production D1 — only with Adham's approval)
 *
 * Steps:
 * 1. Remove the DEMO entries (same rules as `pnpm seed:dummy -- --remove`).
 * 2. Create the entries of content/seed/starter-content.json that do not exist
 *    yet (projects by slug, the rest by English title). Nothing is overwritten,
 *    so owner edits survive a re-run. NOTE: an entry whose English title Adham
 *    has since changed no longer matches, so re-running after such edits would
 *    add the original back — run it once per environment.
 *    The About bookshelf (`books`) is seeded only while that collection is
 *    empty, so Adham's own shelf is never touched.
 * 3. ONE revalidate call for the affected cache tags.
 *
 * Testimonials are intentionally absent: Adham decided on 2026-12-16 that the
 * public site shows no testimonials section at all.
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { getPayload, type Payload } from 'payload'

import config from '@payload-config'

import { revalidateContentTags } from '@/hooks/revalidateContent'
import { STARTER_COMPANION_TOUR_DATA } from '@/lib/content/companion-tour'

import { createContentEntries, removeDemoEntries, type ContentEntriesJson } from './content-entries'

/**
 * The About portrait (generated from Adham's own photos at his request,
 * 2026-12-16; provenance in art/005-portrait/NOTES.md). Set only while the
 * global has no photo, so a photo Adham picks in the dashboard always wins.
 */
const STARTER_ABOUT_PHOTO = {
  photoSrc: '/images/adham-portrait.webp',
  photoAlt: {
    en: 'Adham Kishawi smiling in a beige zip jacket, in his studio by the window',
    ar: 'أدهم قيشاوي مبتسم بجاكيت بيج في الاستوديو بتاعه جنب الشباك',
  },
}

async function setStarterAboutPhoto(payload: Payload): Promise<void> {
  const about = await payload.findGlobal({ slug: 'about-profile', overrideAccess: true })
  if (typeof about?.photoSrc === 'string' && about.photoSrc.trim() !== '') {
    console.log('about-profile photo: kept (already set)')
    return
  }
  await payload.updateGlobal({
    slug: 'about-profile',
    overrideAccess: true,
    data: STARTER_ABOUT_PHOTO,
    context: { skipRevalidate: true },
  })
  console.log('about-profile photo: set')
}

async function setStarterCompanionTour(payload: Payload): Promise<void> {
  const existing = (await payload.findGlobal({
    slug: 'companion-tour' as never,
    overrideAccess: true,
  })) as { greeting?: { en?: string | null } } | null
  if (typeof existing?.greeting?.en === 'string' && existing.greeting.en.trim() !== '') {
    console.log('companion-tour: kept (already set)')
    return
  }
  await payload.updateGlobal({
    slug: 'companion-tour' as never,
    overrideAccess: true,
    data: STARTER_COMPANION_TOUR_DATA as never,
    context: { skipRevalidate: true },
  })
  console.log('companion-tour: set')
}

try {
  const file = path.resolve(process.cwd(), 'content/seed/starter-content.json')
  const content = JSON.parse(await readFile(file, 'utf8')) as ContentEntriesJson
  const payload = await getPayload({ config })

  await removeDemoEntries(payload)
  await createContentEntries(payload, content)
  await setStarterAboutPhoto(payload)
  await setStarterCompanionTour(payload)

  // One signed drop for the whole run (testimonials included: the DEMO ones are gone).
  await revalidateContentTags([
    'projects',
    'services',
    'testimonials',
    'timeline',
    'faq',
    'about-profile',
    'books',
    'companion-tour',
  ])

  await payload.destroy()
  process.exit(0)
} catch (error) {
  console.error(
    `starter-content seed failed: ${error instanceof Error ? error.message : String(error)}`,
  )
  process.exit(1)
}
