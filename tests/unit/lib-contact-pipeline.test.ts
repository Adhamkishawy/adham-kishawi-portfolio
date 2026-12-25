import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  CONTACT_RATE_LIMIT_MAX,
  checkContactRateLimit,
  computeVisitorHash,
} from '@/lib/contact/rate-limit'
import { verifyTurnstile } from '@/lib/contact/turnstile'
import { sendContactEmails, type ContactEmailInput } from '@/lib/contact/email'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('verifyTurnstile', () => {
  const respond = (success: unknown, ok = true) => ({ ok, json: async () => ({ success }) })

  beforeEach(() => vi.stubEnv('TURNSTILE_SECRET_KEY', 'secret'))

  it('fails a missing or blank token without calling Cloudflare', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    for (const token of [undefined, null, '', '   ']) {
      expect(await verifyTurnstile({ token })).toBe('failed')
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('never passes without a configured secret', async () => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', '')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    expect(await verifyTurnstile({ token: 't' })).toBe('outage')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('posts secret, token and ip, and passes only on success === true', async () => {
    const fetchMock = vi.fn().mockResolvedValue(respond(true))
    vi.stubGlobal('fetch', fetchMock)
    expect(await verifyTurnstile({ token: ' tok ', ip: '1.2.3.4' })).toBe('passed')
    const body = fetchMock.mock.calls[0]![1].body as URLSearchParams
    expect(Object.fromEntries(body)).toEqual({
      secret: 'secret',
      response: 'tok',
      remoteip: '1.2.3.4',
    })
    fetchMock.mockResolvedValue(respond('true'))
    expect(await verifyTurnstile({ token: 'tok' })).toBe('failed')
  })

  it('retries once, then reports an outage', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('down'))
    vi.stubGlobal('fetch', fetchMock)
    expect(await verifyTurnstile({ token: 't' })).toBe('outage')
    expect(fetchMock).toHaveBeenCalledTimes(2)

    fetchMock.mockReset().mockResolvedValueOnce(respond(true, false)).mockResolvedValue(respond(true))
    expect(await verifyTurnstile({ token: 't' })).toBe('passed')
  })
})

describe('checkContactRateLimit (D1 mocked)', () => {
  const NOW = Date.parse('2026-12-12T12:30:00.000Z')

  /** Records each SQL statement as text; answers the SELECT with `rows`. */
  function fakePayload(result: unknown) {
    const statements: string[] = []
    const run = vi.fn(async (query: { queryChunks: unknown[] }) => {
      const text = JSON.stringify(query.queryChunks)
      statements.push(text)
      return text.includes('SELECT window_start') ? result : {}
    })
    return { payload: { db: { drizzle: { run } } } as never, statements }
  }

  const has = (statements: string[], part: string) => statements.some((s) => s.includes(part))

  it('writes the bucket and cleans old rows when allowed', async () => {
    const { payload, statements } = fakePayload({ results: [] })
    const out = await checkContactRateLimit(payload, { ip: '1.1.1.1', userAgent: 'ua', now: NOW })
    expect(out.allowed).toBe(true)
    expect(out.visitorHash).toMatch(/^[0-9a-f]{64}$/)
    expect(has(statements, 'INSERT INTO contact_rate_limits')).toBe(true)
    expect(has(statements, 'DELETE FROM contact_rate_limits')).toBe(true)
  })

  it('never writes when rejected (also reads drizzle `.rows`)', async () => {
    const { payload, statements } = fakePayload({
      rows: [
        { window_start: '2026-12-12T12:00:00.000Z', count: CONTACT_RATE_LIMIT_MAX },
        { window_start: 5, count: 'x' },
      ],
    })
    const out = await checkContactRateLimit(payload, { ip: '1.1.1.1', userAgent: 'ua', now: NOW })
    expect(out).toMatchObject({ allowed: false, retryAtMs: Date.parse('2026-12-12T13:05:00.000Z') })
    expect(has(statements, 'INSERT INTO')).toBe(false)
    expect(has(statements, 'DELETE FROM')).toBe(false)
  })

  it('says in the logs when production runs on the public development salt', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('RATE_LIMIT_SALT', '')
    const { payload } = fakePayload({ results: [] })
    await checkContactRateLimit(payload, { ip: 'ip', userAgent: 'ua' })
    expect(error).toHaveBeenCalledWith(expect.stringContaining('RATE_LIMIT_SALT'))
  })

  it('treats an unreadable result as an empty window, and salts from the env', async () => {
    vi.stubEnv('RATE_LIMIT_SALT', 'prod-salt')
    const { payload } = fakePayload(null)
    const out = await checkContactRateLimit(payload, { ip: 'ip', userAgent: 'ua' })
    expect(out.allowed).toBe(true)
    expect(out.visitorHash).toBe(await computeVisitorHash('ip', 'ua', 'prod-salt'))
  })
})

describe('sendContactEmails', () => {
  const input: ContactEmailInput = {
    name: 'Sara',
    email: 'sara@example.com',
    company: '',
    intent: 'hiring',
    message: 'Hello',
    locale: 'en',
    responsePromise: 'within a day',
    ownerEmail: 'owner@example.com',
    channels: { whatsappUrl: 'https://wa.me/1', email: 'owner@example.com' },
  }
  const payloadWith = (sendEmail: unknown) => ({ sendEmail }) as never

  it('sends the auto-reply to the visitor and the notification with replyTo', async () => {
    const send = vi.fn().mockResolvedValue({})
    expect(await sendContactEmails(payloadWith(send), input)).toEqual({
      notificationDelivered: true,
      autoReplyDelivered: true,
    })
    expect(send.mock.calls[0]![0].to).toBe(input.email)
    expect(send.mock.calls[1]![0]).toMatchObject({ to: input.ownerEmail, replyTo: input.email })
  })

  it('keeps the two sends independent', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const firstFails = vi.fn().mockRejectedValueOnce(new Error('a')).mockResolvedValue({})
    expect(await sendContactEmails(payloadWith(firstFails), input)).toEqual({
      notificationDelivered: true,
      autoReplyDelivered: false,
    })
    const secondFails = vi.fn().mockResolvedValueOnce({}).mockRejectedValue('b')
    expect(await sendContactEmails(payloadWith(secondFails), input)).toEqual({
      notificationDelivered: false,
      autoReplyDelivered: true,
    })
  })

  it('fails honestly in production without RESEND_API_KEY', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('RESEND_API_KEY', ' ')
    const send = vi.fn()
    expect(await sendContactEmails(payloadWith(send), input)).toEqual({
      notificationDelivered: false,
      autoReplyDelivered: false,
    })
    expect(send).not.toHaveBeenCalled()
  })
})
