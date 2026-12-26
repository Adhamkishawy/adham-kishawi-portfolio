/**
 * TEMPORARY demo-content seeder for the preview deploy (agreed with Adham,
 * 2026-12-12). Fills every public section with clearly-marked DEMO content so
 * the final look can be judged before real content exists, then removes itself
 * cleanly afterwards.
 *
 *   create:  pnpm seed:dummy:remote          (needs .env + .env.deploy env)
 *   remove:  pnpm seed:dummy:remote -- --remove
 *   only the demo projects, locally (the Work ring): pnpm seed:dummy -- --projects
 *
 * Design notes:
 * - Every string in content/seed/dummy-preview.json carries a visible DEMO
 *   marker (constitution Principle VII: no fabricated clients, testimonials or
 *   metrics — the demo never pretends to be real).
 * - Create/remove logic lives in `./content-entries` (shared with the starter
 *   seeder, `pnpm seed:starter`, which removes these DEMO entries itself):
 *   idempotent creation, and `--remove` deletes ONLY DEMO-marked entries.
 * - ONE revalidate call drops the five affected cache tags at the end.
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { getPayload } from 'payload'

import config from '@payload-config'

import { revalidateContentTags } from '@/hooks/revalidateContent'

import { createContentEntries, removeDemoEntries, type ContentEntriesJson } from './content-entries'

const REMOVE = process.argv.includes('--remove')
const PROJECTS_ONLY = process.argv.includes('--projects')

try {
  const file = path.resolve(process.cwd(), 'content/seed/dummy-preview.json')
  const payload = await getPayload({ config })

  if (REMOVE) {
    await removeDemoEntries(payload)
  } else {
    const content = JSON.parse(await readFile(file, 'utf8')) as ContentEntriesJson
    await createContentEntries(
      payload,
      PROJECTS_ONLY
        ? { ...content, services: [], testimonials: [], timeline: [], faq: [] }
        : content,
    )
  }

  // One signed drop for the whole run: the live Worker re-reads D1 immediately
  // instead of waiting out the 60 s cacheLife.
  await revalidateContentTags(['projects', 'services', 'testimonials', 'timeline', 'faq'])

  await payload.destroy()
  process.exit(0)
} catch (error) {
  console.error(
    `dummy-preview seed failed: ${error instanceof Error ? error.message : String(error)}`,
  )
  process.exit(1)
}
