// Integration tests run Payload against a local Miniflare D1 (same SQLite dialect as production).
// Each run gets a fresh state directory so tests never touch your dev data in .wrangler/state.
import 'dotenv/config'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Assign (never `??=`): setup runs once per test file, and mkdtempSync returns a unique
// directory per call, so int files can never share one D1 database — seed.int.spec.ts
// relies on starting from zero users.
process.env.WRANGLER_PERSIST_PATH = mkdtempSync(join(tmpdir(), 'portfolio-int-'))
process.env.PAYLOAD_SECRET ??= 'test-secret-not-used-in-production'
process.env.AUTH_EVENT_SALT ??= 'test-salt'
process.env.TOTP_ENCRYPTION_KEY ??= 'test-totp-key-32-bytes-long-0000'
