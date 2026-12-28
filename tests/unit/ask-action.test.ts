import { beforeEach, describe, expect, it, vi } from 'vitest'

import { askAdham } from '@/lib/ask/action'

const mocks = vi.hoisted(() => ({
  limit: vi.fn(),
  model: vi.fn(),
  allowed: vi.fn(),
  payload: { find: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
}))

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string, values?: Record<string, string>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}))
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'user-agent': 'test' }) }))
vi.mock('@/auth/events', () => ({ getRequestIp: () => '10.0.0.1' }))
vi.mock('@/lib/contact/rate-limit', () => ({ checkContactRateLimit: mocks.limit }))
vi.mock('@/lib/ask/model', () => ({ askModel: mocks.model }))
vi.mock('@/lib/content/companion-tour', () => ({ isModelAllowed: mocks.allowed }))
vi.mock('@/lib/payload-singleton', () => ({ getSharedPayload: async () => mocks.payload }))
vi.mock('@/lib/content/about', () => ({ getPublicAboutProfileSafe: async () => null }))
vi.mock('@/lib/content/faq', () => ({ getPublishedFaqGroupsSafe: async () => [] }))
vi.mock('@/lib/content/projects', () => ({ getPublishedProjectsSafe: async () => [] }))
vi.mock('@/lib/content/services', () => ({
  getPublishedProcessStepsSafe: async () => [],
  getPublishedServicesSafe: async () => [],
}))
vi.mock('@/lib/content/skills', () => ({ getPublishedSkillsSafe: async () => [] }))
vi.mock('@/lib/content/timeline', () => ({ getPublishedTimelineSafe: async () => ({ experience: [], education: [] }) }))
vi.mock('@/lib/settings', () => ({
  RESPONSE_PROMISE_FALLBACK: { en: 'soon', ar: 'قريب' },
  getPublicSettingsSafe: async () => ({
    owner: { name: 'Adham', role: 'Full-stack developer', intro: '' },
    availability: { status: 'available' },
    contact: { phone: '+201000000000', responseTimePromise: 'within a day' },
  }),
}))

const reply = (more: object) => JSON.stringify({ on_topic: true, known: true, answer: 'I do.', place: null, ...more })
const ask = (question: string) => askAdham({ question, locale: 'en', page: '/services' })
const ODD = 'Would you mentor a junior colleague of mine?'

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  mocks.limit.mockResolvedValue({ allowed: true })
  mocks.allowed.mockResolvedValue(true)
  mocks.payload.find.mockResolvedValue({ docs: [] })
})

describe('askAdham', () => {
  it('uses the ready answer first: no counter, no model, nothing kept', async () => {
    expect((await ask('hello')).source).toBe('ready')
    expect((await ask('')).source).toBe('ready')
    expect(mocks.limit).not.toHaveBeenCalled()
    expect(mocks.model).not.toHaveBeenCalled()
    expect(mocks.payload.create).not.toHaveBeenCalled()
  })

  it('passes on what the model knows, marked as automatic, and keeps nothing', async () => {
    mocks.model.mockResolvedValue(reply({}))
    expect(await ask(ODD)).toMatchObject({ source: 'auto', text: 'I do.' })
    expect(mocks.payload.create).not.toHaveBeenCalled()
  })

  it('forgets the questions older than 90 days with every question that gets this far', async () => {
    mocks.model.mockResolvedValue(reply({}))
    mocks.payload.delete.mockRejectedValueOnce(new Error('no table'))
    expect((await ask(ODD)).source).toBe('auto')
    const { where } = mocks.payload.delete.mock.calls[0][0]
    const days = (Date.now() - Date.parse(where.updatedAt.less_than)) / 86_400_000
    expect(days).toBeCloseTo(90, 2)
  })

  it('sends the model no address or number of the visitor', async () => {
    mocks.model.mockResolvedValue(reply({}))
    await ask(`${ODD} I am sara@example.com, 0100 123 4567`)
    const sent = mocks.model.mock.calls[0][1] as string
    expect(sent).not.toMatch(/example|0100|4567/)
  })

  it('never says a sum of money the model made up', async () => {
    mocks.model.mockResolvedValue(reply({ answer: 'That is $500.' }))
    const answer = await ask(ODD)
    expect(answer.source).toBe('none')
    expect(answer.text).not.toContain('500')
  })

  it('without an answer it goes to Adham, and the question is kept without traces', async () => {
    mocks.model.mockResolvedValue(null)
    const answer = await ask(`${ODD} mail me at sara@example.com`)
    expect(answer.source).toBe('none')
    expect(answer.contact?.href).toContain('/contact?')
    expect(answer.contact?.whatsapp).toContain('wa.me')
    const { data } = mocks.payload.create.mock.calls[0][0]
    expect(data).toMatchObject({ locale: 'en', page: '/services', times: 1 })
    expect(data.question).not.toContain('example')
    expect(Object.keys(data).sort()).toEqual(['locale', 'page', 'question', 'times'])
    expect(mocks.payload.delete).toHaveBeenCalled()
  })

  it('counts a question asked again instead of keeping it twice', async () => {
    mocks.model.mockResolvedValue(null)
    mocks.payload.find.mockResolvedValue({ docs: [{ id: 7, times: 2 }] })
    await ask(ODD)
    expect(mocks.payload.update.mock.calls[0][0]).toMatchObject({ id: 7, data: { times: 3 } })
    expect(mocks.payload.create).not.toHaveBeenCalled()
  })

  it('still answers when the store is down', async () => {
    mocks.model.mockResolvedValue(null)
    mocks.payload.find.mockRejectedValue(new Error('down'))
    expect((await ask(ODD)).source).toBe('none')
  })

  it('stops at the hourly limit, and when the counter is down the model stays closed', async () => {
    mocks.limit.mockResolvedValue({ allowed: false, retryAtMs: 1 })
    expect((await ask(ODD)).source).toBe('limit')
    mocks.limit.mockRejectedValue(new Error('down'))
    expect((await ask(ODD)).source).toBe('none')
    expect(mocks.model).not.toHaveBeenCalled()
  })

  it('Adham can switch the model off', async () => {
    mocks.allowed.mockResolvedValue(false)
    expect((await ask(ODD)).source).toBe('none')
    expect(mocks.model).not.toHaveBeenCalled()
  })

  it('says it is outside what he answers, without keeping it', async () => {
    mocks.model.mockResolvedValue(reply({ on_topic: false, known: false, answer: '' }))
    expect(await ask(ODD)).toMatchObject({ text: 'offTopic', source: 'ready' })
    expect(mocks.payload.create).not.toHaveBeenCalled()
  })
})
