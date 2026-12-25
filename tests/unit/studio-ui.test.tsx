// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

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
