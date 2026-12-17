import type { Locale } from '@/i18n/routing'

/**
 * Shared helpers for every Feature 002 cached content reader (T021).
 *
 * Public pages never read Payload collections directly: each reader is a
 * `'use cache'` function running `depth: 0` queries with `overrideAccess` and
 * filtering `status: { equals: 'published' }` (data-model.md §1.1). This module
 * holds the pieces every reader repeats: the shared cache profile, bilingual
 * text extraction, the blank-line paragraph splitter, the `sortOrder`
 * comparator and the once-per-outage `*Safe` wrapper.
 */

/**
 * Cache profile for every content reader (matches `getPublicSettings` and the
 * `revalidate` segment config in app/(frontend)/[locale]/layout.tsx).
 *
 * Freshness comes from ON-DEMAND tag revalidation: every dashboard save drops
 * its tags locally and on the live Worker (signed POST to /api/revalidate,
 * src/hooks/revalidateContent.ts), so edits show within KV's ~60 s propagation.
 * The time window is only a safety net for a missed revalidate POST (the
 * dashboard logs a warning; re-saving retries), so it is one day, not 60 s.
 *
 * Why not 60 s (perf investigation 2026-12-16): unstable_cache's `revalidate`
 * also caps the ISR window of every page that reads it, and a 60 s window is no
 * longer than KV's own edge-cache/propagation delay (~60 s). Pages were
 * therefore served STALE on every hit, and every hit queued a background
 * re-render (DO queue → full Payload render → KV writes): 266 queue runs for
 * 329 Worker requests in one hour, and 325–703 of the 1,000 free KV writes/day.
 */
export const CONTENT_CACHE_LIFE = { stale: 60, revalidate: 86_400, expire: 604_800 } as const

/** The `{ en, ar }` pair stored by `bilingualText` fields. */
export type BilingualFieldValue = { en?: string | null; ar?: string | null } | null | undefined

/** Anything that is not a plain string reads as the empty string. */
export function readText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/** The page text for one locale: '' when the field or locale is missing. */
export function readBilingual(field: BilingualFieldValue, locale: Locale): string {
  return readText(field?.[locale])
}

/**
 * Split a stored text into paragraphs on blank lines (one or more newlines with
 * optional whitespace between them, CRLF included), trim each paragraph and
 * drop the empties — so dashboard authors control paragraphs with blank lines
 * and nothing else decides layout.
 */
export function splitParagraphs(text: string): string[] {
  return text
    .split(/\r?\n\s*\r?\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0)
}

/** Anything a `bySortOrder` comparator can order (data-model.md §1.2). */
export type SortOrderable = {
  sortOrder?: number | null
  updatedAt?: unknown
}

const numberOrZero = (value: number | null | undefined): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0

const isoTime = (value: unknown): number => {
  if (typeof value !== 'string') return 0
  const time = Date.parse(value)
  return Number.isNaN(time) ? 0 : time
}

/**
 * Ascending `sortOrder` (data-model.md §1.2), missing/invalid treated as 0.
 * Ties break by the newer `updatedAt` first; without timestamps the comparator
 * returns 0, and `Array#sort` stability (ES2019) keeps the original order —
 * so readers can pre-sort by whatever default they trust and refine here.
 */
export function bySortOrder(a: SortOrderable, b: SortOrderable): number {
  const order = numberOrZero(a.sortOrder) - numberOrZero(b.sortOrder)
  if (order !== 0) return order
  return isoTime(b.updatedAt) - isoTime(a.updatedAt)
}

/** Names currently reporting an outage (the log fires once per outage). */
const outageLogged = new Set<string>()

/**
 * What public pages call instead of a raw reader (T021, FR-022): with the data
 * store unreachable on a cold miss this returns the fallback (usually `[]` or
 * `null`) instead of throwing, and logs `console.error` **once per outage** —
 * message only, no stack, no query, nothing that could leak connection details.
 * The first success clears the flag, so the next outage logs again. Errors are
 * never cached: `fn` runs on every call, and inside `'use cache'` functions a
 * throw is never memoized (the same contract as `getPublicSettingsSafe`).
 */
export async function withOutageFallback<T>(
  label: string,
  fn: () => Promise<T>,
  fallback: T,
): Promise<T> {
  try {
    const value = await fn()
    outageLogged.delete(label)
    return value
  } catch (error) {
    if (!outageLogged.has(label)) {
      outageLogged.add(label)
      console.error(
        `${label} could not be read (showing the localized fallback): ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      )
    }
    return fallback
  }
}
