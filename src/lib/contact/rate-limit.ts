import { sql } from '@payloadcms/db-d1-sqlite'
import type { Payload } from 'payload'

/**
 * The per-visitor sliding-window rate limiter (004 data-model.md §4):
 * 6 submissions per rolling hour per visitor, counted on D1 — never KV, whose
 * 1,000 writes/day free budget already belongs to deploys + ISR (research
 * §3, the Feature 003 lesson).
 *
 * The visitor key is an HMAC-SHA-256 of IP + a User-Agent fragment under
 * `RATE_LIMIT_SALT` — the raw IP / UA never touch storage (privacy,
 * data-model.md §6). The counter increments ONLY after the Turnstile check
 * passes (contracts/contact-form.md §4), so scripted failures cannot exhaust
 * a victim's quota.
 */

/**
 * 6 per rolling hour (clarified 2026-12-12). `CONTACT_RATE_LIMIT_MAX` exists
 * purely for e2e isolation: sequential public-server scenarios share one
 * visitor window (same IP + UA), so the public e2e server raises the ceiling
 * — the admin-e2e server keeps the real 6 (us4 proves the limit there) and
 * the int tests pin the pure math to the default.
 */
export const CONTACT_RATE_LIMIT_MAX =
  Number(process.env.CONTACT_RATE_LIMIT_MAX) > 0 ? Number(process.env.CONTACT_RATE_LIMIT_MAX) : 6
export const CONTACT_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000
/**
 * Sends are counted in 5-minute buckets, and a bucket counts until its LAST
 * minute is an hour old. (Whole-hour buckets forgot six sends made at 10:59 as
 * soon as it was 11:00, so twelve could arrive within two minutes.)
 */
export const CONTACT_RATE_LIMIT_BUCKET_MS = 5 * 60 * 1000
/** How far back a bucket may have started and still hold a send that counts. */
const LOOKBACK_MS = CONTACT_RATE_LIMIT_WINDOW_MS + CONTACT_RATE_LIMIT_BUCKET_MS
/** Lazy cleanup horizon: rows older than 2× the window are dead weight. */
const CLEANUP_AFTER_MS = 2 * CONTACT_RATE_LIMIT_WINDOW_MS

export type RateLimitRow = { window_start: string; count: number }

export type RateLimitDecision = { allowed: true } | { allowed: false; retryAtMs: number }

/** The adapter's drizzle instance — the runtime-verified raw-SQL surface
 * (scripts/introspect-db.ts, 2026-12-12): `payload.db.drizzle.run(sql)` is
 * drizzle's own bound method, immune to the adapter-execute this-binding trap. */
type RawSqlClient = {
  drizzle: { run: (query: unknown) => Promise<unknown> }
}

/** The bucket a timestamp falls into, as an ISO string (PK component). */
export function bucketIso(nowMs: number): string {
  const bucketMs = Math.floor(nowMs / CONTACT_RATE_LIMIT_BUCKET_MS) * CONTACT_RATE_LIMIT_BUCKET_MS
  return new Date(bucketMs).toISOString()
}

/**
 * Development fallback when RATE_LIMIT_SALT is unset (no .dev.vars yet):
 * keeps local dev + e2e working out of the box. Deployments set a real
 * secret (`wrangler secret put RATE_LIMIT_SALT`) — quickstart.md §1.
 */
const FALLBACK_SALT = 'adham-portfolio-dev-rate-limit-salt'

/** HMAC-SHA-256(visitor key, salt) as hex — deterministic, salt-sensitive. */
export async function computeVisitorHash(
  ip: string,
  userAgent: string,
  salt: string,
): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(salt),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`${ip}|${userAgent.slice(0, 120)}`),
  )
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Pure window evaluation over the visitor's contributing rows (unit-tested):
 * the rolling hour counts every bucket that may still hold a send newer than
 * `now − 1 h`; the retry opens when the OLDEST contributing bucket leaves it.
 */
export function evaluateWindow(
  rows: readonly RateLimitRow[],
  nowMs: number,
): { sum: number; oldestWindowMs: number | null } {
  const sinceMs = nowMs - LOOKBACK_MS
  let sum = 0
  let oldestWindowMs: number | null = null
  for (const row of rows) {
    const windowMs = Date.parse(row.window_start)
    if (Number.isFinite(windowMs) && windowMs > sinceMs) {
      sum += row.count
      if (oldestWindowMs === null || windowMs < oldestWindowMs) {
        oldestWindowMs = windowMs
      }
    }
  }
  return { sum, oldestWindowMs }
}

/** The decision for the current submit given the counted window. */
export function decideWindow(
  rows: readonly RateLimitRow[],
  nowMs: number,
  max: number = CONTACT_RATE_LIMIT_MAX,
): RateLimitDecision {
  const { sum, oldestWindowMs } = evaluateWindow(rows, nowMs)
  if (sum < max) return { allowed: true }
  const retryAtMs = (oldestWindowMs ?? nowMs) + LOOKBACK_MS
  return { allowed: false, retryAtMs }
}

function readRows(result: unknown): RateLimitRow[] {
  // D1 results carry `.results`; drizzle's `.all()` variants carry `.rows`.
  const rows =
    result && typeof result === 'object'
      ? ((result as { results?: unknown; rows?: unknown }).results ??
        (result as { rows?: unknown }).rows)
      : null
  if (!Array.isArray(rows)) return []
  return (rows as RateLimitRow[]).filter(
    (row) => typeof row?.window_start === 'string' && typeof row?.count === 'number',
  )
}

/**
 * The orchestrating check: read the visitor's contributing rows, decide, and
 * only on `allowed` upsert the current bucket + lazily delete dead rows.
 * Rejected submissions never write.
 */
/**
 * The dev server schema-pushes the DB to Payload's drizzle schema on boot and
 * drops raw tables it does not know — so this table recreates itself
 * idempotently on first use per process (the migration still creates it on
 * the remote D1, where nothing ever pushes; runtime-verified 2026-12-12).
 */
let tableEnsured = false
async function ensureTable(run: (query: unknown) => Promise<unknown>): Promise<void> {
  if (tableEnsured) return
  await run(
    sql`CREATE TABLE IF NOT EXISTS \`contact_rate_limits\` (
        \`visitor_hash\` text NOT NULL,
        \`window_start\` text NOT NULL,
        \`count\` integer DEFAULT 0 NOT NULL,
        \`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
        PRIMARY KEY (\`visitor_hash\`, \`window_start\`)
      );`,
  )
  await run(
    sql`CREATE INDEX IF NOT EXISTS \`contact_rate_limits_window_start_idx\` ON \`contact_rate_limits\` (\`window_start\`);`,
  )
  tableEnsured = true
}

export async function checkContactRateLimit(
  payload: Payload,
  input: {
    ip: string
    userAgent: string
    now?: number
    /** Another counter of the same kind (feature 014: `ask`), with its own ceiling. */
    scope?: { name: string; max: number }
  },
): Promise<RateLimitDecision & { visitorHash: string }> {
  const now = input.now ?? Date.now()
  const salt = process.env.RATE_LIMIT_SALT || FALLBACK_SALT
  if (salt === FALLBACK_SALT && process.env.NODE_ENV === 'production') {
    // The fallback is public (it is in this repository): say so in the logs.
    console.error('RATE_LIMIT_SALT is not set: visitor hashes use the public development salt')
  }
  const visitorHash = await computeVisitorHash(
    input.scope ? `${input.scope.name}:${input.ip}` : input.ip,
    input.userAgent,
    salt,
  )

  const { drizzle } = payload.db as unknown as RawSqlClient
  const run = drizzle.run.bind(drizzle)
  await ensureTable(run)

  const sinceIso = new Date(now - LOOKBACK_MS).toISOString()
  const counted = readRows(
    await run(
      sql`SELECT window_start, count FROM contact_rate_limits WHERE visitor_hash = ${visitorHash} AND window_start > ${sinceIso} ORDER BY window_start ASC`,
    ),
  )

  const decision = decideWindow(counted, now, input.scope?.max)
  if (!decision.allowed) {
    return { ...decision, visitorHash }
  }

  const bucket = bucketIso(now)
  const nowIso = new Date(now).toISOString()
  await run(
    sql`INSERT INTO contact_rate_limits (visitor_hash, window_start, count, updated_at)
        VALUES (${visitorHash}, ${bucket}, 1, ${nowIso})
        ON CONFLICT (visitor_hash, window_start) DO UPDATE SET count = count + 1, updated_at = ${nowIso}`,
  )
  await run(
    sql`DELETE FROM contact_rate_limits WHERE window_start < ${new Date(now - CLEANUP_AFTER_MS).toISOString()}`,
  )

  return { allowed: true, visitorHash }
}
