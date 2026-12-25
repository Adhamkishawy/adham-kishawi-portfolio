import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { cleanupOldAuthEvents, logAuthEvent } from '@/auth/events'
import { getLockState, registerFailedCodeAttempt } from '@/auth/lockout'

const NOW = Date.parse('2026-12-12T12:00:00.000Z')
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString()

/** An in-memory users row that understands `$inc`. */
function fakeReq(
  row: { loginAttempts?: number | null; lockUntil?: string | null },
  recentFailures = 0,
) {
  const count = vi.fn(async (_args: unknown) => ({ totalDocs: recentFailures }))
  const create = vi.fn(async (_args: unknown) => ({}))
  const updateOne = vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
    const attempts = data.loginAttempts as number | { $inc: number }
    row.loginAttempts =
      typeof attempts === 'number' ? attempts : (row.loginAttempts ?? 0) + attempts.$inc
    if ('lockUntil' in data) row.lockUntil = data.lockUntil as string | null
    return { ...row }
  })
  const warn = vi.fn()
  const req = {
    headers: new Headers({ 'cf-connecting-ip': '1.2.3.4' }),
    payload: {
      create,
      count,
      logger: { warn },
      collections: { users: { config: { auth: { maxLoginAttempts: 5, lockTime: 900_000 } } } },
      db: { findOne: vi.fn(async () => ({ ...row })), updateOne },
    },
  }
  return { req: req as never, row, create, count, updateOne, warn }
}

const loggedTypes = (create: ReturnType<typeof fakeReq>['create']) =>
  create.mock.calls.map((call) => (call[0] as { data: { type: string } }).data.type)

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  vi.stubEnv('AUTH_EVENT_SALT', 'salt')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('getLockState', () => {
  it('is locked only while lockUntil is in the future', async () => {
    expect((await getLockState(fakeReq({ lockUntil: iso(1) }).req, 1)).isLocked).toBe(true)
    expect((await getLockState(fakeReq({ lockUntil: iso(0) }).req, 1)).isLocked).toBe(false)
    expect(await getLockState(fakeReq({}).req, 1)).toEqual({
      loginAttempts: 0,
      lockUntil: null,
      isLocked: false,
    })
  })
})

describe('registerFailedCodeAttempt', () => {
  it('locks exactly on the 5th failure for 15 minutes and logs it once', async () => {
    const fake = fakeReq({ loginAttempts: 0, lockUntil: null })
    for (let i = 0; i < 4; i++) await registerFailedCodeAttempt(fake.req, 1)
    expect(fake.row.lockUntil).toBeNull()
    expect(fake.create).not.toHaveBeenCalled()
    await registerFailedCodeAttempt(fake.req, 1)
    expect(fake.row.loginAttempts).toBe(5)
    expect(fake.row.lockUntil).toBe(iso(900_000))
    expect(loggedTypes(fake.create)).toEqual(['locked'])
  })

  it('restarts the count after an expired lock', async () => {
    const fake = fakeReq({ loginAttempts: 5, lockUntil: iso(-1000) })
    await registerFailedCodeAttempt(fake.req, 1)
    expect(fake.row).toEqual({ loginAttempts: 1, lockUntil: null })
    expect(fake.create).not.toHaveBeenCalled()
  })

  it('locks on the 5th wrong code even when a correct password zeroed the counter', async () => {
    const fake = fakeReq({ loginAttempts: 0, lockUntil: null }, 5)
    await registerFailedCodeAttempt(fake.req, 1)
    expect(fake.row.lockUntil).toBe(iso(900_000))
    expect(loggedTypes(fake.create)).toEqual(['locked'])
  })

  it('counts only wrong codes from the last 15 minutes and since the last accepted code', async () => {
    const sinceOf = (fake: ReturnType<typeof fakeReq>) =>
      (fake.count.mock.calls[0]![0] as { where: { and: { at?: { greater_than: string } }[] } })
        .where.and[1]!.at!.greater_than
    const plain = fakeReq({}, 4)
    await registerFailedCodeAttempt(plain.req, 1)
    expect(sinceOf(plain)).toBe(iso(-900_000))
    expect(plain.row.lockUntil).toBeUndefined()
    const accepted = fakeReq({}, 1)
    await registerFailedCodeAttempt(accepted.req, 1, (NOW - 60_000) / 30_000)
    expect(sinceOf(accepted)).toBe(iso(-60_000))
  })

  it('keeps the account counter when the log cannot be read', async () => {
    const fake = fakeReq({ loginAttempts: 4 })
    fake.count.mockRejectedValue(new Error('db'))
    await registerFailedCodeAttempt(fake.req, 1)
    expect(fake.row.lockUntil).toBe(iso(900_000))
  })

  it('uses the defaults when the collection config is missing', async () => {
    const fake = fakeReq({ loginAttempts: 4 })
    ;(fake.req as unknown as { payload: { collections: object } }).payload.collections = {}
    await registerFailedCodeAttempt(fake.req, 1)
    expect(fake.row.lockUntil).toBe(iso(900_000))
  })
})

describe('logAuthEvent', () => {
  it('stores a salted hash, never the raw IP', async () => {
    const fake = fakeReq({})
    await logAuthEvent(fake.req, 'login-ok')
    const call = fake.create.mock.calls[0]![0] as { data: Record<string, string> }
    expect(call.data).toMatchObject({ type: 'login-ok', at: iso(0) })
    expect(call.data.ipHash).toMatch(/^[0-9a-f]{64}$/)
    expect(JSON.stringify(call)).not.toContain('1.2.3.4')
  })

  it('never throws: a missing salt or a failed write only warns', async () => {
    const fake = fakeReq({})
    vi.stubEnv('AUTH_EVENT_SALT', '')
    await logAuthEvent(fake.req, 'login-ok')
    expect(fake.create).not.toHaveBeenCalled()
    vi.stubEnv('AUTH_EVENT_SALT', 'salt')
    fake.create.mockRejectedValue('boom')
    await expect(logAuthEvent(fake.req, 'locked')).resolves.toBeUndefined()
    expect(fake.warn).toHaveBeenCalledTimes(2)
  })
})

describe('cleanupOldAuthEvents', () => {
  it('deletes entries older than 90 days, only after a create', async () => {
    const remove = vi.fn()
    const req = { payload: { delete: remove } }
    await cleanupOldAuthEvents({ operation: 'update', req } as never)
    expect(remove).not.toHaveBeenCalled()
    await cleanupOldAuthEvents({ operation: 'create', req } as never)
    expect(remove).toHaveBeenCalledWith({
      collection: 'auth-events',
      where: { at: { less_than: iso(-90 * 86_400_000) } },
      overrideAccess: true,
    })
  })
})
