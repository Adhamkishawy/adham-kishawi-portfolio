// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import StudioDayLoader from '@/components/studio/StudioDayLoader'
import StudioHeroLive from '@/components/studio/StudioHeroLive'
import StudioMotionLoader from '@/components/studio/StudioMotionLoader'
import { CINEMATIC_QUERY } from '@/lib/studio-day'

import { installBrowserFakes, setHidden } from './helpers/studio-dom'

const REDUCED = '(prefers-reduced-motion: reduce)'
const FINE = '(pointer: fine)'
const FINE_DESKTOP = '(hover: hover) and (pointer: fine) and (min-width: 1024px)'

const fake = vi.hoisted(() => {
  const quick: Record<string, number> = {}
  const gsap = {
    quickTo: vi.fn((el: HTMLElement, prop: string) => (v: number) => {
      quick[`${el.dataset.depth}.${prop}`] = v
    }),
    killTweensOf: vi.fn(),
    set: vi.fn(),
    registerPlugin: vi.fn(),
    context: vi.fn(),
    to: vi.fn(),
    fromTo: vi.fn(),
    timeline: vi.fn(),
    utils: { toArray: (s: string) => Array.from(document.querySelectorAll(s)) },
  }
  const timeline = { fromTo: vi.fn() }
  const ScrollTrigger = { batch: vi.fn() }
  const reverts: ReturnType<typeof vi.fn>[] = []
  const stopStage = vi.fn()
  const stopLenis = vi.fn()
  const startStage = vi.fn(async () => stopStage)
  const startLenis = vi.fn(async () => stopLenis)
  return { quick, gsap, timeline, ScrollTrigger, reverts, stopStage, stopLenis, startStage, startLenis }
})

vi.mock('gsap', () => ({ gsap: fake.gsap }))
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: fake.ScrollTrigger }))
vi.mock('@/components/studio/studio-day-runtime', () => ({
  startStage: fake.startStage,
  startLenis: fake.startLenis,
}))

let env: ReturnType<typeof installBrowserFakes>
let idles: Array<(() => void) | null>
const runIdle = () => act(async () => {
  for (const cb of idles.splice(0)) cb?.()
})
const flush = () => act(() => new Promise<void>((r) => setTimeout(r, 0)))

beforeEach(() => {
  vi.clearAllMocks()
  fake.reverts.length = 0
  fake.gsap.context.mockImplementation((fn: () => void) => {
    const revert = vi.fn()
    fake.reverts.push(revert)
    // gsap runs the callback synchronously; `add` is only used by later batch callbacks.
    fn()
    return { revert, add: (f: () => void) => f() }
  })
  fake.gsap.timeline.mockImplementation(() => fake.timeline)
  env = installBrowserFakes({ [CINEMATIC_QUERY]: true, [FINE]: true, [FINE_DESKTOP]: true })
  idles = []
  vi.stubGlobal('requestIdleCallback', (cb: () => void) => idles.push(cb))
  vi.stubGlobal('cancelIdleCallback', vi.fn((id: number) => { idles[id - 1] = null }))
  Object.defineProperty(document, 'readyState', { configurable: true, get: () => 'complete' })
  setHidden(false)
  localStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  document.body.innerHTML = ''
  for (const key of Object.keys(document.documentElement.dataset))
    delete document.documentElement.dataset[key]
  Reflect.deleteProperty(navigator, 'connection')
})

describe('StudioDayLoader', () => {
  const root = () => document.documentElement.dataset.studioStage

  it('renders an empty aria-hidden host', () => {
    const { container } = render(<StudioDayLoader route={['monitor']} />)
    const host = container.firstChild as HTMLElement
    expect(host.getAttribute('aria-hidden')).toBe('true')
    expect(host.childNodes).toHaveLength(0)
  })

  it('waits for idle, then starts stage and Lenis, and tears both down on unmount', async () => {
    const view = render(<StudioDayLoader route={['monitor', 'door']} />)
    expect(root()).toBe('pending')
    expect(fake.startStage).not.toHaveBeenCalled()
    await runIdle()
    await flush()
    expect(fake.startStage).toHaveBeenCalledWith(view.container.firstChild, ['monitor', 'door'])
    expect(fake.startLenis).toHaveBeenCalledOnce()
    view.unmount()
    expect(fake.stopStage).toHaveBeenCalledOnce()
    expect(fake.stopLenis).toHaveBeenCalledOnce()
    expect(root()).toBeUndefined()
    expect(env.mediaListeners(CINEMATIC_QUERY)).toBe(0)
    expect(env.mediaListeners(FINE)).toBe(0)
    expect(env.mediaListeners(REDUCED)).toBe(0)
  })

  it.each([
    ['reduced motion', () => env.setMedia(REDUCED, true)],
    ['save-data', () => Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } })],
  ])('%s: marks static and never loads the runtime', async (_, apply) => {
    apply()
    render(<StudioDayLoader route={['monitor']} />)
    await runIdle()
    await flush()
    expect(root()).toBe('static')
    expect(fake.startStage).not.toHaveBeenCalled()
    expect(fake.startLenis).not.toHaveBeenCalled()
  })

  it('stops running parts when the preference flips live', async () => {
    render(<StudioDayLoader route={['monitor']} />)
    await runIdle()
    await flush()
    document.documentElement.dataset.studioStage = 'live'
    act(() => env.setMedia(REDUCED, true))
    expect(fake.stopStage).toHaveBeenCalledOnce()
    expect(fake.stopLenis).toHaveBeenCalledOnce()
    expect(root()).toBe('static')
  })

  it('drops the attribute when not cinematic, and skips Lenis on coarse pointers', async () => {
    env.setMedia(CINEMATIC_QUERY, false)
    env.setMedia(FINE, false)
    render(<StudioDayLoader route={['monitor']} />)
    await runIdle()
    await flush()
    expect(root()).toBeUndefined()
    expect(fake.startStage).not.toHaveBeenCalled()
    expect(fake.startLenis).not.toHaveBeenCalled()
  })

  it('has no stage for an empty route', async () => {
    render(<StudioDayLoader route={[]} />)
    await runIdle()
    await flush()
    expect(root()).toBe('static')
    expect(fake.startStage).not.toHaveBeenCalled()
  })

  it('stops a runtime that finished loading after unmount', async () => {
    let resolve!: (s: typeof fake.stopStage) => void
    fake.startStage.mockImplementationOnce(() => new Promise((r) => (resolve = r)))
    const view = render(<StudioDayLoader route={['monitor']} />)
    await runIdle()
    await flush()
    view.unmount()
    await act(async () => resolve(fake.stopStage))
    expect(fake.stopStage).toHaveBeenCalledOnce()
  })

  it('survives a runtime that fails to start', async () => {
    fake.startStage.mockRejectedValueOnce(new Error('chunk'))
    const view = render(<StudioDayLoader route={['monitor']} />)
    await runIdle()
    await flush()
    expect(() => view.unmount()).not.toThrow()
  })

  it('waits for window load, falls back to a timer and cancels it on unmount', () => {
    vi.useFakeTimers()
    vi.stubGlobal('requestIdleCallback', undefined)
    Object.defineProperty(document, 'readyState', { configurable: true, get: () => 'loading' })
    const view = render(<StudioDayLoader route={['monitor']} />)
    expect(vi.getTimerCount()).toBe(0)
    act(() => void window.dispatchEvent(new Event('load')))
    expect(vi.getTimerCount()).toBe(1)
    view.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('cancels a pending idle callback on unmount', () => {
    render(<StudioDayLoader route={['monitor']} />).unmount()
    expect(window.cancelIdleCallback).toHaveBeenCalledOnce()
  })
})

describe('StudioHeroLive', () => {
  type Anim = { effect: { getComputedTiming: () => { iterations: number } } | null; finished: Promise<unknown> }

  function hero(ambient = 'on', animations: Anim[] = []) {
    document.body.innerHTML = `<section data-studio-hero><div data-hero-art data-ambient="${ambient}">
      <div data-depth="room"></div><div data-depth="figure"></div></div></section>`
    const section = document.querySelector<HTMLElement>('[data-studio-hero]')!
    section.getAnimations = () => animations as unknown as Animation[]
    return { section, art: section.querySelector<HTMLElement>('[data-hero-art]')! }
  }
  const finite = (finished: Promise<unknown> = new Promise(() => {})): Anim => ({
    effect: { getComputedTiming: () => ({ iterations: 1 }) },
    finished,
  })
  const pointer = (el: Element, x: number, y: number, type = 'mouse') => {
    const event = new MouseEvent('pointermove', { clientX: x, clientY: y })
    Object.defineProperty(event, 'pointerType', { value: type })
    el.dispatchEvent(event)
  }

  it('does nothing without a hero', () => {
    const view = render(<StudioHeroLive />)
    expect(view.container.innerHTML).toBe('')
    expect(env.io).toHaveLength(0)
  })

  it('ends the intro when finite animations finish, ignoring infinite and effect-less ones', async () => {
    let done!: () => void
    const { section } = hero('on', [
      finite(new Promise<void>((r) => (done = r))),
      { effect: { getComputedTiming: () => ({ iterations: Infinity }) }, finished: new Promise(() => {}) },
      { effect: null, finished: new Promise(() => {}) },
    ])
    render(<StudioHeroLive />)
    expect(section.dataset.heroIntro).toBeUndefined()
    await act(async () => done())
    expect(section.dataset.heroIntro).toBe('done')
  })

  it.each([
    ['scroll', () => {
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 40 })
      window.dispatchEvent(new Event('scroll'))
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 })
    }],
    ['theme switch', () => void (document.documentElement.dataset.appearance = 'night')],
    ['reduced motion', () => env.setMedia(REDUCED, true)],
  ])('%s ends the intro at once', async (_, trigger) => {
    const { section } = hero('on', [finite()])
    render(<StudioHeroLive />)
    expect(section.dataset.heroIntro).toBeUndefined()
    await act(async () => trigger())
    await flush()
    expect(section.dataset.heroIntro).toBe('done')
  })

  it('ends the intro after the safety timeout', () => {
    vi.useFakeTimers()
    const { section } = hero('on', [finite()])
    render(<StudioHeroLive />)
    vi.advanceTimersByTime(4500)
    expect(section.dataset.heroIntro).toBe('done')
  })

  it('is static and still under reduced motion: no pointer depth', async () => {
    env.setMedia(REDUCED, true)
    const { section, art } = hero('on', [finite()])
    render(<StudioHeroLive />)
    await flush()
    expect(section.dataset.heroIntro).toBe('done')
    expect(art.dataset.loops).toBe('still')
    expect(fake.gsap.quickTo).not.toHaveBeenCalled()
  })

  it('keeps art still when the dashboard switched ambient off', () => {
    const { art } = hero('off')
    render(<StudioHeroLive />)
    expect(art.dataset.loops).toBe('still')
  })

  it('runs on screen, rests off screen or hidden, and releases everything', async () => {
    const { section, art } = hero()
    const view = render(<StudioHeroLive />)
    await flush()
    expect(art.dataset.loops).toBe('run')
    pointer(section, window.innerWidth, window.innerHeight)
    expect(fake.quick).toMatchObject({ 'room.x': -3, 'room.y': -2, 'figure.x': 5, 'figure.y': 3 })
    pointer(section, 0, 0, 'touch')
    expect(fake.quick['figure.x']).toBe(5)
    section.dispatchEvent(new Event('pointerleave'))
    expect(fake.quick).toMatchObject({ 'room.x': 0, 'figure.y': 0 })

    act(() => env.io[0]!.emit(false))
    expect(art.dataset.loops).toBe('rest')
    expect(fake.gsap.killTweensOf).toHaveBeenCalled()
    act(() => env.io[0]!.emit(true))
    await flush()
    act(() => setHidden(true))
    expect(art.dataset.loops).toBe('rest')
    act(() => setHidden(false))
    await flush()
    expect(art.dataset.loops).toBe('run')

    view.unmount()
    expect(env.io[0]!.disconnected).toBe(true)
    expect(env.mediaListeners(REDUCED)).toBe(0)
    expect(env.mediaListeners(FINE_DESKTOP)).toBe(0)
    fake.quick['figure.x'] = 99
    pointer(section, 1, 1)
    expect(fake.quick['figure.x']).toBe(99)
  })

  it('has no pointer depth on touch devices', async () => {
    env.setMedia(FINE_DESKTOP, false)
    hero()
    render(<StudioHeroLive />)
    await flush()
    expect(fake.gsap.quickTo).not.toHaveBeenCalled()
  })

  it('does not attach depth when unmounted before GSAP arrives', async () => {
    hero()
    render(<StudioHeroLive />).unmount()
    await flush()
    expect(fake.gsap.quickTo).not.toHaveBeenCalled()
  })
})

describe('StudioMotionLoader', () => {
  const motion = () => document.documentElement.dataset.motionActive
  const boot = async () => {
    await runIdle()
    await flush()
  }
  const place = (top: number) => {
    for (const el of document.querySelectorAll<HTMLElement>('main *'))
      el.getBoundingClientRect = () => ({ top }) as DOMRect
  }
  const page = () => {
    document.body.innerHTML = `
      <div data-room-layer="floor"></div>
      <main>
        <section id="plain" data-reveal></section>
        <section data-choreo>
          <h2 data-split-words><span class="split-word">a</span></h2>
          <p data-reveal-lead>lead</p>
          <div data-reveal-stage><i data-reveal-fan="0"></i><i id="fan" data-reveal-fan="56"></i></div>
        </section>
      </main>`
    place(5000)
  }

  it('reduced motion: flags false and never loads GSAP', async () => {
    env.setMedia(REDUCED, true)
    render(<StudioMotionLoader />)
    await boot()
    expect(motion()).toBe('false')
    expect(idles).toHaveLength(0)
    expect(fake.gsap.registerPlugin).not.toHaveBeenCalled()
  })

  it('registers reveals and room parallax once, and reverts on unmount', async () => {
    page()
    const view = render(<StudioMotionLoader />)
    expect(motion()).toBe('true')
    await boot()
    expect(fake.gsap.context).toHaveBeenCalledOnce()
    // plain section + split heading
    expect(fake.gsap.fromTo).toHaveBeenCalledTimes(2)
    // stage rise + fanned cards (the centre card is excluded)
    expect(fake.timeline.fromTo).toHaveBeenCalledTimes(2)
    const [fans, from] = fake.timeline.fromTo.mock.calls[1]!
    expect((fans as HTMLElement[]).map((f) => f.id)).toEqual(['fan'])
    expect((from as { translate: (i: number, el: unknown) => string }).translate(0, (fans as unknown[])[0])).toBe(
      `${-56 * 0.7}% 0px`,
    )
    expect(fake.ScrollTrigger.batch).toHaveBeenCalledOnce()
    const [, options] = fake.ScrollTrigger.batch.mock.calls[0]!
    ;(options as { onEnter: (b: unknown[]) => void }).onEnter([])
    // floor parallax (the only layer on this page) + the batched reveal
    expect(fake.gsap.to).toHaveBeenCalledTimes(2)
    view.unmount()
    expect(fake.reverts[0]).toHaveBeenCalledOnce()
  })

  it('leaves everything already on screen alone', async () => {
    page()
    place(0)
    render(<StudioMotionLoader />)
    await boot()
    expect(fake.gsap.fromTo).not.toHaveBeenCalled()
    expect(fake.gsap.timeline).not.toHaveBeenCalled()
    expect(fake.ScrollTrigger.batch).not.toHaveBeenCalled()
  })

  it('tears down on a live flip and re-registers on recovery', async () => {
    render(<StudioMotionLoader />)
    await boot()
    act(() => env.setMedia(REDUCED, true))
    expect(motion()).toBe('false')
    expect(fake.reverts[0]).toHaveBeenCalledOnce()
    act(() => env.setMedia(REDUCED, false))
    await boot()
    expect(motion()).toBe('true')
    expect(fake.gsap.context).toHaveBeenCalledTimes(2)
  })

  it('reverts at once if the gate flipped while GSAP loaded', async () => {
    render(<StudioMotionLoader />)
    fake.gsap.registerPlugin.mockImplementationOnce(() => {
      vi.stubGlobal('matchMedia', () => ({ matches: true }))
    })
    await boot()
    expect(motion()).toBe('false')
    expect(fake.reverts[0]).toHaveBeenCalledOnce()
  })

  it('registers nothing when unmounted mid-load, and cancels a pending idle', async () => {
    const view = render(<StudioMotionLoader />)
    const [start] = idles
    view.unmount()
    expect(window.cancelIdleCallback).toHaveBeenCalled()
    await act(async () => start!())
    await flush()
    expect(fake.gsap.context).not.toHaveBeenCalled()
  })

  it('uses timers when requestIdleCallback is missing', () => {
    vi.useFakeTimers()
    vi.stubGlobal('requestIdleCallback', undefined)
    vi.stubGlobal('cancelIdleCallback', undefined)
    const view = render(<StudioMotionLoader />)
    expect(vi.getTimerCount()).toBe(1)
    view.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
