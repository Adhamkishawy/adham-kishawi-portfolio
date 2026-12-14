/**
 * Server-side Turnstile verification (004 contracts/contact-form.md §4 step 2)
 * against Cloudflare's siteverify endpoint — no SDK, one fetch.
 *
 * Outcomes map to the action's error codes:
 * - `passed`  → continue the pipeline
 * - `failed`  → missing / expired / rejected token (VERIFICATION_FAILED with a
 *   clean retry that preserves input)
 * - `outage`  → Cloudflare unreachable (SERVICE_UNAVAILABLE-style honest
 *   degrade, spec edge case "Verification service outage")
 */

export type TurnstileOutcome = 'passed' | 'failed' | 'outage'

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

export async function verifyTurnstile(input: {
  token: string | null | undefined
  ip?: string | null
  now?: () => number
}): Promise<TurnstileOutcome> {
  const token = typeof input.token === 'string' ? input.token.trim() : ''
  if (token.length === 0) return 'failed'

  const secret = process.env.TURNSTILE_SECRET_KEY ?? ''
  // No secret configured (fresh env): behave like an outage, never a silent
  // pass — the honest degrade state, not a security hole.
  if (secret.length === 0) return 'outage'

  const body = new URLSearchParams({ secret, response: token })
  if (input.ip) body.set('remoteip', input.ip)

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(SITEVERIFY_URL, {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(10_000),
      })
      if (response.ok) {
        const result = (await response.json()) as { success?: unknown }
        return result.success === true ? 'passed' : 'failed'
      }
    } catch {
      // Transient network hiccup / timeout — retry once below before failing open/closed.
    }
    if (attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }
  return 'outage'
}
