// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import FeaturedWorkCarousel from '@/components/studio/FeaturedWorkCarousel'
import FramesExperience from '@/components/studio/FramesExperience'
import HeroRoleUnderline from '@/components/studio/HeroRoleUnderline'
import HomeProcessRow from '@/components/studio/HomeProcessRow'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import SplitWords from '@/components/studio/SplitWords'
import StoryTeaserBand from '@/components/studio/StoryTeaserBand'
import type { PublicProjectCard } from '@/lib/content/projects-mapper'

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

const carousel = (projects: PublicProjectCard[], isRtl = false) =>
  render(
    <FeaturedWorkCarousel
      projects={projects}
      exploreLabel="Explore"
      prevLabel="Prev"
      nextLabel="Next"
      categories={{ web: 'Web apps' }}
      isRtl={isRtl}
    />,
  )

const centre = () =>
  screen.getAllByRole('article').findIndex((a) => a.style.zIndex === '30')
const four = [project('one'), project('two'), project('three'), project('four')]

describe('FeaturedWorkCarousel', () => {
  it('renders nothing with no projects', () => {
    expect(carousel([]).container.innerHTML).toBe('')
  })

  it('has no controls for a single project', () => {
    carousel([project('one')])
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByRole('link', { name: 'Explore' }).getAttribute('href')).toBe('/work/one')
  })

  it('keeps only the centre card in the tab order and shows two skills', () => {
    carousel(four)
    const [first, second] = screen.getAllByRole('article')
    expect(within(first!).getByRole('link', { name: 'Title one' }).getAttribute('tabindex')).toBe('0')
    expect(within(second!).getByRole('link', { name: 'Title two' }).getAttribute('tabindex')).toBe('-1')
    expect(screen.getAllByRole('link', { name: 'Explore' })).toHaveLength(1)
    expect(within(first!).queryByText('Third')).toBeNull()
    expect(within(first!).getByText('Web apps')).toBeTruthy()
  })

  it('falls back to the raw category, summary, and renders cover and metric', () => {
    carousel([
      project('one', {
        category: 'unknown' as never,
        outcomeHeadline: 'Outcome!',
        year: undefined as never,
        coverImage: { src: '/c.png', alt: 'cover alt' } as never,
        primaryMetric: { value: '40%', label: 'faster' } as never,
      }),
      project('two'),
    ])
    expect(screen.getByText('unknown')).toBeTruthy()
    expect(screen.getByText('Outcome!')).toBeTruthy()
    expect(screen.getByText('Summary two')).toBeTruthy()
    const img = screen.getByAltText('cover alt')
    expect(img.parentElement!.getAttribute('dir')).toBe('ltr')
    expect(screen.getByText('faster')).toBeTruthy()
  })

  it('moves with buttons, dots and card clicks, wrapping around', () => {
    carousel(four)
    expect(centre()).toBe(0)
    fireEvent.click(screen.getByRole('button', { name: 'Prev' }))
    expect(centre()).toBe(3)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(centre()).toBe(0)
    fireEvent.click(screen.getByRole('button', { name: 'Title three' }))
    expect(centre()).toBe(2)
    expect(screen.getByRole('button', { name: 'Title three' }).getAttribute('aria-current')).toBe('true')
    fireEvent.click(screen.getAllByRole('article')[1]!)
    expect(centre()).toBe(1)
    fireEvent.click(screen.getAllByRole('article')[1]!)
    expect(centre()).toBe(1)
  })

  it('maps arrow keys by reading direction', () => {
    carousel(four)
    const region = screen.getByRole('region')
    fireEvent.keyDown(region, { key: 'ArrowRight' })
    expect(centre()).toBe(1)
    fireEvent.keyDown(region, { key: 'ArrowLeft' })
    fireEvent.keyDown(region, { key: 'a' })
    expect(centre()).toBe(0)
    cleanup()
    carousel(four, true)
    fireEvent.keyDown(screen.getByRole('region'), { key: 'ArrowLeft' })
    expect(centre()).toBe(1)
    fireEvent.keyDown(screen.getByRole('region'), { key: 'ArrowRight' })
    expect(centre()).toBe(0)
  })

  it('mirrors the fan offsets in RTL', () => {
    carousel(four)
    const ltr = screen.getAllByRole('article').map((a) => Number(a.dataset.revealFan))
    cleanup()
    carousel(four, true)
    const rtl = screen.getAllByRole('article').map((a) => Number(a.dataset.revealFan))
    expect(rtl).toEqual(ltr.map((v) => (v === 0 ? 0 : -v)))
  })

  it('RTL: the button labelled "Next" goes to the next project', () => {
    carousel(four, true)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(centre()).toBe(1)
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
        story={{ kicker: 'Kicker', heading: 'Story', ctaLabel: 'Read' }}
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

  it('renders an ordered list labelled by the heading, capping columns at 5', () => {
    render(<HomeProcessRow steps={steps(7)} heading="How" locale="en" />)
    const list = screen.getByRole('list', { name: 'How' })
    expect(list.tagName).toBe('OL')
    expect(list.className).toContain('lg:grid-cols-5')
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

  it('HeroRoleUnderline draws a decorative, unfocusable stroke', () => {
    const { container, rerender } = render(<HeroRoleUnderline text="Role" />)
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('focusable')).toBe('false')
    expect((container.firstChild as HTMLElement).className).toBe('relative')
    rerender(<HeroRoleUnderline text="Role" className="x" />)
    expect((container.firstChild as HTMLElement).className).toBe('relative x')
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
