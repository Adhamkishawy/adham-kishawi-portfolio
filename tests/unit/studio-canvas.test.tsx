// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import AmbientSeasonCanvas from '@/components/AmbientSeasonCanvas'

import { installBrowserFakes, setHidden } from './helpers/studio-dom'

const engine = vi.hoisted(() => ({
  clampDpr: (n: number) => Math.min(n, 2),
  createOffscreenMotifSprites: vi.fn(() => []),
  createParticleState: vi.fn((o: { width: number; height: number; appearance: string }) => ({ ...o })),
  drawParticles: vi.fn(),
  resizeParticleState: vi.fn(),
  stepParticles: vi.fn(),
}))
vi.mock('@/lib/particles-engine', () => engine)

const REDUCED = '(prefers-reduced-motion: reduce)'
let env: ReturnType<typeof installBrowserFakes>
const context = { setTransform: vi.fn(), clearRect: vi.fn() }

beforeEach(() => {
  vi.clearAllMocks()
  env = installBrowserFakes()
  HTMLCanvasElement.prototype.getContext = vi.fn(() => context) as never
  Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 8 })
  setHidden(false)
  localStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  delete document.documentElement.dataset.appearance
})

const mount = (ambient: 'subtle' | 'off' = 'subtle') => {
  const view = render(<AmbientSeasonCanvas season="winter" ambientEffects={ambient} />)
  return { ...view, canvas: view.container.querySelector('canvas')! }
}
/** Runs the two boot frames plus one step-and-draw frame. */
const boot = () => {
  env.step(0)
  env.step(16)
  env.step(32)
}
const pause = (paused: boolean) =>
  document.dispatchEvent(new CustomEvent('ambienteffectschange', { detail: { paused } }))

describe('AmbientSeasonCanvas', () => {
  it('is decorative: aria-hidden, click-through, hidden in print', () => {
    const { canvas } = mount()
    expect(canvas.getAttribute('aria-hidden')).toBe('true')
    expect(canvas.className).toContain('pointer-events-none')
    expect(canvas.className).toContain('print-hidden')
    expect(canvas.dataset.season).toBe('winter')
  })

  it.each([
    ['reduced motion', (): void => env.setMedia(REDUCED, true), 'subtle'],
    ['ambient off', () => {}, 'off'],
    ['no 2d context', (): void => void (HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never), 'subtle'],
  ] as const)('%s: no loop, no listeners', (_, apply, level) => {
    apply()
    mount(level)
    expect(env.frames.size).toBe(0)
    expect(env.io).toHaveLength(0)
  })

  it('does not start when the visitor paused or the tab is hidden', () => {
    localStorage.setItem('ambient-effects', 'paused')
    mount()
    expect(env.frames.size).toBe(0)
    cleanup()
    localStorage.clear()
    setHidden(true)
    mount()
    expect(env.frames.size).toBe(0)
  })

  it('boots one piece per frame, then steps and draws with one loop', () => {
    const { canvas } = mount()
    env.step(0)
    expect(engine.createOffscreenMotifSprites).toHaveBeenCalledOnce()
    expect(engine.createParticleState).not.toHaveBeenCalled()
    env.step(16)
    expect(canvas.width).toBe(window.innerWidth)
    env.step(100)
    env.step(120)
    expect(engine.stepParticles.mock.calls.map((c) => (c as unknown[])[1])).toEqual([16.7, 20])
    expect(env.frames.size).toBe(1)
  })

  it('stops on hidden tab and off screen, and resumes', () => {
    mount()
    boot()
    setHidden(true)
    expect(env.frames.size).toBe(0)
    expect(context.clearRect).toHaveBeenCalled()
    setHidden(false)
    expect(env.frames.size).toBe(1)
    env.io[0]!.emit(false)
    expect(env.frames.size).toBe(0)
    env.io[0]!.emit(true)
    expect(env.frames.size).toBe(1)
  })

  it('follows a live reduced-motion flip', () => {
    mount()
    boot()
    env.setMedia(REDUCED, true)
    expect(env.frames.size).toBe(0)
    env.setMedia(REDUCED, false)
    expect(env.frames.size).toBe(1)
  })

  it('fades out on visitor pause, then stops', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { canvas } = mount()
    boot()
    pause(true)
    expect(canvas.style.opacity).toBe('0')
    expect(env.frames.size).toBe(1)
    pause(true)
    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(1500)
    expect(env.frames.size).toBe(0)
    pause(false)
    expect(canvas.style.opacity).toBe('1')
    expect(env.frames.size).toBe(1)
  })

  it('resuming during the fade makes the layer visible again', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { canvas } = mount()
    boot()
    pause(true)
    pause(false)
    expect(canvas.style.opacity).toBe('1')
  })

  it('re-inks sprites on appearance change without reseeding, and refits on resize', () => {
    mount()
    document.dispatchEvent(new Event('appearancechange'))
    expect(engine.createOffscreenMotifSprites).not.toHaveBeenCalled()
    boot()
    document.documentElement.dataset.appearance = 'night'
    document.dispatchEvent(new Event('appearancechange'))
    expect((engine.createOffscreenMotifSprites.mock.calls.at(-1) as unknown[])[1]).toBe('night')
    expect(engine.createParticleState).toHaveBeenCalledOnce()
    window.dispatchEvent(new Event('resize'))
    expect(engine.resizeParticleState).toHaveBeenCalled()
    setHidden(true)
    context.clearRect.mockClear()
    window.dispatchEvent(new Event('resize'))
    expect(context.clearRect).toHaveBeenCalled()
  })

  it('releases the loop and every listener on unmount', () => {
    const { unmount } = mount()
    boot()
    unmount()
    expect(env.frames.size).toBe(0)
    expect(env.io[0]!.disconnected).toBe(true)
    expect(env.mediaListeners(REDUCED)).toBe(0)
    setHidden(false)
    pause(false)
    engine.resizeParticleState.mockClear()
    window.dispatchEvent(new Event('resize'))
    expect(env.frames.size).toBe(0)
    expect(engine.resizeParticleState).not.toHaveBeenCalled()
  })
})
