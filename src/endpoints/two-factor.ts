/**
 * The custom 2FA endpoints (T055, spike T047 decision), mounted on the Users
 * collection as /api/users/2fa/enrol | confirm | verify.
 *
 * All three require a logged-in user (the REST layer fills req.user from the session
 * cookie — the password step) and all writes to twoFactor.* use `overrideAccess:
 * true`, because the group is unreadable/unwritable through the API (FR-020).
 *
 * The wrong-code path (verify) increments the SAME loginAttempts the password path
 * uses and locks at the same thresholds (FR-017). Counters move through direct
 * `payload.db.updateOne` calls ($inc), never through a whole-document write, so a
 * parallel password login cannot roll the counter back (spike T047, payload PR
 * #17596).
 */
import type { Endpoint, PayloadHandler, PayloadRequest } from 'payload'

import {
  generateBackupCodes,
  hashBackupCodes,
  type BackupCodeRecord,
} from '../auth/backup-codes'
import { logAuthEvent } from '../auth/events'
import { getLockState, registerFailedCodeAttempt } from '../auth/lockout'
import { ownerVerified } from '../auth/require-2fa'
import { createEnrolment, decryptSecret, encryptSecret, verifyTotp } from '../auth/totp'
import { buildTwoFactorCookie } from '../auth/two-factor-session'
import type { User } from '../payload-types'

export type Bilingual = { en: string; ar: string }

export const MESSAGES = {
  notLoggedIn: {
    en: 'You must log in with your password first.',
    ar: 'لازم تسجل الدخول بكلمة السر الأول.',
  },
  wrongBody: { en: 'Send a JSON body with a code field.', ar: 'ابعت body من نوع JSON فيه حقل الكود.' },
  alreadyEnabled: {
    en: 'Two-step verification is already on. Verify a code from your app before changing it.',
    ar: 'التحقق بخطوتين شغال بالفعل. اتحقق بكود من التطبيق قبل ما تغيّره.',
  },
  noPending: {
    en: 'No enrolment in progress. Start one with /2fa/enrol first.',
    ar: 'مفيش تفعيل شغال. ابدأ واحد من /2fa/enrol الأول.',
  },
  notEnabled: {
    en: 'Two-step verification is not set up yet. Enrol first.',
    ar: 'التحقق بخطوتين لسه مش متظبط. فعّله الأول.',
  },
  wrongCode: { en: 'Wrong code. Try again.', ar: 'الكود غلط. جرّب تاني.' },
  locked: {
    en: 'Too many failed attempts. The account is locked for 15 minutes.',
    ar: 'محاولات فاشلة كتير. الحساب اتقفل لمدة ١٥ دقيقة.',
  },
  noSessionBinding: {
    en: 'This session cannot be marked verified. Log in again.',
    ar: 'الجلسة دي مش ممكن تتعلم كمُتحقَّقة. سجّل الدخول تاني.',
  },
} satisfies Record<string, Bilingual>

export function jsonError(status: number, message: Bilingual): Response {
  return new Response(JSON.stringify({ message }), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

export function jsonOk(body: Record<string, unknown>, setCookie?: string): Response {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (setCookie) {
    headers['set-cookie'] = setCookie
  }
  return new Response(JSON.stringify(body), { status: 200, headers })
}

/** Read the JSON body defensively: an empty or non-JSON body behaves like no code. */
export async function readBody(req: PayloadRequest): Promise<{ code?: unknown }> {
  try {
    if (typeof req.json !== 'function') {
      return {}
    }
    const parsed = (await req.json()) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as { code?: unknown }) : {}
  } catch {
    return {}
  }
}

export function requireCode(body: { code?: unknown }): string | null {
  return typeof body.code === 'string' && body.code.trim() ? body.code : null
}

/** Ground truth for twoFactor state, bypassing the closed field access. */
export async function freshUser(req: PayloadRequest, id: string | number): Promise<User> {
  return req.payload.findByID({
    collection: 'users',
    id,
    depth: 0,
    overrideAccess: true,
  })
}

/** The Payload session id of the current login (`_sid`, set by the auth strategy). */
function sessionId(req: PayloadRequest): string | null {
  const sid = (req.user as { _sid?: unknown } | null | undefined)?._sid
  return typeof sid === 'string' && sid ? sid : null
}

/** Serialize the session-verified cookie for the current login, or null without an id. */
export async function verifiedCookie(req: PayloadRequest, user: User): Promise<string | null> {
  const sid = sessionId(req)
  if (!sid) {
    return null
  }
  return buildTwoFactorCookie({
    cookiePrefix: req.payload.config.cookiePrefix,
    // config.secret is the env PAYLOAD_SECRET the access gate also verifies with —
    // req.payload.secret is a derived instance value and must not be mixed in here.
    payloadSecret: req.payload.config.secret,
    userId: user.id,
    sessionId: sid,
  })
}

/**
 * POST /api/users/2fa/enrol — start (or restart) an enrolment: a new secret is stored
 * ENCRYPTED and pending (enabled stays false). Allowed while 2FA is off, or — for a
 * re-enrolment/disabled turn-off — with a fully verified session (data-model.md
 * OwnerAccount invariants). The secret is returned ONCE, here, in plain base32.
 */
const enrolHandler: PayloadHandler = async (req) => {
  if (!req.user) {
    return jsonError(401, MESSAGES.notLoggedIn)
  }
  const user = await freshUser(req, req.user.id)
  // Re-enrolment or turning 2FA off requires the second factor (FR-016a invariant).
  if (user.twoFactor?.enabled && !(await ownerVerified({ req }))) {
    return jsonError(403, MESSAGES.alreadyEnabled)
  }
  const enrolment = createEnrolment(user.email)
  await req.payload.update({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    data: {
      // The whole group is rewritten: pending state keeps existing backup codes and
      // lastUsedStep untouched until a confirm replaces them.
      twoFactor: {
        ...(user.twoFactor ?? {}),
        enabled: false,
        // A fresh enrolment retires the re-enrolment prompt from a spent backup code
        // (T056): confirm will issue a whole new set of codes.
        mustReEnrol: false,
        secret: await encryptSecret(enrolment.secretBase32),
      },
    },
  })
  return jsonOk({ otpauthUrl: enrolment.otpauthUrl, secret: enrolment.secretBase32 })
}

/**
 * POST /api/users/2fa/confirm { code } — finish an enrolment: the code is checked
 * against the pending secret, then 2FA goes live (enabled, lastUsedStep) with 10
 * fresh backup codes stored as hashes only. The plain codes are returned ONCE and the
 * session is marked verified.
 */
const confirmHandler: PayloadHandler = async (req) => {
  if (!req.user) {
    return jsonError(401, MESSAGES.notLoggedIn)
  }
  const body = await readBody(req)
  const code = requireCode(body)
  if (!code) {
    return jsonError(400, MESSAGES.wrongBody)
  }
  const user = await freshUser(req, req.user.id)
  const pendingSecret = user.twoFactor?.secret
  if (!pendingSecret) {
    return jsonError(400, MESSAGES.noPending)
  }
  if (user.twoFactor?.enabled) {
    return jsonError(403, MESSAGES.alreadyEnabled)
  }
  const secretBase32 = await decryptSecret(pendingSecret)
  const result = verifyTotp({ secretBase32, code, lastUsedStep: null })
  if (!result.ok) {
    // A wrong confirmation code is still a wrong code (FR-017 logging); it does not
    // touch the shared lock counter — that guards the login second step.
    await logAuthEvent(req, 'login-failed-code')
    return jsonError(401, MESSAGES.wrongCode)
  }
  const plainCodes = await generateBackupCodes()
  const backupCodes: BackupCodeRecord[] = await hashBackupCodes(plainCodes)
  await req.payload.update({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    data: {
      twoFactor: {
        ...(user.twoFactor ?? {}),
        enabled: true,
        backupCodes,
        lastUsedStep: result.step,
      },
    },
  })
  const cookie = await verifiedCookie(req, user)
  if (!cookie) {
    return jsonError(403, MESSAGES.noSessionBinding)
  }
  return jsonOk({ backupCodes: plainCodes }, cookie)
}

/**
 * POST /api/users/2fa/verify { code } — the login second step. Wrong codes share the
 * password lock (FR-017): each one logs `login-failed-code` and increments
 * loginAttempts; the 5th locks for 15 minutes (423, bilingual). A correct code
 * rejects any already-used step (FR-016a anti-replay), resets the counter, records
 * the step, and marks the session verified.
 */
const verifyHandler: PayloadHandler = async (req) => {
  if (!req.user) {
    return jsonError(401, MESSAGES.notLoggedIn)
  }
  const body = await readBody(req)
  const code = requireCode(body)
  if (!code) {
    return jsonError(400, MESSAGES.wrongBody)
  }
  const user = await freshUser(req, req.user.id)
  if (!user.twoFactor?.enabled || !user.twoFactor.secret) {
    return jsonError(400, MESSAGES.notEnabled)
  }
  // lockUntil is an auth-internal column that normal reads sanitize away, so ask the
  // DB directly — exactly like Payload's own login flow does.
  if ((await getLockState(req, user.id)).isLocked) {
    return jsonError(423, MESSAGES.locked)
  }
  const secretBase32 = await decryptSecret(user.twoFactor.secret)
  const result = verifyTotp({
    secretBase32,
    code,
    lastUsedStep: user.twoFactor.lastUsedStep ?? null,
  })
  if (!result.ok) {
    await logAuthEvent(req, 'login-failed-code')
    await registerFailedCodeAttempt(req, user.id, user.twoFactor.lastUsedStep)
    return jsonError(401, MESSAGES.wrongCode)
  }
  // Success: clear the shared counter with a direct atomic UPDATE — simple columns
  // keep this on the adapter's optimized path, and loginAttempts/lockUntil never go
  // through payload.update, so a parallel login cannot write a stale counter back.
  await req.payload.db.updateOne({
    id: user.id,
    collection: 'users',
    data: { loginAttempts: 0, lockUntil: null },
  })
  // The accepted step goes through the Local API: it merges onto the existing row,
  // while a partial db upsert cannot satisfy the NOT NULL columns (email). The
  // group's arrays (backupCodes) also need the full write path.
  await req.payload.update({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    data: {
      twoFactor: {
        ...(user.twoFactor ?? {}),
        backupCodes: user.twoFactor?.backupCodes ?? [],
        lastUsedStep: result.step,
      },
    },
  })
  const cookie = await verifiedCookie(req, user)
  if (!cookie) {
    return jsonError(403, MESSAGES.noSessionBinding)
  }
  return jsonOk({ verified: true }, cookie)
}

/**
 * GET /api/users/2fa/status — the admin view's only data source (T056/batch C). Tells
 * the browser which of the three UI states to show: logged out, enrolment, or the
 * second step. Never returns a secret, a code, or anything from the twoFactor group
 * beyond the two booleans the UI needs.
 */
const statusHandler: PayloadHandler = async (req) => {
  if (!req.user?.id) {
    return jsonOk({ loggedIn: false, enabled: false, verified: false, mustReEnrol: false })
  }
  const user = await freshUser(req, req.user.id)
  const enabled = Boolean(user.twoFactor?.enabled)
  // "Verified" only has meaning with 2FA on: it checks the `${cookiePrefix}-2fa`
  // cookie against the CURRENT login (ownerVerified fails closed without it).
  const verified = enabled ? await ownerVerified({ req }) : false
  return jsonOk({
    loggedIn: true,
    enabled,
    verified,
    mustReEnrol: Boolean(user.twoFactor?.mustReEnrol),
  })
}

/** Collection endpoints are mounted at /api/users<path>. */
export const twoFactorEndpoints: Omit<Endpoint, 'root'>[] = [
  { path: '/2fa/enrol', method: 'post', handler: enrolHandler },
  { path: '/2fa/confirm', method: 'post', handler: confirmHandler },
  { path: '/2fa/verify', method: 'post', handler: verifyHandler },
  { path: '/2fa/status', method: 'get', handler: statusHandler },
]
