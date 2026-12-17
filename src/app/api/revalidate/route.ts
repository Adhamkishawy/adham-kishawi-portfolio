import { revalidateTag } from 'next/cache'

import { ALLOWED_REVALIDATE_TAGS, type RevalidateTag } from '@/hooks/revalidateContent'
import { verifyRevalidate } from '@/lib/revalidate-signature'

// T044 → T009 (FR-019, contracts/routes.md §6): the one API route the deployed
// Worker answers. A save in the LOCAL dashboard (which edits the production D1
// through remote bindings, T013 local-admin mode) POSTs here so the LIVE site
// drops its cache at once instead of after the one-day CONTENT_CACHE_LIFE window.
//
// The body is either `{ tag }` (Feature 001 compatible) or `{ tags: [...] }`
// (Feature 002 batches several collections in one save). Every entry must be in
// ALLOWED_REVALIDATE_TAGS (src/hooks/revalidateContent.ts).
//
// Auth is an HMAC-SHA256 of `${ts}.${body}` with REVALIDATE_SECRET (never the secret
// itself), replay-limited to a 5-minute window (src/lib/revalidate-signature.ts).
// Every failure answers the same 401 `{ ok: false }`: no detail about what was wrong,
// so the route cannot be used as an oracle. Only POST is exported; Next answers the
// other methods with 405.

const ALLOWED_TAGS: ReadonlySet<string> = new Set(ALLOWED_REVALIDATE_TAGS)

function unauthorized(): Response {
  return Response.json({ ok: false }, { status: 401 })
}

/**
 * `{ tag: string }` or `{ tags: string[] }` → deduplicated allowed tags, or null
 * when the body is neither form, holds a non-string, an unknown tag, or an
 * empty array.
 */
function parseTags(parsed: unknown): RevalidateTag[] | null {
  if (typeof parsed !== 'object' || parsed === null) {
    return null
  }
  const { tag, tags } = parsed as { tag?: unknown; tags?: unknown }

  if (typeof tag === 'string') {
    return ALLOWED_TAGS.has(tag) ? ([tag] as RevalidateTag[]) : null
  }
  if (Array.isArray(tags) && tags.length > 0) {
    if (!tags.every((entry) => typeof entry === 'string' && ALLOWED_TAGS.has(entry))) {
      return null
    }
    return [...new Set(tags)] as RevalidateTag[]
  }
  return null
}

export async function POST(request: Request): Promise<Response> {
  // Never accept unsigned requests — a missing secret means "closed", not "open".
  const secret = process.env.REVALIDATE_SECRET
  if (!secret) {
    return unauthorized()
  }

  // Read the raw body once: the signature covers these exact bytes, so no re-reading.
  const body = await request.text()
  const ts = Number(request.headers.get('x-revalidate-ts'))
  const signature = request.headers.get('x-revalidate-signature') ?? ''

  const signed =
    Number.isInteger(ts) && (await verifyRevalidate(secret, body, ts, signature, Date.now() / 1000))
  if (!signed) {
    return unauthorized()
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(body)
  } catch {
    return unauthorized()
  }

  const tags = parseTags(parsed)
  if (!tags) {
    return unauthorized()
  }

  // expire: 0 — never serve the stale entry; the next request re-reads D1 (T043).
  for (const tag of tags) {
    revalidateTag(tag, { expire: 0 })
  }
  return Response.json({ ok: true })
}
