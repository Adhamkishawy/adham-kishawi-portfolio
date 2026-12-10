/**
 * FR-016a gate (T055): `twoFactor.enabled` must be true AND the current login must
 * have passed the second factor before the account can reach any dashboard data.
 *
 * "Verified" means the httpOnly `${cookiePrefix}-2fa` cookie holds a valid HMAC (key
 * = PAYLOAD_SECRET) over `${userId}.${sessionId}` — see src/auth/two-factor-session.ts.
 * Sessions that only passed the password step (or none) are rejected, and a fresh
 * password login always invalidates the old cookie because it mints a new session id.
 *
 * Local API calls with `overrideAccess: true` (seed, tests, server code) never run
 * access control at all, so they are unaffected — as is the public site, which reads
 * SiteSettings through src/lib/settings.ts with `overrideAccess`.
 */
import type { PayloadRequest } from 'payload'

import { readCookie, twoFactorCookieName, verifyTwoFactorSession } from './two-factor-session'

/** What ownerVerified needs from req.user (the generated User type lacks `_sid`). */
type SessionUser = {
  id?: string | number
  _sid?: unknown
  twoFactor?: { enabled?: boolean | null } | null
}

/**
 * True when the requester is the owner with 2FA enabled and a session-verification
 * cookie bound to the CURRENT login. Use as (or inside) collection/global access
 * functions; returns a plain boolean, so combine it with self-scoping where needed.
 */
export async function ownerVerified({ req }: { req: PayloadRequest }): Promise<boolean> {
  const user = req.user as SessionUser | null | undefined
  if (!user?.id) {
    return false
  }
  // While 2FA is off the owner can only use the enrol/confirm endpoints (FR-016a).
  if (!user.twoFactor?.enabled) {
    return false
  }
  // The auth strategy copies the session id onto req.user as `_sid`. Without it the
  // verification cannot be bound to this login, so it must fail closed.
  const sessionId = typeof user._sid === 'string' ? user._sid : null
  if (!sessionId) {
    return false
  }
  // config.secret is the env PAYLOAD_SECRET — the same value the endpoints sign the
  // cookie with (req.payload.secret is a derived instance value, not this one).
  const secret = req.payload.config.secret
  if (!secret) {
    return false
  }
  const value = readCookie(req.headers, twoFactorCookieName(req.payload.config.cookiePrefix))
  if (!value) {
    return false
  }
  return verifyTwoFactorSession({ payloadSecret: secret, userId: user.id, sessionId, value })
}
