/**
 * Restores the e2e owner + settings to their seeded state (T051). Run by
 * us3-auth.spec.ts's afterAll through `payload run`, against the same isolated
 * `.wrangler/e2e-state` D1 the dev server on 3101 uses, so the next suite
 * (admin-ar) starts clean even though the server keeps running: clears the
 * 5-failure lock, restores the fixed TOTP secret + the ten known backup codes,
 * puts preferredAdminLanguage back to 'en', and resets SiteSettings to the seed
 * (with context.skipRevalidate so the running dev server's cache is not touched
 * — every test uses unique values, so a ≤ 60 s stale window is harmless).
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { getPayload } from 'payload'

import config from '@payload-config'

import { hashBackupCodes } from '../../../src/auth/backup-codes'
import { encryptSecret } from '../../../src/auth/totp'
import { mapSeedSettings, type SeedSettingsJson } from '../../../src/seed/run-seed'
import { E2E_BACKUP_CODES, E2E_TOTP_SECRET_BASE32 } from './fixtures'

// Hard guard: only ever the e2e state dir, never remote bindings.
const E2E_STATE = '.wrangler/e2e-state'
if (
  process.env.WRANGLER_PERSIST_PATH !== E2E_STATE ||
  process.env.PAYLOAD_REMOTE_BINDINGS === 'true'
) {
  console.error(`refusing to run: set WRANGLER_PERSIST_PATH=${E2E_STATE} without remote bindings`)
  process.exit(1)
}

try {
  const seedFile = path.resolve(process.cwd(), 'content/seed/site-settings.json')
  const settings = JSON.parse(await readFile(seedFile, 'utf8')) as SeedSettingsJson
  const payload = await getPayload({ config })

  const { docs, totalDocs } = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
  })
  if (totalDocs !== 1 || !docs[0]) {
    throw new Error(`expected exactly one owner, found ${totalDocs}`)
  }
  const owner = docs[0]

  // Direct column writes, exactly like src/auth/lockout.ts: the auth-internal
  // loginAttempts/lockUntil columns never go through payload.update.
  await payload.db.updateOne({
    id: owner.id,
    collection: 'users',
    data: { loginAttempts: 0, lockUntil: null },
  })
  await payload.update({
    collection: 'users',
    id: owner.id,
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
  await payload.updateGlobal({
    slug: 'site-settings',
    data: mapSeedSettings(settings),
    overrideAccess: true,
    context: { skipRevalidate: true },
  })

  console.log('e2e reset: owner unlocked, 2FA restored, settings back to seed')
  await payload.destroy()
  process.exit(0)
} catch (error) {
  console.error(`e2e reset failed: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
