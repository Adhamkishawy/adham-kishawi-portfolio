// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { Children, isValidElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import * as about from '@/app/(frontend)/[locale]/about/page'
import * as contact from '@/app/(frontend)/[locale]/contact/page'
import * as faq from '@/app/(frontend)/[locale]/faq/page'
import * as privacy from '@/app/(frontend)/[locale]/privacy/page'
import * as resume from '@/app/(frontend)/[locale]/resume/page'
import * as services from '@/app/(frontend)/[locale]/services/page'
import * as askedFaq from '@/app/(frontend)/[locale]/with-query/faq/page'
import * as filteredWork from '@/app/(frontend)/[locale]/with-query/work/page'
import * as preparedContact from '@/app/(frontend)/[locale]/with-query/contact/page'
import * as work from '@/app/(frontend)/[locale]/work/page'
import * as study from '@/app/(frontend)/[locale]/work/[slug]/page'

import { MESSAGES, stubProps } from './helpers/render-pages'

const data = vi.hoisted(() => ({
  settings: vi.fn(),
  about: vi.fn(),
  timeline: vi.fn(),
  books: vi.fn(),
  faq: vi.fn(),
  privacy: vi.fn(),
  skillGroups: vi.fn(),
  skills: vi.fn(),
  services: vi.fn(),
  steps: vi.fn(),
  projects: vi.fn(),
  project: vi.fn(),
  slugs: vi.fn(),
  origin: vi.fn(() => 'https://example.test'),
}))

vi.mock('next-intl/server', async () => (await import('./helpers/render-pages')).intlServerMock())
vi.mock('next/navigation', async () => (await import('./helpers/render-pages')).nextNavigationMock())
vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-pages')).navigationMock())
vi.mock('@/lib/site-origin', () => ({ siteOrigin: data.origin }))
vi.mock('@/lib/settings', () => ({ getPublicSettingsSafe: data.settings }))
vi.mock('@/lib/content/about', () => ({ getPublicAboutProfileSafe: data.about }))
vi.mock('@/lib/content/timeline', () => ({ getPublishedTimelineSafe: data.timeline }))
vi.mock('@/lib/content/books', () => ({ getPublishedBooksSafe: data.books }))
vi.mock('@/lib/content/faq', () => ({ getPublishedFaqGroupsSafe: data.faq }))
vi.mock('@/lib/content/privacy', () => ({ getPublicPrivacyPolicySafe: data.privacy }))
vi.mock('@/lib/content/skills', () => ({
  getPublishedSkillGroupsSafe: data.skillGroups,
  getPublishedSkillsSafe: data.skills,
}))
vi.mock('@/lib/content/services', () => ({
  getPublishedServicesSafe: data.services,
  getPublishedProcessStepsSafe: data.steps,
}))
vi.mock('@/lib/content/projects', () => ({
  getPublishedProjectsSafe: data.projects,
  getPublishedProjectBySlugSafe: data.project,
  getPublishedProjectSlugsSafe: data.slugs,
}))

const { stubbed } = vi.hoisted(() => ({
  stubbed: async (name: string) => (await import('./helpers/render-pages')).stub(name),
}))
vi.mock('@/components/SiteHeader', () => stubbed('header'))
vi.mock('@/components/SiteFooter', () => stubbed('footer'))
vi.mock('@/components/studio/PageFinale', () => stubbed('finale'))
vi.mock('@/components/about/PageSpeed', () => stubbed('speed'))
vi.mock('@/components/about/BookRow', () => stubbed('books'))
vi.mock('@/components/contact/ContactForm', () => stubbed('form'))
vi.mock('@/components/contact/ContactChannels', () => stubbed('channels'))
vi.mock('@/components/portfolio/TimelineList', () => stubbed('timeline'))
vi.mock('@/components/portfolio/SkillBadgeList', () => stubbed('skills'))
vi.mock('@/components/portfolio/FaqSearch', () => stubbed('faqsearch'))
vi.mock('@/components/portfolio/EmptyCollectionNotice', () => stubbed('empty'))
vi.mock('@/components/portfolio/ServiceCard', () => stubbed('service'))
vi.mock('@/components/portfolio/ProcessList', () => stubbed('process'))
vi.mock('@/components/portfolio/ProjectCard', () => stubbed('project'))
vi.mock('@/components/portfolio/WorkOrbit', () => stubbed('orbit'))
vi.mock('@/components/portfolio/WorkFilterBar', () => stubbed('filters'))
vi.mock('@/components/portfolio/CaseStudyView', () => stubbed('case'))

const settings = {
  owner: { name: 'Adham', role: 'Dev', intro: 'Intro' },
  contact: { email: 'a@b.c', phone: '+20', responseTimePromise: 'Soon' },
  social: { github: 'https://gh.test/a', linkedin: 'https://li.test/a' },
  activeSeason: 'winter',
  ambientEffects: 'subtle',
  showServicePrices: false,
}
const entry = { id: 1 }

beforeEach(() => {
  data.settings.mockResolvedValue(settings)
  data.about.mockResolvedValue(null)
  data.timeline.mockResolvedValue({ experience: [], education: [] })
  data.books.mockResolvedValue([])
  data.faq.mockResolvedValue([])
  data.privacy.mockResolvedValue(null)
  data.skillGroups.mockResolvedValue([])
  data.skills.mockResolvedValue([])
  data.services.mockResolvedValue([])
  data.steps.mockResolvedValue([])
  data.projects.mockResolvedValue([])
  data.project.mockResolvedValue(null)
  data.slugs.mockResolvedValue(['alpha'])
})
afterEach(cleanup)

type PageModule = {
  default: (props: never) => Promise<React.ReactNode>
  generateMetadata: (props: never) => Promise<import('next').Metadata>
}
const props = (locale: string, search: Record<string, unknown> = {}, slug = 'alpha') =>
  ({ params: Promise.resolve({ locale, slug }), searchParams: Promise.resolve(search) }) as never
/**
 * Pages that share a view return it as an async server component, the ready-made
 * ones after QueryHandoff (tests/unit/query-handoff.test.tsx): run that view too.
 */
const resolvePage = async (node: Promise<React.ReactNode>): Promise<React.ReactNode> => {
  const element = (await node) as React.ReactElement<{ children?: React.ReactNode }>
  const view = [element, ...Children.toArray(element?.props.children)]
    .filter((child) => isValidElement(child))
    .find(({ type }) => typeof type === 'function' && type.constructor.name === 'AsyncFunction')
  return view ? (view.type as (props: unknown) => Promise<React.ReactNode>)(view.props) : element
}
const show = async (page: unknown, locale = 'en', search = {}) =>
  render(await resolvePage((page as PageModule).default(props(locale, search)))).container

const PAGES = [
  ['about', about],
  ['contact', contact],
  ['faq', faq],
  ['privacy', privacy],
  ['resume', resume],
  ['services', services],
  ['work', work],
  ['work', filteredWork],
  ['contact', preparedContact],
  ['faq', askedFaq],
] as const

describe.each(PAGES)('%s page: shared contract', (name, module) => {
  const page = module as unknown as PageModule

  it('404s an unknown locale and gives it no metadata', async () => {
    await expect(resolvePage(page.default(props('fr')))).rejects.toThrow('NEXT_NOT_FOUND')
    expect(await page.generateMetadata(props('fr'))).toEqual({})
  })

  it.each(['en', 'ar'] as const)('%s metadata: localized title and canonical', async (locale) => {
    const meta = await page.generateMetadata(props(locale))
    expect(meta.title).toBe(MESSAGES[locale][name].title)
    expect(meta.alternates!.canonical).toBe(`/${locale}/${name}`)
  })

  it('shows only the localized fallback when settings are unavailable', async () => {
    data.settings.mockResolvedValue(null)
    const container = await show(page, 'ar')
    expect(container.querySelector('main h1')!.textContent).toBe(MESSAGES.ar.unavailable.title)
    expect(container.querySelector('[data-stub]')).toBeNull()
  })

  it('renders one main with header and footer', async () => {
    const container = await show(page)
    expect(container.querySelectorAll('main#main')).toHaveLength(1)
    expect(stubProps(container, 'header')[0]).toMatchObject({ name: 'Adham', locale: 'en' })
    expect(stubProps(container, 'footer')).toHaveLength(1)
  })
})

describe('about', () => {
  it('omits every optional block when the dashboard is empty', async () => {
    const container = await show(about)
    // How a site is made, and the visitor's own frame.
    expect(container.querySelectorAll('section')).toHaveLength(2)
    expect(container.querySelector('h1')!.textContent).toContain(MESSAGES.en.about.headline)
    expect(container.querySelector('#studio-story #film-heading')).toBeTruthy()
    expect(container.querySelectorAll('.hung > li')).toHaveLength(4)
    expect(container.querySelector('.your-frame a')!.getAttribute('href')).toBe('/contact')
  })

  const profile = {
    photo: { src: '/p.jpg', alt: 'me' },
    story: 'My story',
    values: [{ title: 'Care', description: 'd' }],
    spokenLanguages: [{ language: 'Arabic', level: 'Native' }],
  }

  it('renders photo (never mirrored), story, values, languages, timeline and books', async () => {
    data.about.mockResolvedValue(profile)
    data.timeline.mockResolvedValue({ experience: [entry], education: [entry] })
    data.books.mockResolvedValue([entry])
    const container = await show(about, 'ar')
    expect(container.querySelector('img[alt="me"]')!.parentElement!.getAttribute('dir')).toBe('ltr')
    for (const id of ['story', 'values', 'languages', 'experience', 'education', 'bookshelf'])
      expect(container.querySelector(`#${id}-heading`), id).toBeTruthy()
    expect(stubProps(container, 'timeline')).toHaveLength(2)
    expect(container.querySelector('#bookshelf a')!.getAttribute('href')).toBe('/#skills')
    expect(stubProps(container, 'books')[0].books).toHaveLength(1)
    expect(stubProps(container, 'speed')[0]).toMatchObject({ locale: 'ar', template: expect.stringContaining('{seconds}') })
  })

  it('skips empty profile blocks and an empty experience list', async () => {
    data.about.mockResolvedValue({ photo: null, story: '', values: [], spokenLanguages: [] })
    data.timeline.mockResolvedValue({ experience: [], education: [entry] })
    const container = await show(about)
    expect(container.querySelector('#education-heading')).toBeTruthy()
    expect(container.querySelector('#experience-heading')).toBeNull()
    expect(container.querySelector('#story-heading')).toBeNull()
    // No profile photo: no empty frame, and what is left is painted decoration.
    expect(container.querySelector('.about-portrait')).toBeNull()
    expect(Array.from(container.querySelectorAll('img')).every((img) => img.alt === '')).toBe(true)
  })
})

describe('contact', () => {
  it('passes a clamped prefill, a valid intent and the site key to the form', async () => {
    vi.stubEnv('TURNSTILE_SITE_KEY', 'key')
    const container = await show(preparedContact, 'en', { message: 'x'.repeat(10_000), intent: 'hiring' })
    const form = stubProps(container, 'form')[0]
    expect(form.initial.intent).toBe('hiring')
    expect(form.initial.message.length).toBeLessThan(10_000)
    expect(form.siteKey).toBe('key')
    expect(form.labels.intentOptions.map((o: { value: string }) => o.value)).toEqual([
      'hiring',
      'freelance_project',
      'other',
    ])
    expect(container.textContent).toContain('Soon')
    vi.unstubAllEnvs()
  })

  it('drops an unknown intent', async () => {
    vi.stubEnv('TURNSTILE_SITE_KEY', undefined)
    const form = stubProps(await show(preparedContact, 'en', { intent: 'spam' }), 'form')[0]
    expect(form.initial).toEqual({ message: '', intent: '' })
    expect(form.siteKey).toBe('')
    vi.unstubAllEnvs()
  })
})

describe('faq', () => {
  it('shows the honest empty notice', async () => {
    const container = await show(faq)
    expect(stubProps(container, 'empty')[0].collection).toBe('faq')
    expect(stubProps(container, 'faqsearch')).toHaveLength(0)
  })

  it('passes groups, locale paths and the initial query to search', async () => {
    data.faq.mockResolvedValue([{ topic: 'hiring', entries: [entry] }])
    const search = stubProps(await show(askedFaq, 'ar', { q: 'price' }), 'faqsearch')[0]
    expect(search).toMatchObject({ initialQuery: 'price', faqPath: '/ar/faq', contactPath: '/ar/contact' })
    expect(search.groups[0].heading).toBe(MESSAGES.ar.faq.topics.hiring)
    // One formatted plural per possible count (0..entries): Arabic "two" form.
    expect(search.labels.resultsCount).toHaveLength(2)
    expect(search.labels.resultsCount[1]).not.toContain('{count')
  })
})

describe('ready-made pages', () => {
  // Touching searchParams would make Next render the page on every visit.
  it.each([['work', work], ['contact', contact], ['faq', faq]])('%s never reads the query', async (_, module) => {
    const page = module as unknown as PageModule
    const guarded = {
      params: Promise.resolve({ locale: 'en' }),
      get searchParams(): never {
        throw new Error('read searchParams')
      },
    } as never
    await expect(resolvePage(page.default(guarded))).resolves.toBeTruthy()
    await expect(page.generateMetadata(guarded)).resolves.toBeTruthy()
  })
})

describe('privacy', () => {
  it('shows a notice instead of invented policy text', async () => {
    expect((await show(privacy)).textContent).toContain(MESSAGES.en.privacy.emptyBody)
  })

  it('numbers the sections and prints the date', async () => {
    data.privacy.mockResolvedValue({
      lastUpdated: '2026-01-02',
      intro: 'Intro',
      sections: [{ heading: 'Data', body: 'b' }],
    })
    const container = await show(privacy)
    expect(container.textContent).toContain('2026-01-02')
    expect(container.querySelector('ol h2')!.textContent).toBe('1. Data')
  })
})

describe('resume', () => {
  it('keeps the header but shows the screen-only notice when empty', async () => {
    data.settings.mockResolvedValue({ ...settings, contact: {}, social: {} })
    data.origin.mockReturnValueOnce(undefined as never)
    const container = await show(resume)
    expect(container.querySelector('h1 .sr-only')!.textContent).toBe('Adham')
    expect(container.querySelectorAll('li')).toHaveLength(0)
    expect(stubProps(container, 'empty')[0]).toMatchObject({ collection: 'resume', className: 'print-hidden' })
  })

  it('renders contacts, PDFs, summary, timeline and skills', async () => {
    data.about.mockResolvedValue({ resumeSummary: 'Summary', cvPdfEn: '/en.pdf', cvPdfAr: '/ar.pdf' })
    data.timeline.mockResolvedValue({ experience: [entry], education: [entry] })
    data.skillGroups.mockResolvedValue([entry])
    const container = await show(resume)
    for (const href of ['mailto:a@b.c', 'https://example.test', '/en.pdf', '/ar.pdf', 'https://gh.test/a', 'https://li.test/a'])
      expect(container.querySelector(`a[href="${href}"]`), href).toBeTruthy()
    expect(container.querySelector('a[href="https://example.test"] span')!.textContent).toBe('example.test')
    for (const id of ['summary', 'resume-experience', 'resume-education', 'resume-skills'])
      expect(container.querySelector(`#${id}-heading`), id).toBeTruthy()
  })

  it('offers only the PDF that exists', async () => {
    data.about.mockResolvedValue({ resumeSummary: '', cvPdfAr: '/ar.pdf' })
    const container = await show(resume)
    expect(container.querySelector('a[href="/ar.pdf"]')).toBeTruthy()
    expect(container.querySelectorAll('a[href$=".pdf"]')).toHaveLength(1)
  })
})

describe('services', () => {
  it('shows the empty notice and always closes on the way to write', async () => {
    const container = await show(services)
    expect(stubProps(container, 'empty')[0].collection).toBe('services')
    expect(container.querySelector('#process-heading')).toBeNull()
    expect(stubProps(container, 'finale')[0]).toMatchObject({ email: 'a@b.c', promise: 'Soon' })
  })

  it('lists every offer, with prices only when the dashboard shows them, then the process', async () => {
    data.services.mockResolvedValue(Array.from({ length: 7 }, (_, id) => ({ id })))
    data.steps.mockResolvedValue([entry])
    const container = await show(services)
    const cards = stubProps(container, 'service')
    expect(cards).toHaveLength(7)
    expect(cards[0].showPrice).toBe(false)
    expect(container.querySelector('#process-heading')).toBeTruthy()
  })
})

describe('work', () => {
  const projects = ['a', 'b', 'c', 'd'].map((slug) => ({ slug, category: 'web', skills: [] }))

  it('shows the empty notice without filters', async () => {
    const container = await show(work)
    expect(stubProps(container, 'empty')[0].collection).toBe('work')
    expect(stubProps(container, 'filters')).toHaveLength(0)
  })

  it('lists projects, loading only the first (large) cover eagerly', async () => {
    data.projects.mockResolvedValue(projects)
    const cards = stubProps(await show(work), 'project')
    expect(cards.map((c) => c.eager)).toEqual([true, false, false, false])
  })

  it('opens on the ring of projects; a filter goes straight to its results', async () => {
    data.projects.mockResolvedValue(projects)
    expect(stubProps(await show(work), 'orbit')[0].items).toHaveLength(4)
    expect(stubProps(await show(filteredWork, 'en', { skill: 'nextjs' }), 'orbit')).toHaveLength(0)
    data.projects.mockResolvedValue(projects.slice(0, 2))
    expect(stubProps(await show(work), 'orbit')).toHaveLength(0)
  })

  it('offers one reset when filters match nothing, and keeps them in the header path', async () => {
    data.projects.mockResolvedValue(projects)
    const container = await show(filteredWork, 'en', { skill: 'nope' })
    expect(container.querySelector('#empty-filter-heading')).toBeTruthy()
    expect(container.querySelector('a[href="/work"]')!.textContent).toBe(MESSAGES.en.work.clearFilters)
    expect(stubProps(container, 'header')[0].path).toContain('nope')
  })
})

describe('case study', () => {
  const found = { slug: 'alpha', title: 'Alpha', summary: 'About alpha' }

  it('prerenders every slug in both locales', async () => {
    expect(await study.generateStaticParams()).toEqual([
      { locale: 'en', slug: 'alpha' },
      { locale: 'ar', slug: 'alpha' },
    ])
  })

  it('404s an unknown locale or slug', async () => {
    await expect(study.default(props('fr'))).rejects.toThrow('NEXT_NOT_FOUND')
    await expect(study.default(props('en'))).rejects.toThrow('NEXT_NOT_FOUND')
    expect(await study.generateMetadata(props('fr'))).toEqual({})
  })

  it.each(['en', 'ar'] as const)('%s: unknown slug metadata is noindex', async (locale) => {
    expect(await study.generateMetadata(props(locale))).toEqual({
      title: MESSAGES[locale].meta.notFoundTitle,
      robots: { index: false, follow: false },
    })
  })

  it('titles with the owner name when settings are there, without it otherwise', async () => {
    data.project.mockResolvedValue(found)
    const meta = await study.generateMetadata(props('en'))
    expect(meta.title).toBe('Alpha — Adham')
    expect(meta.alternates!.canonical).toBe('/en/work/alpha')
    data.settings.mockResolvedValue(null)
    expect((await study.generateMetadata(props('en'))).title).toBe('Alpha')
  })

  it('renders the study and keeps the slug on language switch', async () => {
    data.project.mockResolvedValue(found)
    const container = await show(study, 'ar')
    expect(stubProps(container, 'case')[0].study).toEqual(found)
    expect(stubProps(container, 'header')[0].path).toBe('/work/alpha')
  })

  it('shows the fallback when settings are unavailable', async () => {
    data.settings.mockResolvedValue(null)
    expect((await show(study)).querySelector('h1')!.textContent).toBe(MESSAGES.en.unavailable.title)
  })
})
