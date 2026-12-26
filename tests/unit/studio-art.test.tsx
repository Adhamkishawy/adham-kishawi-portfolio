// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import StationVista from '@/components/studio/StationVista'
import StudioHero from '@/components/studio/StudioHero'
import StudioFigure from '@/components/studio/StudioFigure'
import StudioScene from '@/components/studio/StudioScene'
import {
  StudioRoomCeilingLine,
  StudioRoomFloorBand,
  StudioRoomWainscotBand,
  StudioRoomWallLayer,
} from '@/components/studio/StudioRoomBackdrop'
import StudioRoomStage from '@/components/studio/StudioRoomStage'
import { STAGE_HTML } from '@/components/studio/StudioRoomStageHtml'
import { STATION_POSES, stationLook, type StationId } from '@/lib/studio-day'

vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-pages')).navigationMock())
vi.mock('next-intl/server', async () => (await import('./helpers/render-pages')).intlServerMock())
vi.mock('@/components/portfolio/AvailabilityBadge', async () =>
  (await import('./helpers/render-pages')).stub('availability'),
)

afterEach(cleanup)

const html = (markup: string) => {
  const host = document.createElement('div')
  host.innerHTML = markup
  return host
}

describe('room', () => {
  const layers = (
    <>
      <StudioRoomWallLayer />
      <StudioRoomWainscotBand />
      <StudioRoomFloorBand />
      <StudioRoomCeilingLine />
    </>
  )

  it('generated stage HTML matches the backdrop source for every season', () => {
    const fresh = html(renderToStaticMarkup(layers)).innerHTML
    for (const [season, markup] of Object.entries(STAGE_HTML)) {
      expect(html(markup).innerHTML, season).toBe(fresh)
    }
  })

  it('stage is decorative and click-through, with all four bands', () => {
    const { container } = render(<StudioRoomStage season="winter" />)
    const stage = container.firstChild as HTMLElement
    expect(stage.getAttribute('aria-hidden')).toBe('true')
    expect(stage.className).toContain('pointer-events-none')
    expect(Array.from(stage.children, (c) => c.getAttribute('data-room-layer'))).toEqual([
      'wall',
      'wainscot',
      'floor',
      'ceiling',
    ])
  })
})

describe('StudioScene / StudioFigure', () => {
  it('the Home scene is decorative, ltr, and complete in the server markup', () => {
    const { container } = render(<StudioScene />)
    const host = container.firstChild as HTMLElement
    expect(host.getAttribute('aria-hidden')).toBe('true')
    expect(host.querySelector('[data-scene]')!.getAttribute('dir')).toBe('ltr')
    for (const img of host.querySelectorAll('img')) expect(img.getAttribute('alt')).toBe('')
    for (const plate of ['wall', 'floor', 'bookcase', 'desk', 'chair', 'house', 'sash-left', 'sash-right'])
      expect(host.querySelector(`[data-plate="${plate}"]`), plate).toBeTruthy()
    // One Adham, waiting inside; phones can take the small art.
    expect(host.querySelectorAll('[data-figure]')).toHaveLength(1)
    expect(host.querySelector('[data-plate="house"] img')!.getAttribute('srcset')).toContain('house-sm.webp')
  })

  it('places a pose with lit masks and lazy loading only on request', () => {
    const { container, rerender } = render(<StudioFigure />)
    expect(container.querySelector('img')!.getAttribute('loading')).toBeNull()
    rerender(<StudioFigure pose={STATION_POSES.door} lazy />)
    const img = container.querySelector('img')!
    expect(img.getAttribute('src')).toBe(STATION_POSES.door.src)
    expect(img.getAttribute('loading')).toBe('lazy')
    expect((container.querySelector('.studio-figure-warm') as HTMLElement).style.maskImage).toContain(
      STATION_POSES.door.src,
    )
  })
})

describe('StationVista', () => {
  const route: StationId[] = ['monitor', 'shelf', 'board', 'frames', 'door']

  it.each(route)('%s: decorative, ltr, one vignette or a day/night pair', (station) => {
    const index = route.indexOf(station)
    const { container } = render(<StationVista station={station} index={index} route={route} />)
    const root = container.firstChild as HTMLElement
    expect(root.getAttribute('aria-hidden')).toBe('true')
    expect(root.getAttribute('dir')).toBe('ltr')
    const same =
      stationLook(index, route.length, route, false).plate ===
      stationLook(index, route.length, route, true).plate
    expect(root.querySelectorAll('.station-vignette')).toHaveLength(same ? 1 : 2)
    expect(root.querySelectorAll('.station-look-day')).toHaveLength(same ? 0 : 1)
    expect(root.querySelector(`[data-pose="${station}"]`)).toBeTruthy()
    for (const img of root.querySelectorAll('img')) expect(img.getAttribute('alt')).toBe('')
  })
})

describe('StudioHero', () => {
  const settings = {
    owner: { name: 'Adham', role: 'Developer', intro: 'Intro text' },
    availability: 'open',
    activeSeason: 'winter',
    ambientEffects: 'subtle',
  } as never

  const renderHero = async (props: Record<string, unknown> = {}) =>
    render(
      await StudioHero({
        s: settings,
        profile: null,
        locale: 'en',
        hasFeaturedProjects: true,
        ...props,
      } as never),
    )

  it('renders the name as H1, role, intro and an anchor CTA to featured work', async () => {
    const { container } = await renderHero()
    expect(container.querySelector('h1 .sr-only')!.textContent).toBe('Adham')
    expect(container.textContent).toContain('Intro text')
    expect(container.querySelector('a[href="#featured-work"]')).toBeTruthy()
    expect(container.querySelector('a[href="#contact"]')).toBeTruthy()
    for (const href of ['/services', '/about#studio-story', '/resume'])
      expect(container.querySelector(`a[href="${href}"]`), href).toBeTruthy()
    expect(container.querySelector('[data-hero-season]')!.textContent).toBeTruthy()
    // His role stands under the name until the dashboard has a headline.
    expect(container.querySelector('.hero-does')!.textContent).toBe('Developer')
  })

  it('uses dashboard copy, and links to /work without projects', async () => {
    const { container } = await renderHero({
      profile: { heroHeadline: 'Headline', primaryCtaHiring: 'Hire me', primaryCtaClient: 'Client me' },
      hasFeaturedProjects: false,
      locale: 'ar',
    })
    expect(container.querySelector('h1 .sr-only')!.textContent).toBe('Adham')
    expect(container.querySelector('.hero-does')!.textContent).toBe('Headline')
    expect(container.querySelector('a[href="/work"]')!.textContent).toContain('Hire me')
    expect(container.querySelector('a[href="#contact"]')!.textContent).toBe('Client me')
  })
})
