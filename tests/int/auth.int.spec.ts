import { beforeAll, describe, expect, it, vi } from 'vitest'

import { Secret, TOTP } from 'otpauth'
import { getPayload, type Payload, type PayloadRequest } from 'payload'

import config from '@payload-config'

// The REST catch-all route (used for real password failures below) pulls in the
// config chain, which imports next/cache through the SiteSettings hook — stubbed so
// the import stays inert in the node test environment (same as revalidate.int.spec).
const { revalidateTagMock } = vi.hoisted(() => ({ revalidateTagMock: vi.fn() }))
vi.mock('next/cache', () => ({
  revalidateTag: revalidateTagMock,
  unstable_cache: (fn: unknown) => fn,
  cacheTag: vi.fn(),
  cacheLife: vi.fn(),
}))

import {
  generateBackupCodes,
  hashBackupCodes,
  hashBackupCode,
  verifyAndConsumeBackupCode,
} from '../../src/auth/backup-codes'
import { decryptSecret } from '../../src/auth/totp'
import { twoFactorCookieName, verifyTwoFactorSession } from '../../src/auth/two-factor-session'
import { backupCodeEndpoints } from '../../src/endpoints/backup-code-login'
import { twoFactorEndpoints } from '../../src/endpoints/two-factor'
import type { AuthEvent, User } from '../../src/payload-types'
import { POST as restPost } from '../../src/app/(payload)/api/[...slug]/route'

// T050: the auth lock + custom 2FA (T055) against a fresh Miniflare D1
// (tests/int/setup.ts). Endpoint handlers run with a mocked req — a real Request
// carrying the session user — exactly like the REST layer would deliver it.
// The password-reset bullet of T050 is batch C (T058) and not covered here.

const OWNER_EMAIL = 'owner@example.test'
const OWNER_PASSWORD = 'not-a-real-password'
/** A stable stand-in for the session id Payload mints per login (`req.user._sid`). */
const SID = '9d1f0f2e-1111-4222-8333-444455556666'

const endpoint = (path: string) => {
  const found = twoFactorEndpoints.find((candidate) => candidate.path === path)
  if (!found) {
    throw new Error(`missing 2FA endpoint ${path}`)
  }
  return found.handler
}
const enrol = endpoint('/2fa/enrol')
const confirm = endpoint('/2fa/confirm')
const verify = endpoint('/2fa/verify')
const status = endpoint('/2fa/status')
const backup = (() => {
  const found = backupCodeEndpoints.find((candidate) => candidate.path === '/2fa/backup')
  if (!found) {
    throw new Error('missing 2FA endpoint /2fa/backup')
  }
  return found.handler
})()

/** The code an authenticator app shows for this secret at `timestamp` (ms). */
function totpCodeAt(secretBase32: string, timestamp: number): string {
  return new TOTP({ secret: Secret.fromBase32(secretBase32) }).generate({ timestamp })
}

/** The code an authenticator app shows right now. */
function totpCode(secretBase32: string): string {
  return totpCodeAt(secretBase32, Date.now())
}

/**
 * A code that is certainly after `lastUsedStep` (anti-replay, FR-016a) while still
 * inside the ±1 verification window of the current time.
 */
function nextStepCode(secretBase32: string, lastUsedStep: number | null | undefined): string {
  const step = Math.max(Math.floor(Date.now() / 30_000), (lastUsedStep ?? 0) + 1)
  return totpCodeAt(secretBase32, step * 30_000)
}

/**
 * A PayloadRequest built from a real Request so headers/body/json() behave like the
 * REST layer, extended with the properties handlers expect on it.
 */
function makeReq(
  payload: Payload,
  opts: { body?: unknown; cookie?: string; user?: Record<string, unknown> } = {},
): PayloadRequest {
  const headers = new Headers({ 'content-type': 'application/json' })
  if (opts.cookie) {
    headers.set('cookie', opts.cookie)
  }
  const req = new Request('http://localhost/api/users/2fa/test', {
    method: 'POST',
    headers,
    body: JSON.stringify(opts.body ?? {}),
  }) as PayloadRequest
  Object.assign(req, {
    payload,
    user: opts.user,
    context: {},
    transactionID: null,
    t: (key: string) => key,
    i18n: { t: (key: string) => key },
  })
  return req
}

/** The logged-in owner (password step done): mirrors what the auth strategy puts on req.user. */
const sessionUser = (id: number, twoFactor?: { enabled?: boolean }) => ({
  id,
  email: OWNER_EMAIL,
  collection: 'users',
  _sid: SID,
  ...(twoFactor ? { twoFactor } : {}),
})

// Shared across the two describes below (the second runs after the first finishes).
let payload: Payload
let owner: User
/** The `${cookiePrefix}-2fa` value a successful verify/confirm sets. */
let verifiedCookieValue: string
/** Plain backup codes issued by the enrolment test, reused by the T056 tests. */
let plainBackupCodes: string[] = []

describe('auth lockout and 2FA (US3: T050 / T055 / T057)', () => {

  beforeAll(async () => {
    payload = await getPayload({ config })
    owner = await payload.create({
      collection: 'users',
      data: { email: OWNER_EMAIL, password: OWNER_PASSWORD, preferredAdminLanguage: 'en' },
      overrideAccess: true,
    })
  })

  const freshUser = () =>
    payload.findByID({ collection: 'users', id: owner.id, overrideAccess: true, depth: 0 })

  /**
   * Raw lock state: loginAttempts/lockUntil are auth-internal columns that the
   * normal read pipeline sanitizes away, so tests (and the endpoints) ask the DB.
   */
  const rawLock = () =>
    payload.db.findOne({
      collection: 'users',
      where: { id: { equals: owner.id } },
      select: { loginAttempts: true, lockUntil: true },
    }) as Promise<{ loginAttempts?: number | null; lockUntil?: string | null } | null>

  it('rejects creating a second user through the API (OwnerAccount invariant)', async () => {
    // The Local API bypasses access control by default — overrideAccess: false makes
    // this call behave exactly like the public REST API would.
    await expect(
      payload.create({
        collection: 'users',
        data: {
          email: 'second@example.test',
          password: 'another-not-real-password',
          preferredAdminLanguage: 'en',
        },
        overrideAccess: false,
      }),
    ).rejects.toThrow()
    expect((await payload.count({ collection: 'users', overrideAccess: true })).totalDocs).toBe(1)
  })

  it('enrols and confirms 2FA: encrypted secret, hashed backup codes, verified cookie', async () => {
    const enrolment = await enrol(makeReq(payload, { user: sessionUser(owner.id) }))
    expect(enrolment.status).toBe(200)
    const { secret, otpauthUrl } = (await enrolment.json()) as {
      secret: string
      otpauthUrl: string
    }
    expect(secret).toMatch(/^[A-Z2-7]{32}$/)
    expect(otpauthUrl).toContain('otpauth://totp/')

    // At rest: encrypted blob, not the base32 secret; pending, not enabled.
    const pending = await freshUser()
    expect(pending.twoFactor?.secret).toBeTruthy()
    expect(pending.twoFactor?.secret).not.toBe(secret)
    await expect(decryptSecret(pending.twoFactor!.secret!)).resolves.toBe(secret)
    expect(pending.twoFactor?.enabled).toBe(false)

    // And invisible to a normal authenticated read (FR-020, field access read: false):
    // a login without overrideAccess returns the user through the field pipeline.
    const login = await payload.login({
      collection: 'users',
      data: { email: OWNER_EMAIL, password: OWNER_PASSWORD },
      overrideAccess: false,
    })
    expect(login.user?.twoFactor).toBeUndefined()

    // Confirm with the code the app would show right now.
    const confirmation = await confirm(
      makeReq(payload, { user: sessionUser(owner.id), body: { code: totpCode(secret) } }),
    )
    expect(confirmation.status).toBe(200)
    const { backupCodes } = (await confirmation.json()) as { backupCodes: string[] }
    expect(backupCodes).toHaveLength(10)
    plainBackupCodes = backupCodes

    const enabled = await freshUser()
    expect(enabled.twoFactor?.enabled).toBe(true)
    expect(enabled.twoFactor?.lastUsedStep).toBeGreaterThan(0)
    // Only hashes are stored — never a plain code (FR-020).
    const hashes = (enabled.twoFactor?.backupCodes ?? []).map((record) => record.hash)
    expect(hashes).toHaveLength(10)
    for (const code of backupCodes) {
      expect(hashes).not.toContain(code)
      expect(hashes).toContain(await hashBackupCode(code))
    }
    for (const record of enabled.twoFactor?.backupCodes ?? []) {
      expect(record.hash).toMatch(/^[0-9a-f]{64}$/)
      expect(record.usedAt).toBeFalsy()
    }

    // The session is marked verified: a `${cookiePrefix}-2fa` Set-Cookie is set.
    const setCookie = confirmation.headers.get('set-cookie') ?? ''
    expect(setCookie).toContain(`${payload.config.cookiePrefix}-2fa=`)
    expect(setCookie).toContain('HttpOnly')
    expect(setCookie).toContain('SameSite=Lax')
    verifiedCookieValue = setCookie.split(';')[0]!.split('=').slice(1).join('=')
  })

  it('verifies the login second step and rejects a replayed code (FR-016a)', async () => {
    const user = await freshUser()
    const secret = await decryptSecret(user.twoFactor!.secret!)
    // Confirm already consumed a step; ask for the next one so anti-replay doesn't
    // reject a legitimately fresh code.
    const code = nextStepCode(secret, user.twoFactor?.lastUsedStep)

    const accepted = await verify(makeReq(payload, { user: sessionUser(owner.id), body: { code } }))
    expect(accepted.status).toBe(200)
    const setCookie = accepted.headers.get('set-cookie') ?? ''
    verifiedCookieValue = setCookie.split(';')[0]!.split('=').slice(1).join('=')

    // The cookie is bound to THIS login: right user + sid verifies, anything else fails.
    await expect(
      verifyTwoFactorSession({
        payloadSecret: process.env.PAYLOAD_SECRET ?? '',
        userId: owner.id,
        sessionId: SID,
        value: verifiedCookieValue,
      }),
    ).resolves.toBe(true)
    await expect(
      verifyTwoFactorSession({
        payloadSecret: process.env.PAYLOAD_SECRET ?? '',
        userId: owner.id,
        sessionId: 'another-session-id',
        value: verifiedCookieValue,
      }),
    ).resolves.toBe(false)

    // The SAME code, replayed inside its validity window, is rejected (lastUsedStep).
    const replay = await verify(makeReq(payload, { user: sessionUser(owner.id), body: { code } }))
    expect(replay.status).toBe(401)

    // The accepted step is persisted.
    expect((await freshUser()).twoFactor?.lastUsedStep).toBeGreaterThan(0)
  })

  it('counts wrong codes toward the shared lock: 5 failures lock passwords too (FR-017)', async () => {
    // The replayed code above already counted as failure #1.
    for (let i = 0; i < 4; i++) {
      const wrong = await verify(
        makeReq(payload, { user: sessionUser(owner.id), body: { code: '000000' } }),
      )
      expect(wrong.status).toBe(401)
      await expect(wrong.json()).resolves.toMatchObject({
        message: { en: expect.any(String), ar: expect.any(String) },
      })
    }

    // The 5th failure locked: the next attempt gets the bilingual 423.
    const locked = await verify(
      makeReq(payload, { user: sessionUser(owner.id), body: { code: '000000' } }),
    )
    expect(locked.status).toBe(423)
    await expect(locked.json()).resolves.toMatchObject({
      message: { en: expect.stringContaining('locked'), ar: expect.any(String) },
    })

    // The lock is shared with the password path: even the correct password is refused.
    await expect(
      payload.login({ collection: 'users', data: { email: OWNER_EMAIL, password: OWNER_PASSWORD } }),
    ).rejects.toThrow()

    const lockedState = await rawLock()
    expect(lockedState).toBeDefined()
    if (!lockedState?.lockUntil) {
      throw new Error('expected the account to be locked after 5 wrong codes')
    }
    expect(lockedState.loginAttempts).toBeGreaterThanOrEqual(5)
    expect(new Date(lockedState.lockUntil).getTime()).toBeGreaterThan(Date.now())
    // 15 minutes, not forever (FR-017): allow a small margin for test runtime.
    expect(new Date(lockedState.lockUntil).getTime()).toBeLessThan(Date.now() + 15.5 * 60 * 1000)

    // After the lock expires, a valid code logs in again and clears the counter.
    await payload.db.updateOne({
      id: owner.id,
      collection: 'users',
      data: { lockUntil: new Date(Date.now() - 1000).toISOString() },
    })
    const secret = await decryptSecret((await freshUser()).twoFactor!.secret!)
    // Earlier tests already used the current and the next step, so the next unused step can
    // sit outside the ±1 window of the real clock. Move the clock to that step instead of
    // waiting for it (only Date is faked; the lock above is already in the past).
    const lastUsedStep = (await freshUser()).twoFactor?.lastUsedStep ?? 0
    vi.useFakeTimers({ toFake: ['Date'] })
    let ok: Response
    try {
      vi.setSystemTime(Math.max(Date.now(), (lastUsedStep + 1) * 30_000 + 1_000))
      ok = await verify(
        makeReq(payload, { user: sessionUser(owner.id), body: { code: totpCode(secret) } }),
      )
    } finally {
      vi.useRealTimers()
    }
    expect(ok.status).toBe(200)
    expect((await rawLock())?.loginAttempts).toBe(0)
  })

  it('locks after 5 wrong passwords and logs in again after expiry (FR-017, T057)', async () => {
    await payload.db.updateOne({
      id: owner.id,
      collection: 'users',
      data: { loginAttempts: 0, lockUntil: null },
    })

    // Real REST logins (the dashboard's path): the REST error handler is what runs
    // the collection afterError hook, so this is the exact production failure flow.
    // Next route handlers receive their params as the second argument.
    for (let i = 0; i < 5; i++) {
      const response = await restPost(
        new Request('http://localhost/api/users/login', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email: OWNER_EMAIL, password: 'definitely-wrong' }),
        }),
        { params: Promise.resolve({ slug: ['users', 'login'] }) },
      )
      expect(response.status).toBe(401)
    }

    const lockedState = await rawLock()
    expect(lockedState).toBeDefined()
    if (!lockedState?.lockUntil) {
      throw new Error('expected the account to be locked after 5 wrong passwords')
    }
    expect(lockedState.loginAttempts).toBe(5)
    expect(new Date(lockedState.lockUntil).getTime()).toBeGreaterThan(Date.now())

    // Expire the lock, then the correct password works and resets the counter.
    await payload.db.updateOne({
      id: owner.id,
      collection: 'users',
      data: { lockUntil: new Date(Date.now() - 1000).toISOString() },
    })
    const login = await payload.login({
      collection: 'users',
      data: { email: OWNER_EMAIL, password: OWNER_PASSWORD },
    })
    expect(login.user?.email).toBe(OWNER_EMAIL)
    expect((await rawLock())?.loginAttempts).toBe(0)
  })

  it('consumes a backup code exactly once (T053/T050)', async () => {
    const codes = await generateBackupCodes()
    const records = await hashBackupCodes(codes)

    const first = await verifyAndConsumeBackupCode(records, codes[0]!)
    expect(first.ok).toBe(true)
    const used = first.codes.find((record) => record.usedAt)
    expect(used).toBeTruthy()
    // Case/spacing tolerant on input, but the spent code never works twice.
    const second = await verifyAndConsumeBackupCode(first.codes, ` ${codes[0]!.toLowerCase()} `)
    expect(second.ok).toBe(false)
    // Other codes are untouched.
    const third = await verifyAndConsumeBackupCode(first.codes, codes[9]!)
    expect(third.ok).toBe(true)
  })

  it('gates dashboard data behind a verified session (FR-016a)', async () => {
    // Logged in (password step) but not verified: users, settings and events all
    // refuse. overrideAccess: false makes the Local API enforce access like REST.
    const plainReq = makeReq(payload, { user: sessionUser(owner.id) })
    await expect(
      payload.findByID({ collection: 'users', id: owner.id, req: plainReq, overrideAccess: false }),
    ).rejects.toThrow()
    await expect(
      payload.findGlobal({ slug: 'site-settings', req: plainReq, overrideAccess: false }),
    ).rejects.toThrow()
    await expect(
      payload.find({ collection: 'auth-events', req: plainReq, overrideAccess: false }),
    ).rejects.toThrow()

    // With the 2FA cookie for this login, all three open up (self-scoped).
    const verifiedReq = makeReq(payload, {
      user: sessionUser(owner.id, { enabled: true }),
      cookie: `${twoFactorCookieName(payload.config.cookiePrefix)}=${verifiedCookieValue}`,
    })
    await expect(
      payload.findByID({ collection: 'users', id: owner.id, req: verifiedReq, overrideAccess: false }),
    ).resolves.toBeTruthy()
    await expect(
      payload.findGlobal({ slug: 'site-settings', req: verifiedReq, overrideAccess: false }),
    ).resolves.toBeTruthy()
    await expect(
      payload.find({ collection: 'auth-events', req: verifiedReq, limit: 1, overrideAccess: false }),
    ).resolves.toBeTruthy()
    // A verified read still never leaks the twoFactor group (FR-020).
    const own = await payload.findByID({
      collection: 'users',
      id: owner.id,
      req: verifiedReq,
      overrideAccess: false,
    })
    expect(own.twoFactor).toBeUndefined()
    // The public site path (overrideAccess) keeps working (src/lib/settings.ts).
    await expect(
      payload.findGlobal({ slug: 'site-settings', overrideAccess: true }),
    ).resolves.toBeTruthy()
  })

  it('writes an AuthEvent for every failure, lock and login (T057)', async () => {
    // Count per type (robust) + one fetch for the ipHash shape check.
    const countType = async (type: AuthEvent['type']) =>
      (
        await payload.count({
          collection: 'auth-events',
          where: { type: { equals: type } },
          overrideAccess: true,
        })
      ).totalDocs

    expect(await countType('login-failed-password')).toBe(5)
    expect(await countType('login-failed-code')).toBe(5)
    expect(await countType('locked')).toBeGreaterThanOrEqual(2)
    // Two successful password logins happened: the strip-check login in the enrol
    // test and the post-expiry login in the lock test.
    expect(await countType('login-ok')).toBe(2)

    // The IP is only ever stored as a salted hash (data-model.md §2a).
    const { docs } = await payload.find({
      collection: 'auth-events',
      overrideAccess: true,
      pagination: false,
    })
    expect(docs.length).toBeGreaterThan(0)
    for (const event of docs) {
      expect(event.ipHash).toMatch(/^[0-9a-f]{64}$/)
    }
  })

  it('refuses AuthEvent edits and deletes through the API (append-only)', async () => {
    const { docs } = await payload.find({ collection: 'auth-events', overrideAccess: true, limit: 1 })
    // Guard against a vacuous pass: there must be an event to try editing.
    expect(docs).toHaveLength(1)
    const target = docs[0]!

    await expect(
      payload.update({
        collection: 'auth-events',
        id: target.id,
        data: { type: 'login-ok' },
        overrideAccess: false,
      }),
    ).rejects.toThrow()
    await expect(
      payload.update({
        collection: 'auth-events',
        id: target.id,
        data: { type: 'login-ok' },
        overrideAccess: false,
        req: makeReq(payload, {
          user: sessionUser(owner.id, { enabled: true }),
          cookie: `${twoFactorCookieName(payload.config.cookiePrefix)}=${verifiedCookieValue}`,
        }),
      }),
    ).rejects.toThrow()
    await expect(
      payload.delete({ collection: 'auth-events', id: target.id, overrideAccess: false }),
    ).rejects.toThrow()
  })
})

describe('2FA status, backup-code login and password reset (US3 batch C: T050/T056/T058)', () => {
  const fresh = () =>
    payload.findByID({ collection: 'users', id: owner.id, overrideAccess: true, depth: 0 })
  const cookie2fa = () =>
    `${twoFactorCookieName(payload.config.cookiePrefix)}=${verifiedCookieValue}`
  const countType = async (type: AuthEvent['type']) =>
    (
      await payload.count({
        collection: 'auth-events',
        where: { type: { equals: type } },
        overrideAccess: true,
      })
    ).totalDocs
  const rawLock = () =>
    payload.db.findOne({
      collection: 'users',
      where: { id: { equals: owner.id } },
      select: { loginAttempts: true, lockUntil: true },
    }) as Promise<{ loginAttempts?: number | null; lockUntil?: string | null } | null>

  it('status reports the three UI states and never a secret (batch C)', async () => {
    // Anonymous: nothing about the account is revealed.
    const anon = await status(makeReq(payload, {}))
    expect(anon.status).toBe(200)
    await expect(anon.json()).resolves.toEqual({
      loggedIn: false,
      enabled: false,
      verified: false,
      mustReEnrol: false,
    })

    // Logged in (password ok) but not verified: the second step is pending.
    const unverified = await status(
      makeReq(payload, { user: sessionUser(owner.id, { enabled: true }) }),
    )
    await expect(unverified.json()).resolves.toMatchObject({
      loggedIn: true,
      enabled: true,
      verified: false,
      mustReEnrol: false,
    })

    // With the verified cookie: fully through both factors.
    const verified = await status(
      makeReq(payload, {
        user: sessionUser(owner.id, { enabled: true }),
        cookie: cookie2fa(),
      }),
    )
    const verifiedBody = (await verified.json()) as Record<string, unknown>
    expect(verifiedBody).toMatchObject({
      loggedIn: true,
      enabled: true,
      verified: true,
      mustReEnrol: false,
    })

    // Exactly the four booleans — no secret, no codes, no lock columns.
    expect(Object.keys(verifiedBody).sort()).toEqual(['enabled', 'loggedIn', 'mustReEnrol', 'verified'])
  })

  it('backup-code login shares the lock, works once, and flags re-enrolment (T056)', async () => {
    expect(plainBackupCodes).toHaveLength(10)
    await payload.db.updateOne({
      id: owner.id,
      collection: 'users',
      data: { loginAttempts: 0, lockUntil: null },
    })

    // A wrong code is a wrong code: 401, logged, counted toward the shared lock.
    const wrong = await backup(
      makeReq(payload, { user: sessionUser(owner.id), body: { code: 'NO-SUCH-CODE' } }),
    )
    expect(wrong.status).toBe(401)
    expect((await rawLock())?.loginAttempts).toBeGreaterThanOrEqual(1)

    // A real code consumes itself, verifies the session and flags re-enrolment.
    const good = await backup(
      makeReq(payload, { user: sessionUser(owner.id), body: { code: plainBackupCodes[1]! } }),
    )
    expect(good.status).toBe(200)
    const setCookie = good.headers.get('set-cookie') ?? ''
    expect(setCookie).toContain(`${payload.config.cookiePrefix}-2fa=`)
    await expect(good.json()).resolves.toMatchObject({ verified: true, mustReEnrol: true })

    const after = await fresh()
    expect(after.twoFactor?.enabled).toBe(true)
    expect(after.twoFactor?.mustReEnrol).toBe(true)
    expect((after.twoFactor?.backupCodes ?? []).filter((record) => record.usedAt)).toHaveLength(1)
    // The successful sign-in reset the shared counter.
    expect((await rawLock())?.loginAttempts).toBe(0)

    // Status now shows a verified session that should re-enrol.
    const state = await status(
      makeReq(payload, {
        user: sessionUser(owner.id, { enabled: true }),
        cookie: cookie2fa(),
      }),
    )
    await expect(state.json()).resolves.toMatchObject({ verified: true, mustReEnrol: true })

    // The spent code never works twice.
    const replay = await backup(
      makeReq(payload, { user: sessionUser(owner.id), body: { code: plainBackupCodes[1]! } }),
    )
    expect(replay.status).toBe(401)

    // Both failures and the use itself are in the log (T057): 5 wrong TOTP codes in
    // the earlier suite + the two here; backup-code-used exactly once.
    expect(await countType('login-failed-code')).toBe(7)
    expect(await countType('backup-code-used')).toBe(1)
  })

  it('password reset: single-use token, expiry, and 2FA stays on (T050/T058)', async () => {
    const token = await payload.forgotPassword({
      collection: 'users',
      data: { email: OWNER_EMAIL },
      disableEmail: true,
    })
    expect(typeof token).toBe('string')
    expect(token).toBeTruthy()

    // Reset works, and leaves twoFactor exactly as it was.
    const newPassword = 'a-new-not-real-password'
    await expect(
      payload.resetPassword({
        collection: 'users',
        data: { token, password: newPassword },
        overrideAccess: true,
      }),
    ).resolves.toBeTruthy()
    expect((await fresh()).twoFactor?.enabled).toBe(true)

    // The old password is gone; the new one signs in.
    await expect(
      payload.login({ collection: 'users', data: { email: OWNER_EMAIL, password: OWNER_PASSWORD } }),
    ).rejects.toThrow()
    const relogin = await payload.login({
      collection: 'users',
      data: { email: OWNER_EMAIL, password: newPassword },
    })
    expect(relogin.user?.email).toBe(OWNER_EMAIL)

    // Single use: the spent token is rejected.
    await expect(
      payload.resetPassword({
        collection: 'users',
        data: { token, password: 'yet-another-not-real-password-1' },
        overrideAccess: true,
      }),
    ).rejects.toThrow()

    // An expired token (expiration pushed into the past) is rejected too.
    const freshToken = await payload.forgotPassword({
      collection: 'users',
      data: { email: OWNER_EMAIL },
      disableEmail: true,
    })
    expect(typeof freshToken).toBe('string')
    await payload.update({
      collection: 'users',
      id: owner.id,
      overrideAccess: true,
      data: { resetPasswordExpiration: new Date(Date.now() - 60_000).toISOString() },
    })
    await expect(
      payload.resetPassword({
        collection: 'users',
        data: { token: freshToken as string, password: 'yet-another-not-real-password-2' },
        overrideAccess: true,
      }),
    ).rejects.toThrow()
    // Still untouched.
    expect((await fresh()).twoFactor?.enabled).toBe(true)

    // The reset requests were logged (T057): one per forgotPassword call.
    expect(await countType('password-reset-requested')).toBe(2)
  })

  it('a fresh enrolment clears the re-enrolment flag (verified session required)', async () => {
    // The backup login verified this session (the cookie is bound to owner+SID), so a
    // re-enrolment is allowed and retires the flag with the new pending secret.
    const response = await enrol(
      makeReq(payload, {
        user: sessionUser(owner.id, { enabled: true }),
        cookie: cookie2fa(),
      }),
    )
    expect(response.status).toBe(200)
    const pending = await fresh()
    expect(pending.twoFactor?.enabled).toBe(false)
    expect(pending.twoFactor?.mustReEnrol).toBe(false)

    // Without the verified cookie the same call is refused while 2FA is on.
    // (Re-arm enabled first so the guard is exercised, like a real account.)
    await payload.update({
      collection: 'users',
      id: owner.id,
      overrideAccess: true,
      data: { twoFactor: { ...pending.twoFactor, enabled: true } },
    })
    const refused = await enrol(makeReq(payload, { user: sessionUser(owner.id) }))
    expect(refused.status).toBe(403)
  })
})
