import type { CollectionAfterChangeHook, PayloadRequest } from 'payload'

import { forgetOldQuestions } from '../lib/ask/forget'

/**
 * The append-only auth event log (data-model.md §2a, T054). Every login failure,
 * lock, successful login and backup-code use is written here with a salted IP hash —
 * a raw IP is never stored, and a code is never logged (FR-017).
 *
 * Pure hashing helpers (Web Crypto only) plus the Payload write helper; no Next
 * imports, so this runs in Node 24 (vitest, payload run) and in the Worker alike.
 */

/** The six event types of data-model.md §2a AuthEvent.type. */
export const AUTH_EVENT_TYPES = [
  'login-failed-password',
  'login-failed-code',
  'locked',
  'login-ok',
  'backup-code-used',
  'password-reset-requested',
] as const

export type AuthEventType = (typeof AUTH_EVENT_TYPES)[number]

/** Entries older than this are swept on write (data-model.md §2a: kept for 90 days). */
export const AUTH_EVENT_RETENTION_DAYS = 90

const encoder = new TextEncoder()

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/**
 * The caller's IP: `cf-connecting-ip` first (set by Cloudflare and not spoofable
 * there), then the first entry of `x-forwarded-for` (first hop = the client).
 */
export function getRequestIp(headers: Headers): string | null {
  const cfIp = headers.get('cf-connecting-ip')
  if (cfIp?.trim()) {
    return cfIp.trim()
  }
  const forwarded = headers.get('x-forwarded-for')
  const first = forwarded?.split(',')[0]?.trim()
  return first || null
}

/**
 * SHA-256 hex of `${salt}:${ip}` (data-model.md §2a AuthEvent.ipHash). The salt makes
 * the hash unmatchable against public rainbow tables of IPs. Throws when the salt is
 * empty: a silent unsalted hash would quietly weaken the guarantee.
 */
export async function hashIp(ip: string, salt: string): Promise<string> {
  if (!salt) {
    throw new Error('AUTH_EVENT_SALT must be set to hash auth-event IPs')
  }
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`${salt}:${ip}`))
  return toHex(digest)
}

/**
 * Write one auth event (T054). Server-side only: the REST create access is closed and
 * this call uses `overrideAccess`. Never throws into the auth flow — an event that
 * cannot be written is logged (message only, no IP, no code) and the login proceeds.
 */
export async function logAuthEvent(req: PayloadRequest, type: AuthEventType): Promise<void> {
  try {
    const salt = process.env.AUTH_EVENT_SALT
    if (!salt) {
      throw new Error('AUTH_EVENT_SALT is not set: auth event not written')
    }
    // No IP header (e.g. the Local API): hash the empty string rather than skipping,
    // so the event itself is still recorded.
    const ip = getRequestIp(req.headers) ?? ''
    // The create deliberately does NOT pass the caller's req: callers are often
    // mid-transaction (the login operation, the REST error path), and a create that
    // joins a transaction which then rolls back or never commits would silently lose
    // the event. A clean Local API call commits on its own.
    await req.payload.create({
      collection: 'auth-events',
      data: {
        type,
        // `at` is required in the create shape (Payload 3.95 keeps required fields
        // required even with a defaultValue), so stamp it here explicitly.
        at: new Date().toISOString(),
        ipHash: await hashIp(ip, salt),
      },
      overrideAccess: true,
    })
  } catch (error) {
    // `type` plus the error message only — no IP, no code, nothing secret.
    req.payload.logger.warn(
      `Auth event not written (${type}): ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
  }
}

/**
 * Keep the log at 90 days without a cron (T054): after every create, delete entries
 * older than the cutoff. `overrideAccess: true` bypasses the closed delete access.
 *
 * No recursion: the sweep only runs for `operation === 'create'` — the deletes it
 * issues fire this hook again with `operation === 'delete'` and return immediately.
 */
export const cleanupOldAuthEvents: CollectionAfterChangeHook = async ({ operation, req }) => {
  if (operation !== 'create') {
    return
  }
  const cutoff = new Date(Date.now() - AUTH_EVENT_RETENTION_DAYS * 24 * 60 * 60 * 1000)
  await req.payload.delete({
    collection: 'auth-events',
    where: { at: { less_than: cutoff.toISOString() } },
    overrideAccess: true,
  })
  // The companion's unanswered questions make the same promise (feature 014).
  await forgetOldQuestions(req.payload)
}
