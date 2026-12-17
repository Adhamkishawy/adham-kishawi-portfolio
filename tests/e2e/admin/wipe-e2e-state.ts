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

// The admin server's Next data cache (unstable_cache entries for site-settings,
// about-profile, … — revalidate 86 400 s) lives in its own dist dir
// (next.config.ts `E2E_ADMIN_DIST` → `.next-admin-e2e`) and SURVIVES the
// database wipe. Without clearing it, a fresh seed is masked by the previous
// run's last cached values (observed 2026-12-17: Home showed "Not taking new
// work" and no Facebook link — both left behind by the us2-settings suite of
// the run before). Only the data cache goes; the compile cache stays warm.
const E2E_DATA_CACHE = '.next-admin-e2e/dev/cache/fetch-cache'
rmSync(path.resolve(process.cwd(), E2E_DATA_CACHE), { recursive: true, force: true })
console.log(`e2e data cache wiped: ${E2E_DATA_CACHE}`)
