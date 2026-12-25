/**
 * Backup-code login (T056): POST /api/users/2fa/backup { code } — the alternative
 * second step for a login that already passed the password check. One unused code
 * from the ten issued at enrolment is consumed (verifyAndConsumeBackupCode), the
 * session is marked verified exactly like a TOTP verify would, and a `mustReEnrol`
 * flag is stored so the admin view prompts a fresh enrolment (new codes) — by the
 * time one backup code is needed, the phone with the authenticator app may be gone.
 *
 * Wrong codes share the password/code lock (FR-017): each one logs
 * `login-failed-code` and increments loginAttempts; the 5th locks for 15 minutes
 * (423, bilingual). Re-enrolment/disabling stays gated behind a fully verified
 * session because the enrol endpoint requires one whenever 2FA is enabled.
 */
import type { Endpoint, PayloadHandler } from 'payload'

import { verifyAndConsumeBackupCode, type BackupCodeRecord } from '../auth/backup-codes'
import { logAuthEvent } from '../auth/events'
import { getLockState, registerFailedCodeAttempt } from '../auth/lockout'
import {
  freshUser,
  jsonError,
  jsonOk,
  MESSAGES,
  readBody,
  requireCode,
  verifiedCookie,
} from './two-factor'

const backupHandler: PayloadHandler = async (req) => {
  if (!req.user) {
    return jsonError(401, MESSAGES.notLoggedIn)
  }
  const body = await readBody(req)
  const code = requireCode(body)
  if (!code) {
    return jsonError(400, MESSAGES.wrongBody)
  }
  const user = await freshUser(req, req.user.id)
  if (!user.twoFactor?.enabled || !user.twoFactor.backupCodes?.length) {
    return jsonError(400, MESSAGES.notEnabled)
  }
  // Same lock as the TOTP second step (FR-017): a locked account takes no codes.
  if ((await getLockState(req, user.id)).isLocked) {
    return jsonError(423, MESSAGES.locked)
  }
  const stored = user.twoFactor.backupCodes as BackupCodeRecord[]
  const result = await verifyAndConsumeBackupCode(stored, code)
  if (!result.ok) {
    await logAuthEvent(req, 'login-failed-code')
    await registerFailedCodeAttempt(req, user.id, user.twoFactor.lastUsedStep)
    return jsonError(401, MESSAGES.wrongCode)
  }
  // Consume + flag in one write: the group is rewritten whole (same pattern as the
  // other 2FA endpoints), keeping the secret and lastUsedStep untouched.
  await req.payload.update({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    data: {
      twoFactor: {
        ...(user.twoFactor ?? {}),
        enabled: true,
        backupCodes: result.codes,
        mustReEnrol: true,
      },
    },
  })
  await logAuthEvent(req, 'backup-code-used')
  // Success resets the shared counter, exactly like the TOTP verify and password
  // login paths — a completed sign-in never leaves stale failures behind (FR-017).
  await req.payload.db.updateOne({
    id: user.id,
    collection: 'users',
    data: { loginAttempts: 0, lockUntil: null },
  })
  const cookie = await verifiedCookie(req, user)
  if (!cookie) {
    return jsonError(403, MESSAGES.noSessionBinding)
  }
  return jsonOk({ verified: true, mustReEnrol: true }, cookie)
}

/** Mounted on the Users collection next to the other 2FA endpoints. */
export const backupCodeEndpoints: Omit<Endpoint, 'root'>[] = [
  { path: '/2fa/backup', method: 'post', handler: backupHandler },
]
