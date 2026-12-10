/**
 * E2E seed for the isolated admin D1 (T046/T040/T051). Run by the admin webServer
 * command in playwright.config.ts BEFORE `next dev` starts:
 *
 *   pnpm exec cross-env WRANGLER_PERSIST_PATH=.wrangler/e2e-state payload run tests/e2e/admin/seed-e2e.ts
 *
 * Why the webServer command and not a Playwright globalSetup: Playwright starts
 * its webServers BEFORE globalSetup, so a globalSetup seed would race the dev
 * server's own first-getPayload schema push on the same SQLite files. Chaining
 * wipe → seed → `next dev` in one command keeps the two processes strictly
 * sequential — the server only boots once the state dir is seeded.
 *
 * The state dir is wiped by tests/e2e/admin/wipe-e2e-state.ts (the step before
 * this one in the same command) because importing the Payload config here
 * already spins up Miniflare and locks the directory. This script refuses to
 * run with any WRANGLER_PERSIST_PATH other than `.wrangler/e2e-state`, so the
 * owner's real `.wrangler/state` can never be touched, then seeds the fake
 * owner with 2FA ENABLED: fixed TOTP secret + known backup codes (hashes
 * only), plus the SiteSettings seed via runSeed.
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { getPayload } from 'payload'

import config from '@payload-config'

import { hashBackupCodes } from '../../../src/auth/backup-codes'
import { encryptSecret } from '../../../src/auth/totp'
import { runSeed, type SeedSettingsJson } from '../../../src/seed/run-seed'
import {
  E2E_BACKUP_CODES,
  E2E_OWNER_EMAIL,
  E2E_OWNER_PASSWORD,
  E2E_TOTP_SECRET_BASE32,
} from './fixtures'

// Hard guard: this script DELETES a state directory — only ever the e2e one, and
// never with remote bindings (production D1).
const E2E_STATE = '.wrangler/e2e-state'
if (process.env.WRANGLER_PERSIST_PATH !== E2E_STATE) {
  console.error(
    `refusing to run: set WRANGLER_PERSIST_PATH=${E2E_STATE} (got ${JSON.stringify(process.env.WRANGLER_PERSIST_PATH)})`,
  )
  process.exit(1)
}
if (process.env.PAYLOAD_REMOTE_BINDINGS === 'true') {
  console.error('refusing to run: PAYLOAD_REMOTE_BINDINGS=true would touch the production D1')
  process.exit(1)
}

const seedFile = path.resolve(process.cwd(), 'content/seed/site-settings.json')

try {
  const settings = JSON.parse(await readFile(seedFile, 'utf8')) as SeedSettingsJson
  const payload = await getPayload({ config }) // first getPayload pushes the schema

  // Owner + settings, exactly like a fresh environment (US4).
  const result = await runSeed(payload, {
    ownerEmail: E2E_OWNER_EMAIL,
    ownerPassword: E2E_OWNER_PASSWORD,
    settings,
  })

  // Exactly one owner, then flip 2FA on with the FIXED test material: the TOTP
  // secret is encrypted with TOTP_ENCRYPTION_KEY (from the local .env via
  // `payload run` — the value never appears in this file or in test output),
  // and the ten known backup codes are stored as SHA-256 hashes only (FR-020).
  // overrideAccess bypasses access.create and the closed twoFactor group.
  const { docs, totalDocs } = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 2,
  })
  if (totalDocs !== 1 || !docs[0]) {
    throw new Error(`expected exactly one owner after the seed, found ${totalDocs}`)
  }
  await payload.update({
    collection: 'users',
    id: docs[0].id,
    overrideAccess: true,
    data: {
      preferredAdminLanguage: 'en',
      twoFactor: {
        enabled: true,
        secret: await encryptSecret(E2E_TOTP_SECRET_BASE32),
        backupCodes: await hashBackupCodes([...E2E_BACKUP_CODES]),
        lastUsedStep: null,
        mustReEnrol: false,
      },
    },
  })

  console.log(`e2e seed: settings ${result.settings}, owner ${result.owner}, 2FA enabled`)
  await payload.destroy()
  process.exit(0)
} catch (error) {
  console.error(`e2e seed failed: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
