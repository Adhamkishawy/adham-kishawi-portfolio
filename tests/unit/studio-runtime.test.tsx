// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startLenis, startStage } from '@/components/studio/studio-day-runtime'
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
    proxy: { q: 0 },
    active: true,
    lenis: [] as Array<Record<string, ReturnType<typeof vi.fn>> & { options: unknown }>,
  }
  const kill = { trigger: vi.fn(), tween: vi.fn(), pause: vi.fn() }
  const gsap = {
    registerPlugin: vi.fn(),
    ticker: { add: vi.fn(), remove: vi.fn(), lagSmoothing: vi.fn() },
    quickTo: vi.fn((proxy: { q: number }, _prop: string, options: { onUpdate: () => void }) => {
      state.proxy = proxy
      state.quickUpdate = options.onUpdate
      // Arrives at once, like a finished tween.
      const follow = (value: number) => {
        proxy.q = value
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

/** Hero (optional) + stations container; vista i sits at 1000 + i * 1000 px. */
function page({ hero = false, route = ROUTE, withNoon = false } = {}) {
  const vistas = route.map((id) => `<div data-station-vista="${id}"></div>`).join('')
  document.body.innerHTML = `
    ${
      hero
        ? `<section data-studio-hero>
            <div data-hero-frame><div data-hero-rig><div data-hero-camera><div data-depth="room">
              <img class="hero-plate" data-plate="morning"><img class="hero-plate" data-plate="dusk">
              <img class="hero-plate" data-plate="night">${withNoon ? '<img class="hero-plate" data-plate="noon">' : ''}
              <div data-hero-details></div><span data-hero-lamp></span>
            </div><div data-depth="figure"></div></div></div>
            <span data-hero-edge="left"></span><span data-hero-edge="right"></span><div data-hero-scrim></div></div>
            <div data-hero-copy></div>
          </section>`
        : ''
    }
    <div data-studio-day><div id="host"></div>${vistas}</div>`
  route.forEach((id, i) => {
    document.querySelector<HTMLElement>(`[data-station-vista="${id}"]`)!.getBoundingClientRect = () =>
      ({ top: 1000 + i * 1000 - window.scrollY, bottom: 1400 + i * 1000 - window.scrollY, height: 400 }) as DOMRect
  })
  if (hero) {
    const section = document.querySelector<HTMLElement>('[data-studio-hero]')!
    Object.defineProperty(section, 'offsetHeight', { value: 800 })
    section.querySelector<HTMLElement>('[data-hero-frame]')!.getBoundingClientRect = () =>
      ({ top: -window.scrollY, left: 0 }) as DOMRect
    const camera = section.querySelector<HTMLElement>('[data-hero-camera]')!
    Object.defineProperty(camera, 'offsetWidth', { value: 1600 })
    Object.defineProperty(camera, 'offsetHeight', { value: 900 })
  }
  return document.getElementById('host')!
}

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
const stageView = () => $('.studio-stage-view')
const pose = (id: string) => $(`.studio-stage-camera [data-pose="${id}"]`)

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
  it('does nothing for an empty route or a detached host', async () => {
    const host = page()
    ;(await stage(host, []))()
    ;(await stage(document.createElement('div'), ROUTE))()
    expect(document.querySelector('.studio-stage-view')).toBeNull()
    expect(fake.ScrollTrigger.create).not.toHaveBeenCalled()
  })

  it('builds a decorative, never-mirrored stage and marks it live after decode', async () => {
    const stop = await stage(page(), ROUTE)
    expect(stageView().dir).toBe('ltr')
    const plates = Array.from(document.querySelectorAll<HTMLImageElement>('.studio-stage-plate'))
    expect(plates.length).toBeGreaterThan(1)
    for (const img of plates) expect(img.alt).toBe('')
    expect(plates[0]!.loading).toBe('eager')
    await Promise.resolve()
    expect(root.dataset.studioStage).toBe('live')
    // At the top: transparent, and only the desk pose has been requested.
    expect(Number(stageView().style.opacity)).toBe(0)
    expect(pose('desk').querySelector('img')).toBeTruthy()
    expect(pose('door').querySelector('img')).toBeNull()
    stop()
  })

  it('travels with scroll, hydrates poses once and publishes the figure', async () => {
    const stop = await stage(page(), ROUTE)
    const camera = $('.studio-stage-camera')
    const before = camera.style.transform
    scrollTo(1800)
    trigger().onUpdate()
    trigger().onUpdate()
    expect(camera.style.transform).not.toBe(before)
    expect(Number(stageView().style.opacity)).toBe(1)
    expect(pose('door').querySelectorAll('img')).toHaveLength(1)
    expect((pose('door').querySelector('.studio-figure-warm') as HTMLElement).style.maskImage).toContain('door')
    // He changes places only once the next pose can paint.
    expect(Number(pose('shelf').style.opacity)).toBe(0)
    pose('shelf').querySelector('img')!.dispatchEvent(new Event('load'))
    expect(Number(pose('shelf').style.opacity)).toBe(1)
    expect(root.dataset.studioFigure).toBe('on')

    trigger().onToggle({ isActive: false })
    expect(stageView().style.visibility).toBe('hidden')
    expect(root.dataset.studioFigure).toBe('off')
    trigger().onToggle({ isActive: true })
    expect(stageView().style.visibility).toBe('visible')
    stop()
  })

  it('on a phone the camera steps closer between the door and the end of the page', async () => {
    setView(390, 844)
    const stop = await stage(page(), ROUTE)
    // The page ends 1 100 px after the door's vista (5000–5400).
    const body = vi
      .spyOn(document.body, 'getBoundingClientRect')
      .mockImplementation(() => ({ bottom: 5950 - window.scrollY }) as DOMRect)
    const scale = () => Number(/scale\(([\d.]+)\)/.exec($('.studio-stage-camera').style.transform)![1])
    scrollTo(4778)
    trigger().onRefresh()
    const atTheDoor = scale()
    scrollTo(5950 - 844)
    trigger().onUpdate()
    expect(scale()).toBeGreaterThan(atTheDoor * 1.2)
    body.mockRestore()
    stop()
  })

  it('drops a pose whose art fails to load', async () => {
    const stop = await stage(page(), ROUTE)
    scrollTo(500)
    trigger().onUpdate()
    pose('shelf').querySelector('img')!.dispatchEvent(new Event('error'))
    expect(document.querySelector('[data-pose="shelf"]')).toBeNull()
    stop()
  })

  it('with Lenis follows the scroll 1:1 instead of tweening', async () => {
    const stop = await stage(page(), ROUTE)
    root.classList.add('lenis')
    scrollTo(1800)
    trigger().onUpdate()
    expect(fake.kill.pause).toHaveBeenCalled()
    expect(fake.state.proxy.q).toBeGreaterThan(0)
    stop()
  })

  it('re-lights on appearance change and re-measures after layout shifts', async () => {
    vi.useFakeTimers()
    const stop = await stage(page(), ROUTE)
    const night = () => $('.studio-stage-lamp').style.opacity
    scrollTo(5200)
    trigger().onRefresh()
    root.dataset.appearance = 'day'
    await Promise.resolve()
    const day = night()
    root.dataset.appearance = 'night'
    await Promise.resolve()
    expect(Number(night())).toBeGreaterThanOrEqual(Number(day))
    env.ro[0]!.emit()
    env.ro[0]!.emit()
    vi.advanceTimersByTime(150)
    expect(fake.ScrollTrigger.refresh).toHaveBeenCalledOnce()
    stop()
  })

  it('stop removes every trace and never marks a stopped stage live', async () => {
    fake.state.active = false
    let decoded!: () => void
    HTMLImageElement.prototype.decode = () => new Promise<void>((r) => (decoded = r))
    const stop = await stage(page({ route: ['monitor'] }), ['monitor', 'door'])
    expect(stageView().style.visibility).toBe('hidden')
    scrollTo(700)
    trigger().onUpdate()
    stop()
    decoded()
    await Promise.resolve()
    expect(root.dataset.studioStage).toBeUndefined()
    expect(root.dataset.studioFigure).toBeUndefined()
    expect(document.querySelector('.studio-stage-view')).toBeNull()
    expect(fake.kill.trigger).toHaveBeenCalled()
    expect(fake.kill.tween).toHaveBeenCalled()
    expect(env.ro[0]!.disconnected).toBe(true)
  })

  describe('hero hand-off', () => {
    it('glides the hero onto the stage shot on desktop and restores it at the top', async () => {
      const stop = await stage(page({ hero: true }), ROUTE)
      const hero = $('[data-studio-hero]')
      const rig = $('[data-hero-rig]')
      expect(document.querySelector('[data-plate="noon"]')).toBeTruthy()
      expect(rig.style.transform).toBe('')

      scrollTo(180)
      trigger().onUpdate()
      expect(hero.dataset.heroHandoff).toBe('')
      expect(hero.dataset.heroIntro).toBe('done')
      expect(rig.style.transform).toContain('scale(')
      const copy = Number($('[data-hero-copy]').style.opacity)
      expect(copy).toBeGreaterThan(0)
      expect(copy).toBeLessThan(1)
      expect($('[data-depth="pose"] img')).toBeTruthy()

      root.dataset.appearance = 'night'
      scrollTo(600)
      trigger().onUpdate()
      expect(Number($('[data-hero-copy]').style.opacity)).toBe(0)
      expect(Number($('[data-hero-scrim]').style.opacity)).toBe(0)

      scrollTo(0)
      trigger().onUpdate()
      expect(rig.style.transform).toBe('')
      expect($('[data-hero-copy]').style.opacity).toBe('')
      expect(hero.dataset.heroHandoff).toBeUndefined()

      stop()
      expect(document.querySelector('[data-plate="noon"]')).toBeNull()
      expect(document.querySelector('[data-depth="pose"]')).toBeNull()
    })

    it('leaves the hero to CSS below the desktop breakpoint, also after a resize', async () => {
      const stop = await stage(page({ hero: true, withNoon: true }), ROUTE)
      scrollTo(200)
      trigger().onUpdate()
      expect($('[data-hero-rig]').style.transform).not.toBe('')
      setView(800)
      trigger().onRefresh()
      expect($('[data-hero-rig]').style.transform).toBe('')
      expect($('[data-studio-hero]').dataset.heroHandoff).toBeUndefined()
      stop()
      // A noon plate the hero already had is not removed.
      expect(document.querySelector('[data-plate="noon"]')).toBeTruthy()
    })
  })
})
