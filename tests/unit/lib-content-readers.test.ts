import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  find: vi.fn(),
  findGlobal: vi.fn(),
  getPayload: vi.fn(),
  cached: [] as Array<{ keys: string[]; tags: string[]; revalidate: number }>,
}))

vi.mock('next/cache', () => ({
  unstable_cache: (
    fn: unknown,
    keys: string[],
    options: { tags: string[]; revalidate: number },
  ) => {
    mocks.cached.push({ keys, ...options })
    return fn
  },
}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: mocks.getPayload }))

const about = await import('@/lib/content/about')
const books = await import('@/lib/content/books')
const tour = await import('@/lib/content/companion-tour')
const faq = await import('@/lib/content/faq')
const privacy = await import('@/lib/content/privacy')
const projects = await import('@/lib/content/projects')
const services = await import('@/lib/content/services')
const skills = await import('@/lib/content/skills')
const timeline = await import('@/lib/content/timeline')
const settings = await import('@/lib/settings')
const { getSharedPayload } = await import('@/lib/payload-singleton')
const { cn } = await import('@/lib/utils')

const published = { status: { equals: 'published' } }
const bi = (en: string) => ({ en, ar: `${en}-ar` })

beforeEach(() => {
  vi.clearAllMocks()
  mocks.find.mockResolvedValue({ docs: [] })
  mocks.findGlobal.mockResolvedValue({})
  mocks.getPayload.mockResolvedValue({ find: mocks.find, findGlobal: mocks.findGlobal })
})
afterAll(() => {
  delete (globalThis as { __portfolioPayload?: unknown }).__portfolioPayload
})

describe('getSharedPayload', () => {
  it('boots Payload once per process', async () => {
    delete (globalThis as { __portfolioPayload?: unknown }).__portfolioPayload
    const first = await getSharedPayload()
    expect(await getSharedPayload()).toBe(first)
    expect(mocks.getPayload).toHaveBeenCalledTimes(1)
  })
})

describe('cache contract', () => {
  it('tags every reader and never uses a short window', () => {
    expect(mocks.cached.length).toBeGreaterThanOrEqual(12)
    for (const entry of mocks.cached) {
      expect(entry.tags.length, entry.keys.join()).toBeGreaterThan(0)
      expect(entry.revalidate, entry.keys.join()).toBe(86_400)
    }
  })
})

describe('collection readers', () => {
  it.each([
    ['books', () => books.getPublishedBooksSafe('en'), ['books']],
    ['faq', () => faq.getPublishedFaqGroupsSafe('en'), ['faq-entries']],
    ['services faq', () => faq.getServicesFaqEntriesSafe('ar'), ['faq-entries']],
    ['services', () => services.getPublishedServicesSafe('en'), ['services']],
    ['process steps', () => services.getPublishedProcessStepsSafe('en'), ['process-steps']],
    ['home services', () => services.getHomeServicesSafe('en'), ['services']],
    ['skill groups', () => skills.getPublishedSkillGroupsSafe('en'), ['skill-groups', 'skills']],
    ['skills', () => skills.getPublishedSkillsSafe('en'), ['skill-groups', 'skills']],
    ['projects', () => projects.getPublishedProjectsSafe('en'), ['projects', 'skills', 'skill-groups']],
    ['featured', () => projects.getFeaturedProjectsSafe('en'), ['projects', 'skills', 'skill-groups']],
    ['slugs', () => projects.getPublishedProjectSlugsSafe(), ['projects']],
  ])('%s reads only published rows', async (_name, read, collections) => {
    expect(await read()).toEqual([])
    expect(mocks.find.mock.calls.map((call) => call[0].collection).sort()).toEqual(
      [...collections].sort(),
    )
    for (const [query] of mocks.find.mock.calls) {
      expect(query).toMatchObject({ where: published, overrideAccess: true, depth: 0 })
    }
  })

  it('timeline maps to two lists', async () => {
    expect(await timeline.getPublishedTimelineSafe('en')).toEqual({ experience: [], education: [] })
    expect(mocks.find.mock.calls[0]![0]).toMatchObject({
      collection: 'timeline-entries',
      where: published,
    })
  })

  it('returns slugs and resolves an unknown slug to null', async () => {
    mocks.find.mockImplementation(async ({ collection }) => ({
      docs:
        collection === 'projects'
          ? [
              { id: 2, slug: 'b', sortOrder: 2, title: bi('B') },
              { id: 1, slug: 'a', sortOrder: 1, title: bi('A') },
            ]
          : [],
    }))
    expect(await projects.getPublishedProjectSlugs()).toEqual(['b', 'a'])
    const cards = await projects.getPublishedProjects('en')
    expect(cards.map((card) => card.slug)).toEqual(['a', 'b'])
    expect(await projects.getPublishedProjectBySlugSafe('nope', 'en')).toBeNull()
    expect((await projects.getPublishedProjectBySlug('b', 'ar'))?.slug).toBe('b')
  })

  it('every safe reader falls back when the store is down', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.find.mockRejectedValue(new Error('down'))
    mocks.findGlobal.mockRejectedValue(new Error('down'))
    expect(await books.getPublishedBooksSafe('en')).toEqual([])
    expect(await faq.getPublishedFaqGroupsSafe('en')).toEqual([])
    expect(await faq.getServicesFaqEntriesSafe('en')).toEqual([])
    expect(await services.getHomeServicesSafe('en')).toEqual([])
    expect(await skills.getPublishedSkillsSafe('en')).toEqual([])
    expect(await projects.getPublishedProjectBySlugSafe('a', 'en')).toBeNull()
    expect(await projects.getPublishedProjectSlugsSafe()).toEqual([])
    expect(await timeline.getPublishedTimelineSafe('en')).toEqual({ experience: [], education: [] })
    expect(await about.getPublicAboutProfileSafe('en')).toBeNull()
    expect(await privacy.getPublicPrivacyPolicySafe('en')).toBeNull()
    expect(await tour.getPublicCompanionTourSafe('ar')).toEqual(tour.DEFAULT_COMPANION_TOUR.ar)
  })
})

describe('global readers', () => {
  it('about profile is null until the headline exists in English and the locale', async () => {
    expect(await about.getPublicAboutProfile('en')).toBeNull()
    mocks.findGlobal.mockResolvedValue({ heroHeadline: { en: 'Hi' } })
    expect(await about.getPublicAboutProfile('ar')).toBeNull()
    expect(await about.getPublicAboutProfile('en')).not.toBeNull()
  })

  it('privacy policy and companion tour read their globals', async () => {
    await privacy.getPublicPrivacyPolicy('en')
    expect(await tour.getPublicCompanionTourSafe('en')).toBeTruthy()
    expect(mocks.findGlobal.mock.calls.map((call) => call[0].slug)).toEqual([
      'privacy-policy',
      'companion-tour',
    ])
  })
})

describe('site settings', () => {
  it('maps a full document per locale and drops blank social links', () => {
    const mapped = settings.mapSiteSettings(
      {
        ownerName: bi('Adham'),
        contact: { email: 'a@b.co', phone: '+201000000000' },
        social: { github: ' https://gh ', linkedin: '   ' },
        availability: { status: 'limited', note: { en: ' busy ', ar: '' } },
        showServicePrices: true,
        updatedAt: new Date('2026-01-01T00:00:00Z') as never,
      },
      'en',
    )
    expect(mapped.owner.name).toBe('Adham')
    expect(mapped.social).toEqual({ github: 'https://gh' })
    expect(mapped.availability).toEqual({ status: 'limited', note: 'busy' })
    expect(mapped.showServicePrices).toBe(true)
    expect(mapped.updatedAt).toBe('2026-01-01T00:00:00.000Z')
    expect(mapped.contact.whatsappUrl).toContain('201000000000')
  })

  it('shows the reply promise in the digits of the page, however it was typed', () => {
    const mapped = settings.mapSiteSettings(
      { contact: { responseTimePromise: { ar: 'بردّ خلال ٢٤ ساعة' } } as never },
      'ar',
    )
    expect(mapped.contact.responseTimePromise).toBe('بردّ خلال 24 ساعة')
  })

  it('uses safe defaults for a missing document', () => {
    const mapped = settings.mapSiteSettings(null, 'ar')
    expect(mapped.dir).toBe('rtl')
    expect(mapped.availability).toEqual({ status: 'available' })
    expect(mapped.showServicePrices).toBe(false)
    expect(mapped.contact.responseTimePromise).toBe(settings.RESPONSE_PROMISE_FALLBACK.ar)
    expect(mapped.updatedAt).toBe('')
  })

  it('returns null and logs once per outage', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    log.mockClear()
    mocks.findGlobal.mockRejectedValue(new Error('down'))
    expect(await settings.getPublicSettingsSafe('en')).toBeNull()
    expect(await settings.getPublicSettingsSafe('en')).toBeNull()
    expect(log).toHaveBeenCalledTimes(1)
    mocks.findGlobal.mockResolvedValue({})
    expect(await settings.getPublicSettingsSafe('en')).not.toBeNull()
    mocks.findGlobal.mockRejectedValue('x')
    await settings.getPublicSettingsSafe('en')
    expect(log).toHaveBeenCalledTimes(2)
  })
})

describe('cn', () => {
  it('flattens, trims and drops falsy values', () => {
    expect(cn('a', false, null, undefined, ['b', [' c ', '']], '  ')).toBe('a b c')
    expect(cn()).toBe('')
  })
})
