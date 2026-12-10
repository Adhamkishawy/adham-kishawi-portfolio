/**
 * Seed script entry for `payload run` (`pnpm seed` locally, `pnpm seed:remote` for the
 * production D1). `payload run` imports this module at its top level and waits for it, so
 * the whole run lives at module scope (tasks T063/T064).
 *
 * Only 'created' / 'kept' per item is ever printed — never a secret (FR-020).
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { getPayload } from 'payload'

import config from '@payload-config'

import { runSeed, type SeedSettingsJson } from './run-seed'

const seedFile = path.resolve(process.cwd(), 'content/seed/site-settings.json')

try {
  const settings = JSON.parse(await readFile(seedFile, 'utf8')) as SeedSettingsJson
  const payload = await getPayload({ config })

  const result = await runSeed(payload, {
    ownerEmail: process.env.OWNER_EMAIL,
    ownerPassword: process.env.OWNER_PASSWORD,
    settings,
  })

  console.log(`settings: ${result.settings}`)
  console.log(`owner: ${result.owner}`)

  await payload.destroy()
  process.exit(0)
} catch (error) {
  console.error(`seed failed: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
