/**
 * Deletes the isolated e2e Miniflare state dir (`.wrangler/e2e-state`). Runs as
 * the FIRST step of the admin webServer command in playwright.config.ts, before
 * tests/e2e/admin/seed-e2e.ts: importing the Payload config there spins up
 * Miniflare and locks the directory, so the wipe must happen in a process that
 * never imports it. Guarded the same way — the owner's real `.wrangler/state`
 * can never be touched.
 */
import { rmSync } from 'node:fs'
import path from 'node:path'

const E2E_STATE = '.wrangler/e2e-state'
if (process.env.WRANGLER_PERSIST_PATH !== E2E_STATE) {
  console.error(
    `refusing to wipe: set WRANGLER_PERSIST_PATH=${E2E_STATE} (got ${JSON.stringify(process.env.WRANGLER_PERSIST_PATH)})`,
  )
  process.exit(1)
}
rmSync(path.resolve(process.cwd(), E2E_STATE), { recursive: true, force: true })
console.log(`e2e state wiped: ${E2E_STATE}`)
