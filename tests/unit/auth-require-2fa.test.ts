import { afterEach, describe, expect, it, vi } from 'vitest'

import { ownerVerified } from '@/auth/require-2fa'
import {
  buildTwoFactorCookie,
  readCookie,
  signTwoFactorSession,
  twoFactorCookieName,
  verifyTwoFactorSession,
} from '@/auth/two-factor-session'

const SECRET = 'payload-secret'
const base = { payloadSecret: SECRET, userId: 1, sessionId: 'sid-1' }

afterEach(() => vi.unstubAllEnvs())

describe('2FA session cookie', () => {
  it('verifies only for the same user, session and secret', async () => {
    const value = await signTwoFactorSession(base)
    expect(value).toMatch(/^[0-9a-f]{64}$/)
    expect(await verifyTwoFactorSession({ ...base, value })).toBe(true)
    expect(await verifyTwoFactorSession({ ...base, userId: 2, value })).toBe(false)
    expect(await verifyTwoFactorSession({ ...base, sessionId: 'sid-2', value })).toBe(false)
    expect(await verifyTwoFactorSession({ ...base, payloadSecret: 'other', value })).toBe(false)
  })

  it('rejects malformed, truncated and tampered values', async () => {
    const value = await signTwoFactorSession(base)
    const flipped = (value[0] === '0' ? '1' : '0') + value.slice(1)
    for (const bad of ['', 'zz', 'abc', value.slice(2), flipped]) {
      expect(await verifyTwoFactorSession({ ...base, value: bad }), bad).toBe(false)
    }
  })

  it('is HttpOnly + SameSite=Lax, and Secure only in production', async () => {
    const args = { cookiePrefix: 'payload', ...base }
    const dev = await buildTwoFactorCookie(args)
    expect(dev).toContain('payload-2fa=')
    expect(dev).toContain('HttpOnly')
    expect(dev).toContain('SameSite=Lax')
    expect(dev).not.toContain('Secure')
    expect(dev).not.toContain('Max-Age')
    vi.stubEnv('NODE_ENV', 'production')
    expect(await buildTwoFactorCookie(args)).toContain('; Secure')
  })

  it('reads one cookie by exact name', () => {
    const headers = new Headers({ cookie: 'junk; xa=1; a = 2 ; b=3' })
    expect(readCookie(headers, 'a')).toBe('2')
    expect(readCookie(headers, 'missing')).toBeNull()
    expect(readCookie(new Headers(), 'a')).toBeNull()
  })
})

describe('ownerVerified (fails closed)', () => {
  const user = { id: 1, _sid: 'sid-1', twoFactor: { enabled: true } }

  async function reqFor(u: unknown, secret = SECRET, cookie?: string) {
    const value = cookie ?? `${twoFactorCookieName('payload')}=${await signTwoFactorSession(base)}`
    return {
      user: u,
      headers: new Headers({ cookie: value }),
      payload: { config: { secret, cookiePrefix: 'payload' } },
    } as never
  }

  it('accepts a verified session', async () => {
    expect(await ownerVerified({ req: await reqFor(user) })).toBe(true)
  })

  it.each([
    ['no user', null],
    ['2FA off', { ...user, twoFactor: { enabled: false } }],
    ['no session id', { ...user, _sid: undefined }],
    ['a newer login', { ...user, _sid: 'sid-2' }],
  ])('rejects %s', async (_name, u) => {
    expect(await ownerVerified({ req: await reqFor(u) })).toBe(false)
  })

  it('rejects without a secret or a cookie', async () => {
    expect(await ownerVerified({ req: await reqFor(user, '') })).toBe(false)
    expect(await ownerVerified({ req: await reqFor(user, SECRET, 'x=1') })).toBe(false)
  })
})
