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

export const CONTACT_RATE_LIMIT_MAX = 6
export const CONTACT_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000
/** Lazy cleanup horizon: rows older than 2× the window are dead weight. */
const CLEANUP_AFTER_MS = 2 * CONTACT_RATE_LIMIT_WINDOW_MS

export type RateLimitRow = { window_start: string; count: number }

export type RateLimitDecision = { allowed: true } | { allowed: false; retryAtMs: number }

/** Minimal structural type for the adapter's raw-SQL surface (execute). */
type RawSqlClient = {
  execute: (args: { sql: unknown }) => Promise<unknown>
}

/** The hour bucket a timestamp falls into, as an ISO string (PK component). */
export function hourBucketIso(nowMs: number): string {
  const bucketMs = Math.floor(nowMs / CONTACT_RATE_LIMIT_WINDOW_MS) * CONTACT_RATE_LIMIT_WINDOW_MS
  return new Date(bucketMs).toISOString()
}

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
 * the rolling hour counts every row whose `window_start` is newer than
 * `now − 1 h`; the retry opens when the OLDEST contributing row leaves it.
 */
export function evaluateWindow(
  rows: readonly RateLimitRow[],
  nowMs: number,
): { sum: number; oldestWindowMs: number | null } {
  const sinceMs = nowMs - CONTACT_RATE_LIMIT_WINDOW_MS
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
): RateLimitDecision {
  const { sum, oldestWindowMs } = evaluateWindow(rows, nowMs)
  if (sum < CONTACT_RATE_LIMIT_MAX) return { allowed: true }
  const retryAtMs = oldestWindowMs === null ? nowMs + CONTACT_RATE_LIMIT_WINDOW_MS : oldestWindowMs + CONTACT_RATE_LIMIT_WINDOW_MS
  return { allowed: false, retryAtMs }
}

function readRows(result: unknown): RateLimitRow[] {
  const rows =
    result && typeof result === 'object' && Array.isArray((result as { rows?: unknown }).rows)
      ? ((result as { rows: unknown[] }).rows as RateLimitRow[])
      : []
  return rows.filter(
    (row) => typeof row?.window_start === 'string' && typeof row?.count === 'number',
  )
}

/**
 * The orchestrating check: read the visitor's contributing rows, decide, and
 * only on `allowed` upsert the current bucket + lazily delete dead rows.
 * Rejected submissions never write.
 */
export async function checkContactRateLimit(
  payload: Payload,
  input: { ip: string; userAgent: string; now?: number },
): Promise<RateLimitDecision & { visitorHash: string }> {
  const now = input.now ?? Date.now()
  const salt = process.env.RATE_LIMIT_SALT ?? ''
  const visitorHash = await computeVisitorHash(input.ip, input.userAgent, salt)
  const raw = payload.db as unknown as RawSqlClient

  const sinceIso = new Date(now - CONTACT_RATE_LIMIT_WINDOW_MS).toISOString()
  const counted = readRows(
    await raw.execute({
      sql: sql`SELECT window_start, count FROM contact_rate_limits WHERE visitor_hash = ${visitorHash} AND window_start > ${sinceIso} ORDER BY window_start ASC`,
    }),
  )

  const decision = decideWindow(counted, now)
  if (!decision.allowed) {
    return { ...decision, visitorHash }
  }

  const bucket = hourBucketIso(now)
  const nowIso = new Date(now).toISOString()
  await raw.execute({
    sql: sql`INSERT INTO contact_rate_limits (visitor_hash, window_start, count, updated_at)
             VALUES (${visitorHash}, ${bucket}, 1, ${nowIso})
             ON CONFLICT (visitor_hash, window_start) DO UPDATE SET count = count + 1, updated_at = ${nowIso}`,
  })
  await raw.execute({
    sql: sql`DELETE FROM contact_rate_limits WHERE window_start < ${new Date(now - CLEANUP_AFTER_MS).toISOString()}`,
  })

  return { allowed: true, visitorHash }
}
