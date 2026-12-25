import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  headers: new Headers(),
  turnstile: vi.fn(),
  limit: vi.fn(),
  emails: vi.fn(),
  settings: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}))

vi.mock('next/headers', () => ({ headers: async () => mocks.headers }))
vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => `err:${key}`,
}))
vi.mock('@/lib/contact/turnstile', () => ({ verifyTurnstile: mocks.turnstile }))
vi.mock('@/lib/contact/rate-limit', () => ({ checkContactRateLimit: mocks.limit }))
vi.mock('@/lib/contact/email', () => ({ sendContactEmails: mocks.emails }))
vi.mock('@/lib/settings', () => ({ getPublicSettings: mocks.settings }))
vi.mock('@/lib/payload-singleton', () => ({
  getSharedPayload: async () => ({ create: mocks.create, update: mocks.update }),
}))

const { submitContactMessage } = await import('@/lib/contact/action')

const idle = { ok: false as const, code: 'IDLE' as const }

function form(overrides: Record<string, string> = {}): FormData {
  const data = new FormData()
  const fields = {
    locale: 'en',
    'cf-turnstile-response': 'tok',
    name: 'Sara',
    email: 'Sara@Example.com',
    company: '',
    intent: 'hiring',
    message: 'Hello there',
    website: '',
    ...overrides,
  }
  for (const [key, value] of Object.entries(fields)) data.set(key, value)
  return data
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.headers = new Headers({ 'x-forwarded-for': '9.9.9.9, 10.0.0.1', 'user-agent': 'UA' })
  mocks.turnstile.mockResolvedValue('passed')
  mocks.limit.mockResolvedValue({ allowed: true })
  mocks.emails.mockResolvedValue({ notificationDelivered: true, autoReplyDelivered: true })
  mocks.settings.mockResolvedValue({
    contact: { whatsappUrl: 'https://wa.me/1', email: 'o@x.com', responseTimePromise: 'soon' },
  })
  mocks.create.mockResolvedValue({ id: 7 })
  mocks.update.mockResolvedValue({})
})

describe('submitContactMessage', () => {
  it('saves before emailing, then records the delivery status', async () => {
    const result = await submitContactMessage(idle, form())
    expect(result).toEqual({ ok: true, deliveryStatus: 'sent', whatsappHref: 'https://wa.me/1' })
    expect(mocks.create.mock.calls[0]![0].data).toMatchObject({
      email: 'sara@example.com',
      deliveryStatus: 'not_attempted',
      verifiedVia: 'turnstile',
    })
    expect(mocks.create.mock.invocationCallOrder[0]!).toBeLessThan(
      mocks.emails.mock.invocationCallOrder[0]!,
    )
    expect(mocks.update.mock.calls[0]![0]).toMatchObject({
      id: 7,
      data: { deliveryStatus: 'sent' },
    })
    expect(mocks.turnstile).toHaveBeenCalledWith({ token: 'tok', ip: '9.9.9.9' })
  })

  // Was a bug: the client-controlled first x-forwarded-for entry won, so
  // rotating it opened a fresh rate-limit window per request.
  it('prefers cf-connecting-ip over a client-supplied x-forwarded-for', async () => {
    mocks.headers = new Headers({
      'cf-connecting-ip': '8.8.8.8',
      'x-forwarded-for': '1.2.3.4, 8.8.8.8',
    })
    await submitContactMessage(idle, form())
    expect(mocks.limit.mock.calls[0]![1]).toMatchObject({ ip: '8.8.8.8' })
    expect(mocks.turnstile).toHaveBeenCalledWith({ token: 'tok', ip: '8.8.8.8' })
  })

  it('reports not_delivered honestly and falls back to cf-connecting-ip', async () => {
    mocks.headers = new Headers({ 'cf-connecting-ip': '8.8.8.8' })
    mocks.emails.mockResolvedValue({ notificationDelivered: false, autoReplyDelivered: true })
    const result = await submitContactMessage(idle, form())
    expect(result).toMatchObject({ ok: true, deliveryStatus: 'not_delivered' })
    expect(mocks.limit.mock.calls[0]![1]).toEqual({ ip: '8.8.8.8', userAgent: '' })
    expect(mocks.update.mock.calls[0]![0].data).toEqual({ deliveryStatus: 'not_delivered' })
  })

  it.each([
    ['outage', 'SERVICE_UNAVAILABLE'],
    ['failed', 'VERIFICATION_FAILED'],
  ])('stops before the limiter when Turnstile says %s', async (outcome, code) => {
    mocks.turnstile.mockResolvedValue(outcome)
    expect(await submitContactMessage(idle, form())).toEqual({ ok: false, code })
    expect(mocks.limit).not.toHaveBeenCalled()
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('returns the retry time as an ISO instant when rate limited', async () => {
    mocks.limit.mockResolvedValue({ allowed: false, retryAtMs: Date.parse('2026-12-12T13:05:00Z') })
    expect(await submitContactMessage(idle, form())).toEqual({
      ok: false,
      code: 'RATE_LIMITED',
      retryAt: '2026-12-12T13:05:00.000Z',
    })
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('silently discards a filled honeypot', async () => {
    const result = await submitContactMessage(idle, form({ website: 'http://spam' }))
    expect(result).toMatchObject({ ok: true, deliveryStatus: 'not_delivered' })
    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.emails).not.toHaveBeenCalled()
  })

  it('returns per-field errors and stores nothing on invalid input', async () => {
    const result = await submitContactMessage(idle, form({ name: ' ', email: 'nope' }))
    expect(result).toEqual({
      ok: false,
      code: 'VALIDATION',
      fieldErrors: { name: 'err:name', email: 'err:email' },
    })
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it.each(['emails', 'update'] as const)(
    'never calls a saved message lost when %s fails afterwards',
    async (step) => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      mocks[step].mockRejectedValue(new Error('down'))
      const result = await submitContactMessage(idle, form())
      expect(result).toEqual({
        ok: true,
        deliveryStatus: step === 'emails' ? 'not_delivered' : 'sent',
        whatsappHref: 'https://wa.me/1',
      })
    },
  )

  it('answers SERVICE_UNAVAILABLE when the store fails, without emailing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.create.mockRejectedValue(new Error('D1 down'))
    expect(await submitContactMessage(idle, form())).toEqual({
      ok: false,
      code: 'SERVICE_UNAVAILABLE',
    })
    expect(mocks.emails).not.toHaveBeenCalled()
  })
})
