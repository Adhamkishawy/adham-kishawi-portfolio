// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import CaseStudyView from '@/components/portfolio/CaseStudyView'
import type { PublicCaseStudy } from '@/lib/content/projects-mapper'

import { cleanup, messages, renderServer } from './helpers/render-intl'

vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())
vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-intl')).i18nNavigationMock())

afterEach(cleanup)

const minimal: PublicCaseStudy = {
  slug: 'x',
  category: 'client',
  featured: false,
  title: 'Project X',
  summary: 's',
  outcomeHeadline: 'Faster',
  year: '',
  skills: [],
  isNda: false,
  clientOrContext: 'ACME',
  duration: '2 months',
  role: 'Lead',
  teamSize: '1',
  metrics: [],
  contextProblem: 'Problem',
  roleAndAi: 'Mine',
  decisions: [],
  outcome: 'Done',
  visuals: [],
}
const full: PublicCaseStudy = {
  ...minimal,
  year: '2025',
  isNda: true,
  skills: [{ slug: 'react', name: 'React' }],
  liveUrl: 'https://live.example',
  repoUrl: 'https://repo.example',
  metrics: [
    { value: '4.1s → 1.3s', label: 'LCP', source: 'Lighthouse' },
    { value: '2x', label: 'Speed' },
  ],
  decisions: [{ decision: 'D1', alternatives: 'Alt', rationale: 'Why1' }],
  diagram: { src: '/d.png', alt: 'Diagram' },
  hardPart: 'Hard',
  hardPartSnippet: 'const x = 1',
  hardPartSnippetCaption: 'Caption',
  learnings: 'Learned',
  visuals: [
    { kind: 'image', layout: 'mobile', src: '/m.png', alt: 'Mobile', caption: 'Cap' },
    { kind: 'image', layout: 'rtl-ltr', src: '/r.png' },
    { kind: 'video', layout: 'standard', src: '/v.mp4' },
  ],
  prev: { slug: 'p', title: 'Prev one' },
  next: { slug: 'n', title: 'Next one' },
}
const contact = { email: 'a@b.co', phone: '', whatsappUrl: '', responseTimePromise: '' }
const view = (study: PublicCaseStudy, locale: 'en' | 'ar' = 'en') =>
  renderServer(<CaseStudyView study={study} locale={locale} contact={contact} />, { locale })

/** What each ink heading is called: its one unsplit name. */
const sectionNames = () =>
  screen.getAllByRole('heading', { level: 2 }).map((h) => (h.querySelector('.sr-only') ?? h).textContent)

describe('CaseStudyView', () => {
  it.each(['en', 'ar'] as const)('renders all nine parts in order (%s)', async (locale) => {
    const t = messages[locale].caseStudy
    const { container } = await view(full, locale)
    expect(sectionNames()).toEqual([
      t.tldrHeading, t.contextHeading, t.roleHeading, t.decisionsHeading, t.hardPartHeading,
      t.outcomeHeading, t.learningsHeading, t.visualsHeading, t.ctaHeading,
    ])
    expect(screen.getByRole('heading', { level: 1, name: 'Project X' })).toBeTruthy()
    expect(screen.getByText(t.nextProject)).toBeTruthy()
    expect(screen.getByText(t.ndaLabel)).toBeTruthy()
    expect(screen.getByRole('link', { name: t.liveLink }).getAttribute('href')).toBe('https://live.example')
    expect(screen.getByRole('link', { name: t.repoLink }).getAttribute('rel')).toBe('noopener noreferrer')
    expect(screen.getByRole('link', { name: 'React' }).getAttribute('href')).toBe('/work?skill=react')
    expect(screen.getByText('Lighthouse')).toBeTruthy()
    expect(container.querySelector('pre')!.getAttribute('dir')).toBe('ltr')
    expect(screen.getByRole('img', { name: 'Diagram' }).parentElement!.getAttribute('dir')).toBe('ltr')
    expect(screen.getByRole('img', { name: 'Mobile' }).parentElement!.getAttribute('dir')).toBe('ltr')
    expect(container.querySelector('video')!.getAttribute('src')).toBe('/v.mp4')
    const nav = screen.getByRole('navigation', { name: t.moreWork })
    expect(within(nav).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/work/p', '/work/n'])
  })

  it('keeps a hyphenated word of the title whole without changing its text', async () => {
    await view({ ...minimal, title: 'Panel for a multi-tenant app' })
    const title = screen.getByRole('heading', { level: 1, name: 'Panel for a multi-tenant app' })
    expect(Array.from(title.querySelectorAll('.ink-dry'), (word) => word.textContent)).toEqual([
      'Panel', 'for', 'a', 'multi-tenant', 'app',
    ])
  })

  it('omits empty optional sections without empty headings', async () => {
    const t = messages.en.caseStudy
    const { container } = await view(minimal)
    expect(sectionNames()).toEqual([
      t.tldrHeading, t.contextHeading, t.roleHeading, t.outcomeHeading, t.ctaHeading,
    ])
    expect(screen.queryByRole('heading', { level: 3 })).toBeNull()
    expect(screen.getByText(t.clientLabel)).toBeTruthy()
    expect(screen.queryByRole('link', { name: t.liveLink })).toBeNull()
    expect(container.querySelector('img, video, pre')).toBeNull()
    // An only project: one way back and no neighbours.
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(screen.getAllByRole('link', { name: t.backToWork })).toHaveLength(1)
  })

  it('handles single-sided optional data', async () => {
    const t = messages.en.caseStudy
    const { container } = await view({
      ...minimal,
      repoUrl: 'https://repo.example',
      diagram: { src: '/d.png', alt: 'Diagram' },
      hardPartSnippet: 'x',
    })
    expect(screen.getByRole('heading', { name: t.decisionsHeading })).toBeTruthy()
    expect(container.querySelector('ol')).toBeNull()
    expect(container.querySelector('figcaption')).toBeNull()
    expect(screen.getByRole('link', { name: t.repoLink })).toBeTruthy()
  })
})

describe('CaseStudyView cover', () => {
  it('shows the painted cover large under the title, never mirrored', async () => {
    await renderServer(
      <CaseStudyView
        study={{ ...minimal, coverImage: { src: '/cover.webp', alt: 'Painted cover' } }}
        locale="ar"
        contact={{} as never}
      />,
      { locale: 'ar' },
    )
    const img = screen.getByRole('img', { name: 'Painted cover' })
    expect(img.getAttribute('src')).toBe('/cover.webp')
    expect(img.closest('[dir]')?.getAttribute('dir')).toBe('ltr')
  })

  it('shows art shared by the cover and a visual once, with its caption under the cover', async () => {
    const { container } = await renderServer(
      <CaseStudyView
        study={{
          ...minimal,
          coverImage: { src: '/cover.webp', alt: 'Painted cover' },
          visuals: [
            { kind: 'image', src: '/cover.webp', alt: 'Same art', caption: 'Painted, not a screenshot' },
            { kind: 'video', src: '/demo.mp4' },
          ],
        } as never}
        locale="en"
        contact={{} as never}
      />,
    )
    expect(container.querySelectorAll('img[src="/cover.webp"]')).toHaveLength(1)
    const cover = container.querySelector('img[fetchpriority="high"]')!
    expect(cover.closest('figure')?.querySelector('figcaption')?.textContent).toBe(
      'Painted, not a screenshot',
    )
    // The rest of the visuals still render in their own section.
    expect(container.querySelector('#case-visuals-heading')).not.toBeNull()
    expect(container.querySelector('video[src="/demo.mp4"]')).not.toBeNull()
  })

  it('drops the visuals section when the cover was its only image', async () => {
    const { container } = await renderServer(
      <CaseStudyView
        study={{
          ...minimal,
          coverImage: { src: '/cover.webp', alt: 'Painted cover' },
          visuals: [{ kind: 'image', src: '/cover.webp', alt: 'Same art' }],
        } as never}
        locale="en"
        contact={{} as never}
      />,
    )
    expect(container.querySelector('#case-visuals-heading')).toBeNull()
    expect(container.querySelectorAll('img[src="/cover.webp"]')).toHaveLength(1)
  })

  it('shows no cover frame when the project has none', async () => {
    const { container } = await renderServer(
      <CaseStudyView study={minimal} locale="en" contact={{} as never} />,
    )
    expect(container.querySelector('figure img[fetchpriority="high"]')).toBeNull()
  })
})
