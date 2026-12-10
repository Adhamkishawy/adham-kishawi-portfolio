import { revalidateTag } from 'next/cache'
import type { GlobalAfterChangeHook } from 'payload'

import { signRevalidate } from '@/lib/revalidate-signature'

// T043 (FR-013): every successful SiteSettings save drops the `site-settings` cache
// for two audiences:
// - the local preview (pnpm dashboard) — plain revalidateTag inside the Next request;
// - the deployed Worker — it never runs the dashboard (T013 local-admin mode), so we
//   POST an HMAC-signed `{ tag }` to ${PUBLIC_SITE_URL}/api/revalidate (T044), which
//   calls revalidateTag on the live site.
//
// The remote POST never fails the save: the data is already written, and the public
// cache would expire on its own within 60 s anyway. A warning is logged instead.
// Seed and tests opt out with `context.skipRevalidate = true`.

const REMOTE_TIMEOUT_MS = 5_000

export const revalidateSiteSettings: GlobalAfterChangeHook = async ({ req, context }) => {
  if (context.skipRevalidate === true) {
    return
  }

  try {
    // Local preview. expire: 0 — the next local render re-reads the database.
    revalidateTag('site-settings', { expire: 0 })
  } catch {
    // Outside a Next request (pnpm seed through `payload run`) there is no request
    // store to invalidate. Nothing is being rendered, so this is fine.
  }

  const siteUrl = process.env.PUBLIC_SITE_URL?.trim().replace(/\/+$/, '')
  const secret = process.env.REVALIDATE_SECRET

  // Plain local dev has no live site to inform; under vitest (NODE_ENV=test) we never
  // touch the network, whatever the developer's .env contains.
  if (!siteUrl || !secret || process.env.NODE_ENV === 'test') {
    return
  }

  const ts = Math.floor(Date.now() / 1000)
  const body = JSON.stringify({ tag: 'site-settings' })
  const signature = await signRevalidate(secret, body, ts)

  try {
    const response = await fetch(`${siteUrl}/api/revalidate`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-revalidate-ts': String(ts),
        'x-revalidate-signature': signature,
      },
      body,
      signal: AbortSignal.timeout(REMOTE_TIMEOUT_MS),
    })

    if (!response.ok) {
      req.payload.logger.warn(
        `SiteSettings saved, but the live site answered ${response.status} to ` +
          '/api/revalidate — the public cache now lags by up to 60 s.',
      )
    }
  } catch (error) {
    // Timeout or unreachable. Never includes the secret (it is never in the URL,
    // body or error message), only the transport error.
    req.payload.logger.warn(
      'SiteSettings saved, but /api/revalidate could not be reached: ' +
        `${error instanceof Error ? error.message : 'unknown error'}`,
    )
  }
}
