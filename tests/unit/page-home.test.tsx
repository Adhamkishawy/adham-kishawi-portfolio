// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import HomePage from '@/app/(frontend)/[locale]/page'

import { stubProps } from './helpers/render-pages'

const data = vi.hoisted(() => ({
  settings: vi.fn(),
  about: vi.fn(),
  featured: vi.fn(),
  projects: vi.fn(),
  services: vi.fn(),
  steps: vi.fn(),
  skills: vi.fn(),
  books: vi.fn(),
  timeline: vi.fn(),
  jsonLd: vi.fn(),
}))

vi.mock('next-intl/server', async () => (await import('./helpers/render-pages')).intlServerMock())
vi.mock('next/navigation', async () => (await import('./helpers/render-pages')).nextNavigationMock())
vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-pages')).navigationMock())
vi.mock('@/lib/settings', () => ({ getPublicSettingsSafe: data.settings }))
vi.mock('@/lib/content/about', () => ({ getPublicAboutProfileSafe: data.about }))
vi.mock('@/lib/content/projects', () => ({
  getFeaturedProjectsSafe: data.featured,
  getPublishedProjectsSafe: data.projects,
}))
vi.mock('@/lib/content/services', () => ({
  getHomeServicesSafe: data.services,
  getPublishedProcessStepsSafe: data.steps,
}))
vi.mock('@/lib/content/skills', () => ({ getPublishedSkillGroupsSafe: data.skills }))
vi.mock('@/lib/content/books', () => ({ getPublishedBooksSafe: data.books }))
vi.mock('@/lib/content/timeline', () => ({ getPublishedTimelineSafe: data.timeline }))
vi.mock('@/lib/structured-data', () => ({
  buildHomeJsonLd: data.jsonLd,
  jsonLdScript: (v: unknown) => JSON.stringify(v),
}))

const { stubbed } = vi.hoisted(() => ({
  stubbed: async (name: string) => (await import('./helpers/render-pages')).stub(name),
}))
vi.mock('@/components/SiteHeader', () => stubbed('header'))
vi.mock('@/components/SiteFooter', () => stubbed('footer'))
vi.mock('@/components/CairoClock', () => stubbed('clock'))
vi.mock('@/components/contact/CopyEmailButton', () => stubbed('copy'))
vi.mock('@/components/studio/ProjectMonitor', () => stubbed('monitor'))
vi.mock('@/components/studio/ServiceBoard', () => stubbed('board'))
vi.mock('@/components/studio/HomeBookcase', () => stubbed('bookcase'))
vi.mock('@/components/studio/StudioScene', () => stubbed('scene'))
vi.mock('@/components/studio/StationVista', () => stubbed('vista'))
vi.mock('@/components/studio/StudioDayLoader', () => stubbed('loader'))
vi.mock('@/components/studio/StudioHero', () => stubbed('hero'))

const settings = {
  owner: { name: 'Adham', role: 'Dev', intro: 'Intro' },
  contact: { email: 'a@b.c', responseTimePromise: 'Soon' },
  social: {},
  activeSeason: 'winter',
  ambientEffects: 'subtle',
  showServicePrices: true,
}

const run = async (locale = 'en') => render(await HomePage({ params: Promise.resolve({ locale }) }))

beforeEach(() => {
  data.settings.mockResolvedValue(settings)
  data.about.mockResolvedValue(null)
  data.featured.mockResolvedValue([{ slug: 'p', category: 'web', summary: 'What it did', skills: [{ slug: 'react', name: 'React' }] }])
  data.projects.mockResolvedValue(['a', 'b', 'c'].map((slug) => ({ slug, title: slug, year: '2026', skills: [] })))
  data.services.mockResolvedValue([{ id: 1, title: 'Site', deliverables: [], startingPrice: 'From $1' }])
  data.steps.mockResolvedValue([{ stepNumber: 1, title: 'Talk', description: 'd' }])
  data.skills.mockResolvedValue([{ slug: 'front', name: 'Front', skills: [{ slug: 'react', name: 'React' }] }])
  data.books.mockResolvedValue([{ id: 'b', title: 'Utopia', author: 'T', spineColor: 'navy', favorite: false }])
  data.timeline.mockResolvedValue({
    experience: [{ id: 1, title: 'Dev', organization: 'Acme', timeframe: '2020', highlights: ['Shipped'] }],
    education: [],
  })
  data.jsonLd.mockReturnValue({ '@type': 'Person' })
})
afterEach(cleanup)

describe('Home page', () => {
  it('404s an unknown locale', async () => {
    await expect(run('fr')).rejects.toThrow('NEXT_NOT_FOUND')
    expect(data.settings).not.toHaveBeenCalledWith('fr')
  })

  it('shows the localized fallback when settings are unavailable', async () => {
    data.settings.mockResolvedValue(null)
    const { container } = await run('ar')
    expect(container.querySelector('main h1')!.textContent).toBe(
      (await import('../../messages/ar.json')).default.unavailable.title,
    )
    expect(container.querySelector('[data-stub="header"]')).toBeNull()
  })

  it('renders every station in room order with matching sections', async () => {
    const { container } = await run()
    expect(stubProps(container, 'loader')[0].route).toEqual(['monitor', 'shelf', 'board', 'frames', 'door'])
    expect(stubProps(container, 'vista').map((p) => p.station)).toEqual([
      'monitor',
      'shelf',
      'board',
      'frames',
      'door',
    ])
    for (const id of ['featured-work', 'skills', 'services', 'experience', 'contact'])
      expect(container.querySelector(`#${id}`), id).toBeTruthy()
    expect(container.querySelector('script[type="application/ld+json"]')!.innerHTML).toContain('Person')
    expect(container.querySelector('a[href="mailto:a@b.c"]')).toBeTruthy()
    expect(stubProps(container, 'monitor')[0].all).toMatchObject({ href: '/work', label: expect.stringContaining('3') })
    expect(stubProps(container, 'monitor')[0].projects[0]).toMatchObject({ slug: 'p', line: 'What it did' })
    // The price shows because the dashboard's switch is on in these settings.
    expect(stubProps(container, 'board')[0].offers[0]).toMatchObject({ title: 'Site', price: 'From $1' })
    expect(stubProps(container, 'board')[0].steps).toHaveLength(1)
    const bookcase = stubProps(container, 'bookcase')[0]
    expect(bookcase.shelves[0].volumes[0]).toMatchObject({ id: 'react', demo: 'state' })
    expect(bookcase.books[0].title).toBe('Utopia')
    expect(bookcase.projects).toHaveLength(3)
  })

  it('leaves empty sections out of the page and the camera route', async () => {
    data.featured.mockResolvedValue([])
    data.services.mockResolvedValue([])
    data.skills.mockResolvedValue([])
    data.timeline.mockResolvedValue({ experience: [], education: [] })
    data.jsonLd.mockReturnValue(null)
    data.settings.mockResolvedValue({ ...settings, contact: { responseTimePromise: 'Soon' } })
    const { container } = await run('ar')
    expect(stubProps(container, 'loader')[0].route).toEqual(['frames', 'door'])
    for (const id of ['featured-work', 'skills', 'services', 'experience'])
      expect(container.querySelector(`#${id}`), id).toBeNull()
    expect(container.querySelector('#studio-story-teaser')!.getAttribute('data-station')).toBe('frames')
    expect(container.querySelector('script[type="application/ld+json"]')).toBeNull()
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull()
    expect(stubProps(container, 'hero')[0].hasFeaturedProjects).toBe(false)
  })
})
