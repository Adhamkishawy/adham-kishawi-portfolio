import { revalidateTag } from 'next/cache'

import { verifyRevalidate } from '@/lib/revalidate-signature'

// T044 (FR-013, contracts/routes.md): the one API route the deployed Worker answers.
// A save in the LOCAL dashboard (which edits the production D1 through remote
// bindings, T013 local-admin mode) POSTs here so the LIVE site drops its
// `site-settings` cache at once instead of after the 60 s cacheLife.
//
// Auth is an HMAC-SHA256 of `${ts}.${body}` with REVALIDATE_SECRET (never the secret
// itself), replay-limited to a 5-minute window (src/lib/revalidate-signature.ts).
// Every failure answers the same 401 `{ ok: false }`: no detail about what was wrong,
// so the route cannot be used as an oracle. Only POST is exported; Next answers the
// other methods with 405.

const ALLOWED_TAG = 'site-settings'

function unauthorized(): Response {
  return Response.json({ ok: false }, { status: 401 })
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

  const tag = (parsed as { tag?: unknown } | null)?.tag
  if (tag !== ALLOWED_TAG) {
    return unauthorized()
  }

  // expire: 0 — never serve the stale entry; the next request re-reads D1 (T043).
  revalidateTag(ALLOWED_TAG, { expire: 0 })
  return Response.json({ ok: true })
}
