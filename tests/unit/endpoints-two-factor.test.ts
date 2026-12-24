import { Secret, TOTP } from 'otpauth'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { hashBackupCodes } from '@/auth/backup-codes'
import { decryptSecret, encryptSecret } from '@/auth/totp'
import { signTwoFactorSession } from '@/auth/two-factor-session'
import { backupCodeEndpoints } from '@/endpoints/backup-code-login'
import { readBody, twoFactorEndpoints } from '@/endpoints/two-factor'

const NOW = Date.parse('2026-12-12T12:00:00.000Z')
const STEP = NOW / 30_000
const SECRET_32 = new Secret({ size: 20 }).base32
const codeAt = (ms: number) =>
  new TOTP({ secret: Secret.fromBase32(SECRET_32) }).generate({ timestamp: ms })
const wrongCode = () => (codeAt(NOW) === '000000' ? '111111' : '000000')

type Row = { loginAttempts: number; lockUntil: string | null }
type TwoFactor = Record<string, unknown> | undefined

/** One fake owner account: document (twoFactor) + raw lock columns. */
function setup(twoFactor: TwoFactor, options: { sid?: string | null; cookie?: string } = {}) {
  const sid = options.sid === undefined ? 'sid-1' : options.sid
  const doc = { id: 1, email: 'o@example.com', twoFactor }
  const lock: Row = { loginAttempts: 0, lockUntil: null }
  const events: string[] = []
  const update = vi.fn(async ({ data }: { data: { twoFactor: TwoFactor } }) => {
    doc.twoFactor = data.twoFactor
    return doc
  })
  const req = (body?: unknown, user: unknown = { id: 1, _sid: sid, twoFactor: doc.twoFactor }) =>
    ({
      user,
      headers: new Headers(options.cookie ? { cookie: options.cookie } : {}),
      json: async () => body,
      payload: {
        config: { secret: 'payload-secret', cookiePrefix: 'payload' },
        collections: { users: { config: { auth: { maxLoginAttempts: 5, lockTime: 900_000 } } } },
        logger: { warn: vi.fn() },
        findByID: async () => structuredClone(doc),
        update,
        create: async ({ data }: { data: { type: string } }) => events.push(data.type),
        db: {
          findOne: async () => ({ ...lock }),
          updateOne: async ({ data }: { data: Record<string, unknown> }) => {
            const attempts = data.loginAttempts as number | { $inc: number }
            lock.loginAttempts =
              typeof attempts === 'number' ? attempts : lock.loginAttempts + attempts.$inc
            if ('lockUntil' in data) lock.lockUntil = data.lockUntil as string | null
            return { ...lock }
          },
        },
      },
    }) as never
  return { req, doc, lock, events, update }
}

const handler = (path: string) =>
  [...twoFactorEndpoints, ...backupCodeEndpoints].find((e) => e.path === path)!.handler

async function call(path: string, req: never) {
  const response = (await handler(path)(req)) as Response
  return {
    status: response.status,
    body: (await response.json()) as Record<string, never>,
    cookie: response.headers.get('set-cookie'),
  }
}

const enabled = async (lastUsedStep: number | null = null) => ({
  enabled: true,
  secret: await encryptSecret(SECRET_32),
  lastUsedStep,
  backupCodes: await hashBackupCodes(['ABCDEFGH23', 'ZZZZZZZZ99']),
})

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  vi.stubEnv('TOTP_ENCRYPTION_KEY', 'unit-key')
  vi.stubEnv('AUTH_EVENT_SALT', 'salt')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('guards', () => {
  it.each(['/2fa/enrol', '/2fa/confirm', '/2fa/verify', '/2fa/backup'])(
    '%s answers 401 without a user',
    async (path) => {
      expect((await call(path, setup(undefined).req({}, null))).status).toBe(401)
    },
  )

  it.each(['/2fa/confirm', '/2fa/verify', '/2fa/backup'])(
    '%s answers 400 without a string code',
    async (path) => {
      for (const body of [{}, { code: 123 }, { code: '  ' }, null]) {
        expect((await call(path, setup(undefined).req(body))).status).toBe(400)
      }
    },
  )

  it('readBody tolerates no json() and invalid JSON', async () => {
    expect(await readBody({} as never)).toEqual({})
    expect(
      await readBody({
        json: async () => {
          throw new SyntaxError('bad')
        },
      } as never),
    ).toEqual({})
  })
})

describe('enrol + confirm', () => {
  it('stores the secret encrypted and pending', async () => {
    const account = setup(undefined)
    const result = await call('/2fa/enrol', account.req())
    expect(result.status).toBe(200)
    const stored = account.doc.twoFactor as { enabled: boolean; secret: string }
    expect(stored.enabled).toBe(false)
    expect(stored.secret).not.toContain(result.body.secret)
    expect(await decryptSecret(stored.secret)).toBe(result.body.secret)
  })

  it('refuses to re-enrol an enabled account without a verified session', async () => {
    const account = setup(await enabled())
    expect((await call('/2fa/enrol', account.req())).status).toBe(403)
    expect(account.update).not.toHaveBeenCalled()
  })

  it('allows re-enrolment with a verified session', async () => {
    const value = await signTwoFactorSession({
      payloadSecret: 'payload-secret',
      userId: 1,
      sessionId: 'sid-1',
    })
    const account = setup(await enabled(), { cookie: `payload-2fa=${value}` })
    expect((await call('/2fa/enrol', account.req())).status).toBe(200)
  })

  it('confirm needs a pending secret and a disabled account', async () => {
    expect((await call('/2fa/confirm', setup(undefined).req({ code: '123456' }))).status).toBe(400)
    const on = setup(await enabled())
    expect((await call('/2fa/confirm', on.req({ code: '123456' }))).status).toBe(403)
  })

  it('a wrong confirm code is logged but does not touch the lock counter', async () => {
    const account = setup({ enabled: false, secret: await encryptSecret(SECRET_32) })
    expect((await call('/2fa/confirm', account.req({ code: wrongCode() }))).status).toBe(401)
    expect(account.events).toEqual(['login-failed-code'])
    expect(account.lock.loginAttempts).toBe(0)
  })

  it('a right code enables 2FA, returns 10 codes once and stores only hashes', async () => {
    const account = setup({ enabled: false, secret: await encryptSecret(SECRET_32) })
    const result = await call('/2fa/confirm', account.req({ code: codeAt(NOW) }))
    expect(result.status).toBe(200)
    expect(result.cookie).toContain('payload-2fa=')
    const codes = result.body.backupCodes as unknown as string[]
    expect(codes).toHaveLength(10)
    const stored = account.doc.twoFactor as { enabled: boolean; lastUsedStep: number }
    expect(stored).toMatchObject({ enabled: true, lastUsedStep: STEP })
    expect(JSON.stringify(stored)).not.toContain(codes[0])
  })

  it('confirm without a session id answers 403 and sets no cookie', async () => {
    const account = setup(
      { enabled: false, secret: await encryptSecret(SECRET_32) },
      { sid: null },
    )
    const result = await call('/2fa/confirm', account.req({ code: codeAt(NOW) }))
    expect(result).toMatchObject({ status: 403, cookie: null })
  })
})

describe('verify', () => {
  it('requires 2FA to be set up', async () => {
    expect((await call('/2fa/verify', setup(undefined).req({ code: '1' }))).status).toBe(400)
  })

  it('accepts a code once and rejects its replay', async () => {
    const account = setup(await enabled())
    account.lock.loginAttempts = 3
    const first = await call('/2fa/verify', account.req({ code: codeAt(NOW) }))
    expect(first).toMatchObject({ status: 200, body: { verified: true } })
    expect(account.lock).toEqual({ loginAttempts: 0, lockUntil: null })
    expect((account.doc.twoFactor as { lastUsedStep: number }).lastUsedStep).toBe(STEP)

    const replay = await call('/2fa/verify', account.req({ code: codeAt(NOW) }))
    expect(replay.status).toBe(401)
    // The older step inside the window is dead too.
    const older = await call('/2fa/verify', account.req({ code: codeAt(NOW - 30_000) }))
    expect(older.status).toBe(401)
  })

  it('locks on the 5th wrong code and then refuses even the right one', async () => {
    const account = setup(await enabled())
    for (let i = 0; i < 5; i++) {
      expect((await call('/2fa/verify', account.req({ code: wrongCode() }))).status).toBe(401)
    }
    expect(account.events.filter((type) => type === 'locked')).toHaveLength(1)
    expect((await call('/2fa/verify', account.req({ code: codeAt(NOW) }))).status).toBe(423)
  })

  it('answers 403 without a session binding', async () => {
    const account = setup(await enabled(), { sid: null })
    expect((await call('/2fa/verify', account.req({ code: codeAt(NOW) }))).status).toBe(403)
  })
})

describe('backup code login', () => {
  it('requires enabled 2FA with codes', async () => {
    const account = setup({ enabled: true, backupCodes: [] })
    expect((await call('/2fa/backup', account.req({ code: 'x' }))).status).toBe(400)
  })

  it('consumes a code once, flags re-enrolment and resets the counter', async () => {
    const account = setup(await enabled())
    account.lock.loginAttempts = 2
    const result = await call('/2fa/backup', account.req({ code: ' abcdefgh23 ' }))
    expect(result).toMatchObject({ status: 200, body: { verified: true, mustReEnrol: true } })
    expect(result.cookie).toContain('payload-2fa=')
    expect(account.events).toEqual(['backup-code-used'])
    expect(account.lock.loginAttempts).toBe(0)
    expect(account.doc.twoFactor).toMatchObject({ mustReEnrol: true, enabled: true })

    const again = await call('/2fa/backup', account.req({ code: 'ABCDEFGH23' }))
    expect(again.status).toBe(401)
    expect(account.lock.loginAttempts).toBe(1)
  })

  it('shares the lock with TOTP and refuses a locked account', async () => {
    const account = setup(await enabled())
    account.lock.lockUntil = new Date(NOW + 1000).toISOString()
    expect((await call('/2fa/backup', account.req({ code: 'ABCDEFGH23' }))).status).toBe(423)
    expect(account.update).not.toHaveBeenCalled()
  })

  it('answers 403 without a session binding', async () => {
    const account = setup(await enabled(), { sid: null })
    expect((await call('/2fa/backup', account.req({ code: 'ZZZZZZZZ99' }))).status).toBe(403)
  })
})

describe('status', () => {
  it('reports logged out without a user', async () => {
    const result = await call('/2fa/status', setup(undefined).req(undefined, null))
    expect(result.body).toEqual({
      loggedIn: false,
      enabled: false,
      verified: false,
      mustReEnrol: false,
    })
  })

  it('exposes only booleans', async () => {
    const account = setup({ ...(await enabled()), mustReEnrol: true })
    const result = await call('/2fa/status', account.req())
    expect(result.body).toEqual({
      loggedIn: true,
      enabled: true,
      verified: false,
      mustReEnrol: true,
    })
    expect((await call('/2fa/status', setup(undefined).req())).body).toMatchObject({
      enabled: false,
      verified: false,
    })
  })
})
