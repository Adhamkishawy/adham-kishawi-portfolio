// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import FeaturedWork from '@/components/studio/FeaturedWork'
import FramesExperience from '@/components/studio/FramesExperience'
import HomeProcessRow from '@/components/studio/HomeProcessRow'
import HomeServices from '@/components/studio/HomeServices'
import HomeSkills from '@/components/studio/HomeSkills'
import InkFilters from '@/components/studio/InkFilters'
import InkWords from '@/components/studio/InkWords'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import SplitWords from '@/components/studio/SplitWords'
import StoryTeaserBand from '@/components/studio/StoryTeaserBand'
import type { PublicServiceOffer } from '@/lib/content/content-mappers'
import type { PublicProjectCard } from '@/lib/content/projects-mapper'

vi.mock('next-intl/server', async () => (await import('./helpers/render-pages')).intlServerMock())
vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-pages')).navigationMock())

afterEach(cleanup)

const project = (slug: string, extra: Partial<PublicProjectCard> = {}) =>
  ({
    slug,
    title: `Title ${slug}`,
    category: 'web',
    year: '2025',
    summary: `Summary ${slug}`,
    outcomeHeadline: '',
    coverImage: null,
    primaryMetric: null,
    skills: [
      { slug: 'a', name: 'React' },
      { slug: 'b', name: 'Node' },
      { slug: 'c', name: 'Third' },
    ],
    ...extra,
  }) as unknown as PublicProjectCard

const featured = (projects: PublicProjectCard[]) =>
  render(
    <FeaturedWork projects={projects} exploreLabel="Explore" categories={{ web: 'Web apps' }} />,
  )

describe('FeaturedWork', () => {
  it('renders nothing with no projects', () => {
    expect(featured([]).container.innerHTML).toBe('')
  })

  it('puts every project on the page in order, with one link each', () => {
    featured([project('one'), project('two'), project('three')])
    const prints = screen.getAllByRole('article')
    expect(prints).toHaveLength(3)
    expect(prints.map((p) => within(p).getAllByRole('link').map((a) => a.getAttribute('href')))).toEqual([
      ['/work/one'],
      ['/work/two'],
      ['/work/three'],
    ])
    expect(within(prints[0]!).getByRole('link', { name: 'Title one' })).toBeTruthy()
    expect(within(prints[0]!).getByText('Web apps')).toBeTruthy()
    // The visible "Explore" repeats the title link, so it is hidden from assistive tech.
    expect(within(prints[0]!).getByText('Explore').getAttribute('aria-hidden')).toBe('true')
  })

  it('shows the cover (never mirrored, read by the painted monitor), outcome and metric', () => {
    featured([
      project('one', {
        outcomeHeadline: 'Outcome!',
        coverImage: { src: '/c.png', alt: 'cover alt' } as never,
        primaryMetric: { value: '40%', label: 'faster' } as never,
      }),
    ])
    const img = screen.getByAltText('cover alt')
    expect(img.hasAttribute('data-project-cover')).toBe(true)
    expect(img.parentElement!.getAttribute('dir')).toBe('ltr')
    expect(screen.getByText('Outcome!')).toBeTruthy()
    expect(screen.queryByText('Summary one')).toBeNull()
    expect(screen.getByText('40%')).toBeTruthy()
    expect(screen.getByText(/faster/)).toBeTruthy()
  })

  it('falls back to the raw category and the summary, and leaves out what is missing', () => {
    const { container } = featured([
      project('one', { category: 'unknown' as never, year: undefined as never }),
    ])
    expect(screen.getByText('unknown')).toBeTruthy()
    expect(screen.getByText('Summary one')).toBeTruthy()
    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).not.toContain('2025')
  })
})

describe('HomeSkills', () => {
  it('groups the skills and links each one to its work', () => {
    render(
      <HomeSkills
        groups={
          [
            { slug: 'fe', name: 'Frontend', skills: [{ slug: 'react', name: 'React' }] },
            { slug: 'be', name: 'Backend', skills: [{ slug: 'node', name: 'Node.js' }] },
          ] as never
        }
      />,
    )
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Frontend',
      'Backend',
    ])
    expect(screen.getByRole('link', { name: 'React' }).getAttribute('href')).toBe('/work?skill=react')
    expect(screen.getByRole('link', { name: 'Node.js' }).getAttribute('href')).toBe('/work?skill=node')
  })
})

describe('HomeServices', () => {
  const offer = (id: number, extra: Partial<PublicServiceOffer> = {}) =>
    ({
      id,
      title: `Offer ${id}`,
      summary: `About ${id}`,
      deliverables: ['One', 'Two'],
      timelineEstimate: '2–4 weeks',
      startingPrice: 'From $500',
      ...extra,
    }) as unknown as PublicServiceOffer
  const show = async (services: PublicServiceOffer[], showPrice?: boolean) =>
    render(await HomeServices({ services, locale: 'en', showPrice })).container

  it('is a native one-at-a-time list with the first offer open', async () => {
    const container = await show([offer(1), offer(2)])
    const offers = Array.from(container.querySelectorAll('details'))
    expect(offers.map((d) => d.open)).toEqual([true, false])
    expect(new Set(offers.map((d) => d.getAttribute('name')))).toEqual(new Set(['home-services']))
    expect(offers[1]!.querySelector('summary h3')!.textContent).toBe('Offer 2')
    expect(within(offers[0]!).getAllByRole('listitem')).toHaveLength(2)
    expect(offers[0]!.textContent).toContain('2–4 weeks')
  })

  it('shows prices only when the dashboard says so', async () => {
    expect((await show([offer(1)])).querySelector('[data-service-price]')).toBeNull()
    cleanup()
    expect((await show([offer(1)], true)).querySelector('[data-service-price]')!.textContent).toContain('500')
  })

  it('leaves out empty deliverables and timeline', async () => {
    const container = await show([offer(1, { deliverables: [], timelineEstimate: '' } as never)])
    expect(container.querySelector('details ul')).toBeNull()
    expect(container.querySelectorAll('details p')).toHaveLength(1)
  })
})

describe('FramesExperience', () => {
  it('lists entries with a readable separator and links to the story', () => {
    const { container } = render(
      <FramesExperience
        entries={[
          { id: 1, title: 'Dev', organization: 'Acme', timeframe: '2020', line: 'Built things' },
          { id: 2, title: 'Lead', organization: 'Beta', timeframe: '2022', line: '' },
        ] as never}
        heading="My experience"
        fullStoryLabel="Full story"
        story={{ heading: 'Story', ctaLabel: 'Read' }}
      />,
    )
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('Built things')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Full story' }).getAttribute('href')).toBe('/about')
    expect(screen.getByRole('link', { name: /Story/ }).getAttribute('href')).toBe('/about#studio-story')
    const art = container.querySelector('a[href="/about#studio-story"] [aria-hidden="true"][dir="ltr"]')
    expect(art!.querySelectorAll('img[alt=""]')).toHaveLength(2)
    expect(container.querySelector('#experience')!.getAttribute('data-station')).toBe('frames')
  })
})

describe('HomeProcessRow', () => {
  const steps = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ stepNumber: i + 1, title: `S${i + 1}`, description: 'd' }))

  it('renders nothing with no steps', () => {
    expect(render(<HomeProcessRow steps={[]} heading="H" locale="en" />).container.innerHTML).toBe('')
  })

  it('renders an ordered list labelled by the heading', () => {
    render(<HomeProcessRow steps={steps(7)} heading="How" locale="en" />)
    const list = screen.getByRole('list', { name: 'How' })
    expect(list.tagName).toBe('OL')
    expect(within(list).getAllByRole('listitem')).toHaveLength(7)
  })

  it('uses Arabic digits in Arabic', () => {
    const { container } = render(<HomeProcessRow steps={steps(2)} heading="كيف" locale="ar" />)
    expect(container.querySelector('li span')!.textContent).toBe('١')
  })
})

describe('small text pieces', () => {
  it('SplitWords keeps one accessible string and hides the per-word copy', () => {
    const { container } = render(<SplitWords text="  Web developer   building " />)
    expect(container.querySelector('.sr-only')!.textContent).toBe('  Web developer   building ')
    const hidden = container.querySelector('[data-split-words]')!
    expect(hidden.getAttribute('aria-hidden')).toBe('true')
    expect(Array.from(hidden.querySelectorAll('.split-word'), (w) => w.textContent)).toEqual([
      'Web',
      'developer',
      'building',
    ])
    expect(hidden.textContent).toBe('Web developer building')
  })

  it('InkWords keeps one unsplit name and hides the drawn words', () => {
    const { container } = render(
      <h1>
        <InkWords text="أدهم قيشاوي" />
      </h1>,
    )
    expect(screen.getByRole('heading', { name: 'أدهم قيشاوي' })).toBeTruthy()
    const drawn = container.querySelector('[data-ink]')!
    expect(drawn.getAttribute('aria-hidden')).toBe('true')
    // Whole words only: Arabic letters stay joined.
    expect(Array.from(drawn.querySelectorAll('.ink-dry'), (w) => w.textContent)).toEqual(['أدهم', 'قيشاوي'])
  })

  it('InkFilters is decorative and holds every filter the styles ask for', () => {
    const { container } = render(<InkFilters />)
    expect(container.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    for (const id of ['ink-soak-0', 'ink-soak-1', 'ink-wet']) expect(container.querySelector(`#${id}`), id).toBeTruthy()
  })

  it('StoryTeaserBand links to the comic and hides the panels', () => {
    const { container } = render(
      <StoryTeaserBand station="frames" kicker="K" heading="A heading" body="Body" ctaLabel="Go" />,
    )
    expect(screen.getByRole('link', { name: 'Go' }).getAttribute('href')).toBe('/about#studio-story')
    const art = container.querySelector('[dir="ltr"][aria-hidden="true"]')!
    expect(art.querySelectorAll('img[alt=""]')).toHaveLength(3)
    expect(container.querySelector('section')!.getAttribute('data-station')).toBe('frames')
  })

  it('RouteViewTransition keeps its children', () => {
    render(
      <RouteViewTransition>
        <main>content</main>
      </RouteViewTransition>,
    )
    expect(screen.getByRole('main').textContent).toBe('content')
  })
})
