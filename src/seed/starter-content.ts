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
 * 3. ONE revalidate call for the affected cache tags.
 *
 * Testimonials are intentionally absent (Principle VII: no fabricated
 * endorsements); with fewer than 2 published testimonials the public readers
 * hide the section entirely (FR-021, src/lib/content/testimonials.ts).
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { getPayload } from 'payload'

import config from '@payload-config'

import { revalidateContentTags } from '@/hooks/revalidateContent'

import { createContentEntries, removeDemoEntries, type ContentEntriesJson } from './content-entries'

try {
  const file = path.resolve(process.cwd(), 'content/seed/starter-content.json')
  const content = JSON.parse(await readFile(file, 'utf8')) as ContentEntriesJson
  const payload = await getPayload({ config })

  await removeDemoEntries(payload)
  await createContentEntries(payload, content)

  // One signed drop for the whole run (testimonials included: the DEMO ones are gone).
  await revalidateContentTags(['projects', 'services', 'testimonials', 'timeline', 'faq'])

  await payload.destroy()
  process.exit(0)
} catch (error) {
  console.error(
    `starter-content seed failed: ${error instanceof Error ? error.message : String(error)}`,
  )
  process.exit(1)
}
