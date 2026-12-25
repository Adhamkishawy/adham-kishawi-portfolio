// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import InkPointer from '@/components/studio/InkPointer'
import StudioDayLoader from '@/components/studio/StudioDayLoader'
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
    utils: { toArray: (s: string) => Array.from(document.querySelectorAll(s)) },
  }
  const ScrollTrigger = { batch: vi.fn() }
  const reverts: ReturnType<typeof vi.fn>[] = []
  const stopStage = vi.fn()
  const stopLenis = vi.fn()
  const startStage = vi.fn(async () => stopStage)
  const startLenis = vi.fn(async () => stopLenis)
  return { quick, gsap, ScrollTrigger, reverts, stopStage, stopLenis, startStage, startLenis }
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

  // The scene itself is server HTML (StudioScene); the island only finds it.
  beforeEach(() => {
    document.body.innerHTML = '<div data-studio-stage-host aria-hidden="true"></div>'
  })

  it('renders nothing and does nothing without the scene', async () => {
    document.body.innerHTML = ''
    const { container } = render(<StudioDayLoader route={['monitor']} />)
    expect(container.innerHTML).toBe('')
    await runIdle()
    expect(fake.startStage).not.toHaveBeenCalled()
  })

  it('waits for idle, then starts stage and Lenis, and tears both down on unmount', async () => {
    const view = render(<StudioDayLoader route={['monitor', 'door']} />)
    expect(root()).toBe('pending')
    expect(fake.startStage).not.toHaveBeenCalled()
    await runIdle()
    await flush()
    expect(fake.startStage).toHaveBeenCalledWith(document.querySelector('[data-studio-stage-host]'), ['monitor', 'door'])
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

describe('InkPointer', () => {
  const hero = () => {
    document.body.innerHTML = '<section data-studio-hero><h1><span class="ink-word">x</span></h1></section>'
    return document.querySelector<HTMLElement>('[data-studio-hero]')!
  }

  it('takes the drying filters off once the name has settled, or on the first scroll', () => {
    vi.useFakeTimers()
    const section = hero()
    const view = render(<InkPointer />)
    expect(section.dataset.heroIntro).toBeUndefined()
    vi.advanceTimersByTime(2600)
    expect(section.dataset.heroIntro).toBe('done')
    view.unmount()

    const again = hero()
    render(<InkPointer />)
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 40 })
    window.dispatchEvent(new Event('scroll'))
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 })
    expect(again.dataset.heroIntro).toBe('done')
  })

  it('wets the word under the mouse only', () => {
    hero()
    render(<InkPointer />)
    const word = document.querySelector<HTMLElement>('.ink-word')!
    word.getBoundingClientRect = () => ({ left: 100, top: 50, width: 0 }) as DOMRect
    const move = (type: string) => {
      const event = new MouseEvent('pointermove', { clientX: 110, clientY: 60, bubbles: true })
      Object.defineProperty(event, 'pointerType', { value: type })
      word.dispatchEvent(event)
    }
    move('touch')
    expect(word.style.getPropertyValue('--ink-x')).toBe('')
    move('mouse')
    expect(word.style.getPropertyValue('--ink-x')).not.toBe('')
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
