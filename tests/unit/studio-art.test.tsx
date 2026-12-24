// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { preload } from 'react-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import StationVista from '@/components/studio/StationVista'
import StudioHero from '@/components/studio/StudioHero'
import StudioHeroArt, { StudioFigure } from '@/components/studio/StudioHeroArt'
import StudioPropArtwork from '@/components/studio/StudioPropArtwork'
import { PROP_ARTWORK_HTML } from '@/components/studio/StudioPropArtworkHtml'
import { StudioPropSlotSvg } from '@/components/studio/StudioPropArtworkSvg'
import StudioPropFrame from '@/components/studio/StudioPropFrame'
import {
  StudioRoomCeilingLine,
  StudioRoomFloorBand,
  StudioRoomWainscotBand,
  StudioRoomWallLayer,
} from '@/components/studio/StudioRoomBackdrop'
import StudioRoomStage from '@/components/studio/StudioRoomStage'
import { STAGE_HTML } from '@/components/studio/StudioRoomStageHtml'
import { STUDIO_PROP_SLOT_IDS, resolveStudioSlot } from '@/lib/studio-assets'
import { STATION_POSES, stationLook, type StationId } from '@/lib/studio-day'

vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-pages')).navigationMock())
vi.mock('next-intl/server', async () => (await import('./helpers/render-pages')).intlServerMock())
vi.mock('react-dom', async (original) => ({
  ...(await original<typeof import('react-dom')>()),
  preload: vi.fn(),
}))
vi.mock('@/components/studio/StudioHeroLive', () => ({ default: () => null }))
vi.mock('@/components/portfolio/AvailabilityBadge', async () =>
  (await import('./helpers/render-pages')).stub('availability'),
)

afterEach(cleanup)

const html = (markup: string) => {
  const host = document.createElement('div')
  host.innerHTML = markup
  return host
}

describe('prop artwork', () => {
  it.each(STUDIO_PROP_SLOT_IDS)('%s: generated HTML matches the SVG source', (slot) => {
    const fresh = html(renderToStaticMarkup(<StudioPropSlotSvg slot={slot} />))
    const generated = html(PROP_ARTWORK_HTML[slot])
    expect(generated.innerHTML).toBe(fresh.innerHTML)
    const svg = fresh.querySelector('svg')!
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    const [w, h] = resolveStudioSlot(slot).defaultAspectRatio.split('/').map((n) => Number(n) * 4)
    expect(svg.getAttribute('viewBox')).toBe(`0 0 ${w} ${h}`)
  })

  it('is decorative, never mirrored and hidden in print; default width or caller width', () => {
    const { container, rerender } = render(<StudioPropArtwork slot="prop-about-photo" />)
    const node = container.firstChild as HTMLElement
    expect(node.getAttribute('aria-hidden')).toBe('true')
    expect(node.getAttribute('dir')).toBe('ltr')
    expect(node.className).toBe('studio-prop-ornament print-hidden w-24')
    rerender(<StudioPropArtwork slot="prop-about-photo" className="w-40" />)
    expect(node.className).toBe('studio-prop-ornament print-hidden w-40')
  })
})

describe('StudioPropFrame', () => {
  it.each([
    [undefined, 'SECTION'],
    ['section', 'SECTION'],
    ['div', 'DIV'],
    ['article', 'ARTICLE'],
    ['li', 'LI'],
  ] as const)('as=%s renders <%s> with perch, reveal and ornament', (as, tag) => {
    const { container } = render(
      <StudioPropFrame as={as} slot="prop-faq-notebook" id="f" aria-labelledby="h" data-reveal>
        <p>body</p>
      </StudioPropFrame>,
    )
    const node = container.firstChild as HTMLElement
    expect(node.tagName).toBe(tag)
    expect(node.id).toBe('f')
    expect(node.getAttribute('aria-labelledby')).toBe('h')
    expect(node.getAttribute('data-perch')).toBe('faq-notebook')
    expect(node.hasAttribute('data-reveal')).toBe(true)
    expect(node.querySelector('[data-studio-slot="prop-faq-notebook"]')).toBeTruthy()
  })

  it('without a slot is a plain wrapper; perchId overrides the slot', () => {
    const { container, rerender } = render(<StudioPropFrame>x</StudioPropFrame>)
    const node = () => container.firstChild as HTMLElement
    expect(node().hasAttribute('data-perch')).toBe(false)
    expect(node().hasAttribute('data-reveal')).toBe(false)
    expect(node().querySelector('[data-studio-slot]')).toBeNull()
    rerender(
      <StudioPropFrame slot="prop-faq-notebook" perchId="about-photo" ornamentClassName="w-9">
        x
      </StudioPropFrame>,
    )
    expect(node().getAttribute('data-perch')).toBe('about-photo')
    expect(node().querySelector('[data-studio-slot]')!.className).toContain('w-9')
  })
})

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

describe('StudioHeroArt / StudioFigure', () => {
  it('is aria-hidden, ltr, with three plates and empty alts', () => {
    const { container } = render(<StudioHeroArt ambient="off" />)
    const art = container.firstChild as HTMLElement
    expect(art.getAttribute('aria-hidden')).toBe('true')
    expect(art.getAttribute('dir')).toBe('ltr')
    expect(art.dataset.ambient).toBe('off')
    expect(art.dataset.loops).toBe('still')
    expect(Array.from(art.querySelectorAll('img.hero-plate'), (i) => (i as HTMLElement).dataset.plate)).toEqual([
      'morning',
      'dusk',
      'night',
    ])
    for (const img of art.querySelectorAll('img')) expect(img.getAttribute('alt')).toBe('')
    expect(art.querySelectorAll('[data-typed]')).toHaveLength(4)
    expect(art.querySelectorAll('.hero-dust-mote')).toHaveLength(9)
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
    ambientEffects: 'subtle',
  } as never

  const renderHero = async (props: Record<string, unknown> = {}) =>
    render(
      await StudioHero({
        s: settings,
        profile: null,
        activeSeason: 'winter',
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
    expect(container.querySelector('[data-hero-art]')!.getAttribute('data-ambient')).toBe('on')
    expect(preload).toHaveBeenCalledTimes(3)
  })

  it('uses dashboard copy, links to /work without projects and stills art when ambient is off', async () => {
    const { container } = await renderHero({
      s: { ...(settings as object), ambientEffects: 'off' },
      profile: { heroHeadline: 'Headline', primaryCtaHiring: 'Hire me', primaryCtaClient: 'Client me' },
      hasFeaturedProjects: false,
      locale: 'ar',
    })
    expect(container.querySelector('h1 .sr-only')!.textContent).toBe('Headline')
    expect(container.querySelector('a[href="/work"]')!.textContent).toContain('Hire me')
    expect(container.querySelector('a[href="#contact"]')!.textContent).toBe('Client me')
    expect(container.querySelector('[data-hero-art]')!.getAttribute('data-ambient')).toBe('off')
    expect(container.querySelector('[data-hero-art]')!.getAttribute('dir')).toBe('ltr')
  })
})
