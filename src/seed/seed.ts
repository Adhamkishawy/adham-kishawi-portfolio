/**
 * Seed script entry for `payload run` (`pnpm seed` locally, `pnpm seed:remote` for the
 * production D1). `payload run` imports this module at its top level and waits for it, so
 * the whole run lives at module scope (tasks T063/T064/T068).
 *
 * Only 'created' / 'kept' per item is ever printed — never a secret (FR-020).
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { getPayload } from 'payload'

import config from '@payload-config'

import { runSeed, type SeedSettingsJson } from './run-seed'
import type { SeedContentJson } from './seed-content'

const settingsFile = path.resolve(process.cwd(), 'content/seed/site-settings.json')
const contentFile = path.resolve(process.cwd(), 'content/seed/portfolio-content.json')

try {
  const [settings, content] = await Promise.all([
    readFile(settingsFile, 'utf8'),
    readFile(contentFile, 'utf8'),
  ])
  const payload = await getPayload({ config })

  const result = await runSeed(payload, {
    ownerEmail: process.env.OWNER_EMAIL,
    ownerPassword: process.env.OWNER_PASSWORD,
    settings: JSON.parse(settings) as SeedSettingsJson,
    content: JSON.parse(content) as SeedContentJson,
  })

  console.log(`settings: ${result.settings}`)
  console.log(`owner: ${result.owner}`)
  for (const [entity, status] of Object.entries(result.content ?? {})) {
    console.log(`${entity}: ${status}`)
  }

  await payload.destroy()
  process.exit(0)
} catch (error) {
  console.error(`seed failed: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
