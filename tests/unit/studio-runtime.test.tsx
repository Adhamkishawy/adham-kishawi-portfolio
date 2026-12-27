// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startLenis, startStage } from '@/components/studio/studio-day-runtime'
import StudioScene from '@/components/studio/StudioScene'
import type { StationId } from '@/lib/studio-day'

import { installBrowserFakes } from './helpers/studio-dom'

type TriggerOptions = {
  onUpdate: () => void
  onRefresh: () => void
  onToggle: (self: { isActive: boolean }) => void
}

const fake = vi.hoisted(() => {
  const state = {
    trigger: undefined as unknown,
    quickUpdate: () => {},
    proxy: { p: 0 },
    active: true,
    lenis: [] as Array<Record<string, ReturnType<typeof vi.fn>> & { options: unknown }>,
  }
  const kill = { trigger: vi.fn(), tween: vi.fn(), pause: vi.fn() }
  const gsap = {
    registerPlugin: vi.fn(),
    ticker: { add: vi.fn(), remove: vi.fn(), lagSmoothing: vi.fn() },
    quickTo: vi.fn((proxy: { p: number }, _prop: string, options: { onUpdate: () => void }) => {
      state.proxy = proxy
      state.quickUpdate = options.onUpdate
      // Arrives at once, like a finished tween.
      const follow = (value: number) => {
        proxy.p = value
        options.onUpdate()
      }
      follow.tween = { pause: kill.pause, kill: kill.tween }
      return follow
    }),
  }
  const ScrollTrigger = {
    update: vi.fn(),
    refresh: vi.fn(),
    create: vi.fn((options: unknown) => {
      state.trigger = options
      return { isActive: state.active, kill: kill.trigger }
    }),
  }
  class Lenis {
    on = vi.fn()
    off = vi.fn()
    raf = vi.fn()
    destroy = vi.fn()
    constructor(public options: unknown) {
      state.lenis.push(this as never)
    }
  }
  return { state, kill, gsap, ScrollTrigger, Lenis }
})

vi.mock('gsap', () => ({ gsap: fake.gsap }))
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: fake.ScrollTrigger }))
vi.mock('lenis', () => ({ default: fake.Lenis }))

const stops: Array<() => void> = []
async function stage(host: HTMLElement, route: readonly StationId[]) {
  const stop = await startStage(host, route)
  stops.push(stop)
  return stop
}

const ROUTE: StationId[] = ['monitor', 'shelf', 'board', 'frames', 'door']
const root = document.documentElement
let env: ReturnType<typeof installBrowserFakes>
const trigger = () => fake.state.trigger as TriggerOptions

function setView(width: number, height = 800) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height })
}
const scrollTo = (y: number) => Object.defineProperty(window, 'scrollY', { configurable: true, value: y })

/** The server's scene, the hero and the stations; vista i sits at 4000 + i * 1000 px. */
function page({ route = ROUTE } = {}) {
  const vistas = route.map((id) => `<div data-station-vista="${id}"></div>`).join('')
  document.body.innerHTML = `<div data-studio-film>${renderToStaticMarkup(<StudioScene />)}
    <section data-studio-hero><div data-hero-copy><a href="#x">x</a></div><div data-hero-welcome></div></section>
    <div data-studio-day><img data-project-cover src="/a.webp"><img data-project-cover src="/b.webp">${vistas}</div></div>`
  const at = (selector: string, top: number, height: number) => {
    document.querySelector<HTMLElement>(selector)!.getBoundingClientRect = () =>
      ({ top: top - window.scrollY, bottom: top + height - window.scrollY, height }) as DOMRect
  }
  at('[data-hero-welcome]', 2400, 800)
  route.forEach((id, i) => at(`[data-station-vista="${id}"]`, 4000 + i * 1000, 400))
  return document.querySelector<HTMLElement>('[data-studio-stage-host]')!
}

const $$ = (s: string) => Array.from(document.querySelectorAll<HTMLElement>(s))
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
const stageView = () => $('[data-scene]')
const pose = (id: string) => $(`[data-scene-room] [data-pose="${id}"]`)
const light = (id: string) => Number($(`[data-light="${id}"]`).style.opacity)
/** Camera z of the scene, from the world's transform. */
const depth = () => Number(/,(-?[\d.]+)px\)$/.exec($('[data-scene-room]').style.transform)![1])
/** One frame of the page's loop: the tick startStage put on the GSAP ticker. */
const frame = () => {
  const ticks = fake.gsap.ticker.add.mock.calls
  ;(ticks[ticks.length - 1]![0] as (time: number, delta: number) => void)(0, 16)
}
const go = (y: number) => {
  scrollTo(y)
  trigger().onUpdate()
  frame()
}

beforeEach(() => {
  vi.clearAllMocks()
  fake.state.active = true
  fake.state.lenis.length = 0
  env = installBrowserFakes()
  HTMLImageElement.prototype.decode = vi.fn(async () => {})
  setView(1280)
  scrollTo(0)
})

afterEach(() => {
  // Stopping twice is harmless; it keeps a failed test's observers from outliving its fakes.
  for (const stop of stops.splice(0)) stop()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  document.body.innerHTML = ''
  root.className = ''
  for (const key of Object.keys(root.dataset)) delete root.dataset[key]
})

describe('startLenis', () => {
  it('drives Lenis from the GSAP ticker and restores everything on stop', async () => {
    const stop = await startLenis()
    const lenis = fake.state.lenis[0]!
    expect(lenis.options).toMatchObject({ autoRaf: false, smoothWheel: true, syncTouch: false })
    const [event, update] = lenis.on!.mock.calls[0]!
    expect(event).toBe('scroll')
    ;(update as () => void)()
    expect(fake.ScrollTrigger.update).toHaveBeenCalled()
    const tick = fake.gsap.ticker.add.mock.calls[0]![0] as (t: number) => void
    tick(2)
    expect(lenis.raf).toHaveBeenCalledWith(2000)
    expect(fake.gsap.ticker.lagSmoothing).toHaveBeenLastCalledWith(0)

    stop()
    expect(fake.gsap.ticker.remove).toHaveBeenCalledWith(tick)
    expect(lenis.off).toHaveBeenCalledWith('scroll', update)
    expect(lenis.destroy).toHaveBeenCalled()
    expect(fake.gsap.ticker.lagSmoothing).toHaveBeenLastCalledWith(500, 33)
  })
})

describe('startStage', () => {
  it('does nothing for an empty route or without the scene', async () => {
    const host = page()
    ;(await stage(host, []))()
    ;(await stage(document.createElement('div'), ROUTE))()
    expect(fake.ScrollTrigger.create).not.toHaveBeenCalled()
  })

  it('takes over the decorative, never-mirrored scene and requests only the welcome pose', async () => {
    const stop = await stage(page(), ROUTE)
    expect(stageView().dir).toBe('ltr')
    for (const img of stageView().querySelectorAll('img')) expect(img.alt).toBe('')
    expect(root.dataset.studioStage).toBe('live')
    expect(root.dataset.studioFigure).toBe('on')
    expect(pose('desk').querySelector('img')).toBeTruthy()
    expect(pose('door').querySelector('img')).toBeNull()
    expect(light('dawn')).toBeCloseTo(0.72)
    expect($('[data-hero-copy]').style.transform).toBe('none')
    stop()
  })

  it('goes in through the window: sashes open, the copy leaves with the wall, morning comes', async () => {
    const stop = await stage(page(), ROUTE)
    const outside = depth()
    go(700)
    expect(depth()).toBeGreaterThan(outside)
    expect(Number($('.scene-sash').style.getPropertyValue('--open'))).toBeGreaterThan(0)
    expect($('[data-hero-copy]').style.transform).toContain('scale(')
    go(1700)
    expect($('[data-scene-stage="street"]').style.visibility).toBe('hidden')
    expect(Number($('[data-hero-copy]').style.opacity)).toBe(0)
    expect($('[data-hero-copy]').style.pointerEvents).toBe('none')
    go(2400)
    expect(light('dawn')).toBe(0)
    expect(pose('desk').dataset.shown).toBe('1')
    stop()
  })

  it('travels with scroll, hydrates poses once and publishes the figure', async () => {
    const stop = await stage(page(), ROUTE)
    go(4800)
    go(4800)
    expect(pose('door').querySelectorAll('img')).toHaveLength(1)
    // He changes places only once the next pose can paint.
    expect(pose('shelf').dataset.shown).toBe('0')
    pose('shelf').querySelector('img')!.dispatchEvent(new Event('load'))
    frame()
    expect(pose('shelf').dataset.shown).toBe('1')
    expect(pose('desk').dataset.shown).toBe('0')
    expect(root.dataset.studioFigure).toBe('on')

    trigger().onToggle({ isActive: false })
    expect(stageView().style.visibility).toBe('hidden')
    expect(root.dataset.studioFigure).toBe('off')
    trigger().onToggle({ isActive: true })
    frame()
    expect(stageView().style.visibility).toBe('visible')
    expect(root.dataset.studioFigure).toBe('on')
    stop()
  })

  it('shows the project being read on his monitor', async () => {
    const stop = await stage(page(), ROUTE)
    const screen = $('[data-scene-screen]')
    go(3800)
    expect(screen.dataset.on).toBe('1')
    expect(screen.querySelectorAll('img')).toHaveLength(2)
    expect(screen.querySelectorAll('img[data-on="1"]')).toHaveLength(1)
    stop()
    expect(screen.querySelectorAll('img')).toHaveLength(0)
  })

  it('on a phone the camera steps closer between the door and the end of the page', async () => {
    setView(390, 844)
    const stop = await stage(page(), ROUTE)
    // The page ends 1 100 px after the door's vista (8000–8400).
    const body = vi
      .spyOn(document.body, 'getBoundingClientRect')
      .mockImplementation(() => ({ bottom: 8950 - window.scrollY }) as DOMRect)
    scrollTo(7778)
    trigger().onRefresh()
    const atTheDoor = depth()
    go(8950 - 844)
    expect(depth()).toBeGreaterThan(atTheDoor)
    body.mockRestore()
    stop()
  })

  it('comes in on an object until the page rests on it, then steps back', async () => {
    const host = page()
    const day = $('[data-studio-day]')
    day.insertAdjacentHTML(
      'beforeend',
      '<section data-station="board" data-room-object="board"><h2>Services</h2><div data-room-anchor><a href="#x">note</a></div></section>',
    )
    const section = $('[data-room-object]')
    const anchor = $('[data-room-anchor]')
    const place = (node: HTMLElement, top: number, height: number) => {
      node.getBoundingClientRect = () =>
        ({ left: 100, width: 1000, top: top - window.scrollY, height, bottom: top + height - window.scrollY }) as DOMRect
    }
    // The board's vista is at 6000–6400; its section follows it.
    place(section, 6450, 600)
    place(anchor, 6550, 500)
    const stop = await stage(host, ROUTE)
    const painted = $('[data-stand-in="board"]')
    const scrolled = vi.fn()
    vi.stubGlobal('scrollTo', scrolled)

    // At the station he still stands there and the painting shows the board.
    go(5800)
    expect(Number(section.style.opacity)).toBe(0)
    expect(section.style.pointerEvents).toBe('none')
    expect(Number(painted.style.opacity)).toBe(1)
    const far = depth()

    // Focus inside it from afar brings the page to it.
    $('[data-room-anchor] a').dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    expect(scrolled).toHaveBeenCalledWith({ top: 6450 - 104 })

    // On the way it is shifted onto its painted place.
    go(6250)
    expect(section.style.transform).toContain('scale(')

    // At rest: no transform at all, the painted one is gone, and so is he.
    go(6350)
    expect(section.style.transform).toBe('')
    expect(section.style.opacity).toBe('')
    expect(section.style.pointerEvents).toBe('')
    expect(Number(painted.style.opacity)).toBe(0)
    expect(depth()).toBeGreaterThan(far)
    expect(document.querySelectorAll('[data-scene-room] [data-shown="1"]')).toHaveLength(0)
    // The small companion may come while the visitor reads.
    expect(root.dataset.studioFigure).toBe('off')

    // The page scrolls on: the camera pans with it, still without a transform.
    const at = $('[data-scene-room]').style.transform
    go(6370)
    expect($('[data-scene-room]').style.transform).not.toBe(at)
    expect(section.style.transform).toBe('')

    go(7800)
    expect(Number(section.style.opacity)).toBe(0)
    stop()
    expect(section.getAttribute('style') ?? '').toBe('')
  })

  it('drops a pose whose art fails to load', async () => {
    const stop = await stage(page(), ROUTE)
    go(500)
    pose('shelf').querySelector('img')!.dispatchEvent(new Event('error'))
    expect(document.querySelector('[data-pose="shelf"]')).toBeNull()
    stop()
  })

  it('with Lenis follows the scroll 1:1 instead of tweening', async () => {
    const stop = await stage(page(), ROUTE)
    root.classList.add('lenis')
    go(1800)
    expect(fake.kill.pause).toHaveBeenCalled()
    expect(fake.state.proxy.p).toBeGreaterThan(0)
    stop()
  })

  it('day ends at the door with the lamp on; Lamp-on is night everywhere', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const stop = await stage(page(), ROUTE)
    root.dataset.appearance = 'day'
    go(3800)
    expect(light('lamp')).toBe(0)
    go(7800)
    expect(light('lamp')).toBeGreaterThan(0.5)
    expect(light('night')).toBeGreaterThan(0.9)
    root.dataset.appearance = 'night'
    go(3800)
    expect(light('lamp')).toBeGreaterThan(0.5)
    expect(light('night')).toBeGreaterThan(0.9)
    env.ro[0]!.emit()
    env.ro[0]!.emit()
    vi.advanceTimersByTime(150)
    expect(fake.ScrollTrigger.refresh).toHaveBeenCalledOnce()
    stop()
  })

  it('the pointer swings the view and leans the shadows', async () => {
    const stop = await stage(page(), ROUTE)
    go(2400)
    const before = $('[data-scene-room]').style.transform
    const shadow = $('[data-shadow="desk"]').style.transform
    const event = new MouseEvent('pointermove', { clientX: 1200, clientY: 100 })
    Object.defineProperty(event, 'pointerType', { value: 'mouse' })
    window.dispatchEvent(event)
    for (let i = 0; i < 20; i++) frame()
    expect($('[data-scene-room]').style.transform).not.toBe(before)
    expect($('[data-shadow="desk"]').style.transform).not.toBe(shadow)
    stop()
  })

  it('each pose throws its own shadow, laid on the floor and up the wall', async () => {
    const stop = await stage(page(), ROUTE)
    const poses = new Set($$('[data-cast-pose]').map((node) => node.dataset.castPose))
    // Every station of the route, and the welcome.
    expect(poses).toEqual(new Set(['desk', ...ROUTE]))
    for (const pose of poses)
      expect($$(`[data-cast-pose="${pose}"]`).map((node) => node.dataset.cast).sort()).toEqual(['floor', 'lamp', 'wall'])
    go(2400)
    // Only the shadow of the pose on show is seen, and it leans with the light.
    const seen = new Set($$('[data-cast-pose]').filter((node) => node.dataset.shown !== '0').map((n) => n.dataset.castPose))
    expect(seen.size).toBeGreaterThan(0)
    expect(seen.size).toBeLessThan(poses.size)
    const id = [...seen][0]
    expect($(`[data-cast-pose="${id}"][data-cast="floor"] img`).style.transform).toContain('skewX')
    expect($(`[data-cast-pose="${id}"][data-cast="wall"] img`).style.transform).toContain('translate3d')
    expect($(`[data-cast-pose="${id}"] img`).getAttribute('src')).toBe(`/studio/scene/figure-${id}-shadow.webp`)
    stop()
    expect(new Set($$('[data-cast-pose]').map((node) => node.dataset.castPose)).size).toBe(1)
  })

  it("focus on the opening copy from further down brings the visitor back to it", async () => {
    const scroll = vi.fn()
    vi.stubGlobal('scrollTo', scroll)
    const stop = await stage(page(), ROUTE)
    go(3000)
    $('[data-hero-copy] a').dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    expect(scroll).toHaveBeenCalledWith({ top: 0 })
    stop()
  })

  it('stop puts the opening frame back', async () => {
    const host = page({ route: ['monitor'] })
    const before = host.innerHTML
    fake.state.active = false
    const stop = await stage(host, ['monitor', 'door'])
    expect(stageView().style.visibility).toBe('hidden')
    go(700)
    trigger().onToggle({ isActive: true })
    go(700)
    stop()
    expect(root.dataset.studioFigure).toBeUndefined()
    expect(document.querySelectorAll('[data-scene-room] [data-pose]')).toHaveLength(1)
    expect($('[data-scene-room]').style.transform).toBe('')
    expect($('[data-hero-copy]').style.opacity).toBe('')
    expect(host.querySelectorAll('.scene-plate')).toHaveLength((before.match(/scene-plate/g) ?? []).length)
    expect(fake.kill.trigger).toHaveBeenCalled()
    expect(fake.kill.tween).toHaveBeenCalled()
    expect(fake.gsap.ticker.remove).toHaveBeenCalled()
    expect(env.ro[0]!.disconnected).toBe(true)
  })
})
