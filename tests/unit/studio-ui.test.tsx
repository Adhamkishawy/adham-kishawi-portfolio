// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import InkFilters, { InkFiltersLater } from '@/components/studio/InkFilters'
import InkWords from '@/components/studio/InkWords'
import PageTitle from '@/components/studio/PageTitle'
import RouteViewTransition from '@/components/studio/RouteViewTransition'
import StoryTeaserBand from '@/components/studio/StoryTeaserBand'

vi.mock('next-intl/server', async () => (await import('./helpers/render-pages')).intlServerMock())
vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-pages')).navigationMock())

afterEach(cleanup)

describe('small text pieces', () => {
  it('PageTitle is the one h1, in ink from the first paint', () => {
    const container = document.createElement('div')
    container.innerHTML = renderToStaticMarkup(<PageTitle title="My work" />)
    expect(container.querySelectorAll('h1')).toHaveLength(1)
    expect(container.querySelector('h1')!.textContent).toContain('My work')
    expect(container.querySelector('h1 [data-ink]')!.getAttribute('data-ink')).toBe('opening')
    expect(container.querySelector('#ink-soak-0')).toBeTruthy()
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
    const { container } = render(
      <>
        <InkFilters />
        <InkFiltersLater />
      </>,
    )
    for (const svg of container.querySelectorAll('svg')) expect(svg.getAttribute('aria-hidden')).toBe('true')
    for (const id of ['ink-soak-0', 'ink-soak-3', 'ink-head-0-0', 'ink-head-1-3', 'ink-wet', 'ink-wet-head']) expect(container.querySelector(`#${id}`), id).toBeTruthy()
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
