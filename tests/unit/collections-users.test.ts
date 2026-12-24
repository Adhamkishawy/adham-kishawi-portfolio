import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const cookieSet = vi.fn()
let cookiesThrow = false
vi.mock('next/headers', () => ({
  cookies: async () => {
    if (cookiesThrow) throw new Error('no request context')
    return { set: cookieSet }
  },
}))

const { Users } = await import('@/collections/Users')
const { signTwoFactorSession } = await import('@/auth/two-factor-session')

const hook = <T>(list: unknown) => (list as T[])[0]!
type AnyHook = (args: unknown) => Promise<unknown>

function fakeReq(lockUntil: string | null = null) {
  const events: string[] = []
  const findOne = vi.fn(async () => ({ lockUntil }))
  const req = {
    headers: new Headers(),
    payload: {
      config: { cookiePrefix: 'payload', secret: 's' },
      logger: { warn: vi.fn() },
      db: { findOne },
      create: async ({ data }: { data: { type: string } }) => events.push(data.type),
    },
  }
  return { req, events, findOne }
}

beforeEach(() => {
  cookiesThrow = false
  cookieSet.mockClear()
  vi.stubEnv('AUTH_EVENT_SALT', 'salt')
})
afterEach(() => vi.unstubAllEnvs())

describe('Users access', () => {
  const access = Users.access as Record<string, (args: unknown) => unknown>

  it('never allows create, delete or unlock', () => {
    for (const key of ['create', 'delete', 'unlock']) {
      expect(access[key]!({ req: { user: { id: 1 } } }), key).toBe(false)
    }
  })

  it('read/update need a verified 2FA session and stay self-scoped', async () => {
    expect(await access.read!({ req: { user: null } })).toBe(false)
    const value = await signTwoFactorSession({ payloadSecret: 's', userId: 1, sessionId: 'x' })
    const req = {
      user: { id: 1, _sid: 'x', twoFactor: { enabled: true } },
      headers: new Headers({ cookie: `payload-2fa=${value}` }),
      payload: { config: { secret: 's', cookiePrefix: 'payload' } },
    }
    expect(await access.update!({ req })).toEqual({ id: { equals: 1 } })
  })

  it('keeps the lock policy and hides twoFactor from the API', () => {
    expect(Users.auth).toMatchObject({ maxLoginAttempts: 5, lockTime: 900_000 })
    const group = Users.fields.find((f) => 'name' in f && f.name === 'twoFactor') as unknown as {
      access: { read: () => boolean; update: () => boolean }
    }
    expect(group.access.read()).toBe(false)
    expect(group.access.update()).toBe(false)
  })
})

describe('Users hooks', () => {
  const afterError = hook<AnyHook>(Users.hooks!.afterError)
  const afterLogin = hook<AnyHook>(Users.hooks!.afterLogin)
  const afterChange = hook<AnyHook>(Users.hooks!.afterChange)
  const afterForgot = hook<AnyHook>(Users.hooks!.afterForgotPassword)

  it('logs only authentication failures', async () => {
    const { req, events } = fakeReq()
    await afterError({ error: { name: 'ValidationError' }, req })
    await afterError({ error: null, req })
    await afterError({ error: { name: 'AuthenticationError' } })
    expect(events).toEqual([])
    await afterError({ error: { name: 'AuthenticationError' }, req })
    expect(events).toEqual(['login-failed-password'])
  })

  it('also logs "locked" when the failure reached the lock', async () => {
    const { req, events } = fakeReq(new Date(Date.now() + 60_000).toISOString())
    await afterError({ error: { name: 'LockedAuth' }, req })
    expect(events).toEqual(['login-failed-password', 'locked'])
  })

  it('swallows a failing lock lookup', async () => {
    const { req, events, findOne } = fakeReq()
    findOne.mockRejectedValue(new Error('db'))
    await expect(afterError({ error: { name: 'LockedAuth' }, req })).resolves.toBeUndefined()
    expect(events).toEqual(['login-failed-password'])
  })

  it('logs a successful login and sets the admin language cookie', async () => {
    const { req, events } = fakeReq()
    await afterLogin({ req, user: { preferredAdminLanguage: 'ar' } })
    expect(events).toEqual(['login-ok'])
    expect(cookieSet).toHaveBeenCalledWith('payload-lng', 'ar', { path: '/', sameSite: 'lax' })
  })

  it('ignores unknown languages and a missing request context', async () => {
    const { req } = fakeReq()
    await afterLogin({ req, user: { preferredAdminLanguage: 'fr' } })
    expect(cookieSet).not.toHaveBeenCalled()
    cookiesThrow = true
    await expect(afterLogin({ req, user: { preferredAdminLanguage: 'en' } })).resolves.not.toThrow()
  })

  it('rewrites the cookie only when an update changes the language', async () => {
    const { req } = fakeReq()
    const doc = { preferredAdminLanguage: 'ar' }
    await afterChange({ req, doc, operation: 'create' })
    await afterChange({ req, doc, operation: 'update', previousDoc: doc })
    expect(cookieSet).not.toHaveBeenCalled()
    await afterChange({ req, doc, operation: 'update', previousDoc: { preferredAdminLanguage: 'en' } })
    expect(cookieSet).toHaveBeenCalledOnce()
  })

  it('logs password reset requests when the request is available', async () => {
    const { req, events } = fakeReq()
    await afterForgot({ args: {} })
    await afterForgot({ args: { req } })
    expect(events).toEqual(['password-reset-requested'])
  })
})
