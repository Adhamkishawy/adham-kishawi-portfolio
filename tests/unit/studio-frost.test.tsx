// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import SeasonalFrostFrame from '@/components/studio/SeasonalFrostFrame'
import FrostGlass, * as frost from '@/components/ui/fancy-frost-glass'

import { installBrowserFakes, setHidden } from './helpers/studio-dom'

const REDUCED = '(prefers-reduced-motion: reduce)'
let env: ReturnType<typeof installBrowserFakes>

/** A WebGL context whose every method is a spy; constants are numbers. */
function fakeGl(overrides: Record<string, unknown> = {}) {
  const calls: Record<string, ReturnType<typeof vi.fn>> = {}
  const lose = vi.fn()
  const defaults: Record<string, unknown> = {
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    createShader: () => ({}),
    createProgram: () => ({}),
    getExtension: (name: string) => (name === 'WEBGL_lose_context' ? { loseContext: lose } : null),
    isContextLost: () => false,
  }
  const gl = new Proxy({} as Record<string, unknown>, {
    get(_, key: string) {
      if (/^[A-Z0-9_]+$/.test(key)) return 1
      calls[key] ??= vi.fn((overrides[key] ?? defaults[key] ?? (() => ({}))) as () => unknown)
      return calls[key]
    },
  })
  return { gl: gl as unknown as WebGLRenderingContext, calls, lose }
}

const mask = {
  createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  putImageData: vi.fn(),
}

function stubContexts(gl: unknown) {
  HTMLCanvasElement.prototype.getContext = vi.fn((type: string) => (type === 'webgl' ? gl : mask)) as never
  HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:x')
}

beforeEach(() => {
  env = installBrowserFakes()
  setHidden(false)
  localStorage.clear()
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 300 })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 200 })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
  Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight')
  delete document.documentElement.dataset.appearance
})

describe('pure frost maths', () => {
  it('parses hex colours with a fallback', () => {
    expect(frost.parseHexColor('#fff', [0, 0, 0])).toEqual([1, 1, 1])
    expect(frost.parseHexColor('000000', [1, 1, 1])).toEqual([0, 0, 0])
    expect(frost.parseHexColor('nope', [1, 0, 1])).toEqual([1, 0, 1])
    expect(frost.parseHexColor(undefined, [1, 0, 1])).toEqual([1, 0, 1])
  })

  it('clamps coverage, growth and frost amount', () => {
    expect([frost.clampCoverage(2), frost.clampCoverage(-1), frost.clampCoverage(NaN)]).toEqual([1, 0, 0])
    expect(frost.growthProgress(1, 0)).toBe(1)
    expect(frost.growthProgress(0, 2)).toBe(0)
    expect(frost.growthProgress(5, 2)).toBe(1)
    expect(frost.frostAmount(0, 0)).toBe(0)
    expect(frost.frostAmount(0, 1)).toBe(1)
    expect(frost.frostAmount(1, 0.5)).toBe(0)
  })

  it('builds CSS fallbacks', () => {
    expect(frost.fallbackBackground('#fff', 0.5, 'light')).toContain('0.44')
    expect(frost.fallbackBackground('#fff', 0.5)).toContain('0.34')
    expect(frost.fallbackMask(1)).toContain('transparent 0%')
    expect(frost.blurLayerDeclarations(0, 0.5)).toEqual([['display', 'none']])
    expect(frost.blurLayerDeclarations(2, 0.5)[0]).toEqual(['backdrop-filter', 'blur(2px)'])
  })

  it('has deterministic noise and random', () => {
    expect(frost.valueNoise(1.5, 2.5, 3)).toBe(frost.valueNoise(1.5, 2.5, 3))
    const a = frost.mulberry32(1)
    const b = frost.mulberry32(1)
    expect([a(), a()]).toEqual([b(), b()])
  })

  it('deposits heat along a stroke and cools it back to zero', () => {
    const grid = frost.createHeatGrid(300, 200)
    frost.depositHeat(grid, 0, 0, 0, 0, 0, 1)
    expect(grid.data.some(Boolean)).toBe(false)
    frost.depositHeat(grid, 10, 10, 120, 60, frost.MELT_RADIUS, 0.8)
    expect(Math.max(...grid.data)).toBeGreaterThan(0)
    expect(frost.coolHeat(grid, 0.01, 4)).toBe(true)
    expect(frost.coolHeat(grid, 100, 4)).toBe(false)
    expect(grid.data.some(Boolean)).toBe(false)
  })
})

describe('createFrostGlass engine', () => {
  function engine(options: frost.FrostGlassInitOptions = {}, gl = fakeGl()) {
    stubContexts(gl.gl)
    const root = document.createElement('div')
    const canvas = document.createElement('canvas')
    const blurLayer = document.createElement('div')
    root.appendChild(canvas)
    root.appendChild(blurLayer)
    document.body.appendChild(root)
    const instance = frost.createFrostGlass({ canvas, root, blurLayer }, options)!
    return { instance, root, canvas, blurLayer, ...gl }
  }
  const run = (from: number, to: number, step = 100) => {
    for (let t = from; t <= to; t += step) env.step(t)
  }
  const pointer = (el: Element, type: string, x = 5, y = 5) =>
    el.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y }))

  it('never holds the page up for the graphics driver: the ice starts when the program is done', () => {
    vi.useFakeTimers()
    const COMPLETION = 0x91b1
    let compiled = false
    const asked: number[] = []
    const gl = fakeGl({
      getExtension: (name: string) =>
        name === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: COMPLETION } : null,
      getProgramParameter: (_: unknown, what: number) => {
        asked.push(what)
        return what === COMPLETION ? compiled : true
      },
    })
    const onReady = vi.fn()
    const { instance, calls } = engine({ onReady }, gl)
    vi.advanceTimersByTime(500)
    // Only the question that does not wait was asked, and nothing was drawn.
    expect(new Set(asked)).toEqual(new Set([COMPLETION]))
    expect(calls.getShaderParameter).toBeUndefined()
    expect(onReady).not.toHaveBeenCalled()
    run(100, 400)
    expect(calls.drawArrays).toBeUndefined()

    compiled = true
    vi.advanceTimersByTime(130)
    expect(onReady).toHaveBeenCalledOnce()
    run(500, 900)
    expect(calls.drawArrays).toHaveBeenCalled()
    expect(instance.getState().grown).toBeGreaterThan(0)
    instance.destroy()
  })

  it('stops asking once it is taken away', () => {
    vi.useFakeTimers()
    const gl = fakeGl({
      getExtension: () => ({ COMPLETION_STATUS_KHR: 7, loseContext: vi.fn() }),
      getProgramParameter: () => false,
    })
    const { instance, calls } = engine({}, gl)
    vi.advanceTimersByTime(260)
    const asked = calls.getProgramParameter.mock.calls.length
    expect(asked).toBeGreaterThan(0)
    instance.destroy()
    vi.advanceTimersByTime(1_000)
    expect(calls.getProgramParameter.mock.calls.length).toBe(asked)
  })

  it('returns null without WebGL or when the program fails', () => {
    for (const gl of [
      null,
      fakeGl({ createProgram: () => null }).gl,
      fakeGl({ getProgramParameter: () => false }).gl,
    ]) {
      stubContexts(gl)
      const canvas = document.createElement('canvas')
      expect(frost.createFrostGlass({ canvas, root: canvas })).toBeNull()
    }
    HTMLCanvasElement.prototype.getContext = vi.fn(() => {
      throw new Error('blocked')
    }) as never
    const canvas = document.createElement('canvas')
    expect(frost.createFrostGlass({ canvas, root: canvas })).toBeNull()
  })

  it('grows frost then idles when there is no sparkle', () => {
    const e = engine({ sparkle: 0, growth: 0.4 })
    expect(e.instance.getState().grown).toBe(0)
    expect(env.frames.size).toBe(1)
    run(100, 2000)
    expect(e.instance.getState().grown).toBe(1)
    expect(env.frames.size).toBe(0)
    expect(e.blurLayer.style.getPropertyValue('--fancy-frost-mask')).toBe('url(data:x)')
    e.instance.destroy()
  })

  it('reduced motion draws once, never loops, and ignores melting', () => {
    const e = engine({ reducedMotion: true })
    expect(env.frames.size).toBe(0)
    expect(e.calls.drawArrays).toHaveBeenCalledOnce()
    pointer(e.root, 'pointermove')
    expect(e.instance.getState()).toEqual({ grown: 1, warm: false })
    expect(env.frames.size).toBe(0)
    e.instance.destroy()
  })

  it('measures the canvas only when its size changes, never once per frame', () => {
    let width = 300
    const reads = vi.fn(() => width)
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: reads })
    const e = engine({ sparkle: 1, growth: 0.4 })
    run(100, 3000)
    expect(e.calls.drawArrays.mock.calls.length).toBeGreaterThan(5)
    expect(reads).toHaveBeenCalledOnce()

    width = 420
    env.ro[0]!.emit()
    run(3100, 3400)
    expect(reads).toHaveBeenCalledTimes(2)
    expect(e.canvas.width).toBe(420 * Math.min(window.devicePixelRatio || 1, 2))
    e.instance.destroy()
  })

  it('melts under the pointer and refreezes', () => {
    const e = engine({ sparkle: 0, growth: 0.4, refreeze: 0.2 })
    run(100, 2000)
    pointer(e.root, 'pointerdown', 10, 10)
    pointer(e.root, 'pointermove', 60, 40)
    pointer(e.root, 'pointerleave')
    expect(e.instance.getState().warm).toBe(true)
    run(2100, 4000)
    expect(e.instance.getState().warm).toBe(false)
    expect(env.frames.size).toBe(0)
    e.instance.destroy()
  })

  it('pauses when hidden or off screen and resumes', () => {
    const e = engine()
    setHidden(true)
    env.step(100)
    expect(env.frames.size).toBe(0)
    setHidden(false)
    expect(env.frames.size).toBe(1)
    env.io[0]!.emit(false)
    env.step(200)
    expect(env.frames.size).toBe(0)
    env.io[0]!.emit(true)
    expect(env.frames.size).toBe(1)
    env.ro[0]!.emit()
    expect(env.frames.size).toBe(1)
    e.instance.destroy()
  })

  it('survives context loss and restore', () => {
    const e = engine()
    const lost = new Event('webglcontextlost', { cancelable: true })
    e.canvas.dispatchEvent(lost)
    expect(lost.defaultPrevented).toBe(true)
    expect(env.frames.size).toBe(0)
    pointer(e.root, 'pointermove')
    e.canvas.dispatchEvent(new Event('webglcontextrestored'))
    expect(env.frames.size).toBe(1)
    e.instance.destroy()
  })

  it('applies live options', () => {
    const e = engine()
    e.instance.setOptions({
      coverage: 0.2,
      growth: 1,
      melt: false,
      refreeze: 1,
      tint: '#000000',
      sparkle: 0,
      surfaceMode: 'light',
      active: false,
      reducedMotion: true,
    })
    expect(e.instance.getState()).toEqual({ grown: 0, warm: false })
    e.instance.destroy()
  })

  it('destroy releases the loop, listeners, observers and GL objects', () => {
    const e = engine()
    run(100, 500)
    e.instance.destroy()
    e.instance.destroy()
    e.instance.setOptions({ active: true })
    expect(env.frames.size).toBe(0)
    expect(env.io[0]!.disconnected).toBe(true)
    expect(env.ro[0]!.disconnected).toBe(true)
    expect(e.blurLayer.style.getPropertyValue('--fancy-frost-mask')).toBe('')
    expect(e.calls.deleteProgram).toHaveBeenCalledOnce()
    expect(e.lose).toHaveBeenCalledOnce()
    pointer(e.root, 'pointermove')
    setHidden(false)
    e.canvas.dispatchEvent(new Event('webglcontextrestored'))
    expect(env.frames.size).toBe(0)
  })

  it('keeps the context when asked', () => {
    const e = engine({ releaseContext: false })
    e.instance.destroy()
    expect(e.lose).not.toHaveBeenCalled()
  })
})

describe('<FrostGlass>', () => {
  it('shows the CSS fallback when WebGL is unavailable', () => {
    stubContexts(null)
    const { container } = render(<FrostGlass>child</FrostGlass>)
    expect(container.textContent).toBe('child')
    expect(container.querySelector('.fancy-frost-glass-fallback')).toBeTruthy()
    for (const layer of container.querySelectorAll('.absolute'))
      expect(layer.getAttribute('aria-hidden')).toBe('true')
  })

  it('swaps the fallback for the canvas, follows reduced motion and destroys on unmount', async () => {
    const gl = fakeGl()
    stubContexts(gl.gl)
    const view = render(<FrostGlass frostActive={false}>child</FrostGlass>)
    await act(async () => {})
    const root = view.container.firstChild as HTMLElement
    // Nothing is compiled until there is frost to show.
    expect(root.hasAttribute('data-ready')).toBe(false)
    view.rerender(<FrostGlass>child</FrostGlass>)
    await act(async () => {})
    expect(root.hasAttribute('data-ready')).toBe(true)
    view.rerender(<FrostGlass frostActive={false}>child</FrostGlass>)
    expect(view.container.querySelector('.fancy-frost-glass-fallback')).toBeNull()
    expect(view.container.querySelector('canvas')!.style.opacity).toBe('0')
    act(() => env.setMedia(REDUCED, true))
    expect(view.container.querySelector('canvas')!.style.transition).toBe('none')
    view.unmount()
    expect(gl.calls.deleteProgram).toHaveBeenCalledOnce()
    expect(env.frames.size).toBe(0)
  })

  it('server-renders with the fallback', () => {
    expect(renderToStaticMarkup(<FrostGlass>x</FrostGlass>)).toContain('fancy-frost-glass-fallback')
  })
})

describe('SeasonalFrostFrame', () => {
  const settle = () =>
    act(async () => {
      await new Promise((r) => setTimeout(r, 260))
    })

  it.each([
    ['another season', { season: 'summer' as const }],
    ['ambient off', { season: 'winter' as const, ambientEffects: 'off' as const }],
  ])('%s: a plain wrapper, no canvas, no snow', (_, props) => {
    const { container } = render(
      <SeasonalFrostFrame {...props} snowCap className="c">
        kid
      </SeasonalFrostFrame>,
    )
    expect(container.innerHTML).toBe('<div class="c">kid</div>')
  })

  it.each(['card', 'wide'] as const)('winter %s cap accumulates and melts on pause', async (variant) => {
    stubContexts(null)
    const { container } = render(
      <SeasonalFrostFrame season="winter" snowCap snowCapVariant={variant}>
        kid
      </SeasonalFrostFrame>,
    )
    await settle()
    const cap = container.querySelector('svg')!
    expect(cap.getAttribute('aria-hidden')).toBe('true')
    expect(cap.getAttribute('viewBox')).toBe(variant === 'wide' ? '0 0 960 18' : '0 0 320 22')
    expect(cap.style.opacity).toBe('1')
    expect(container.querySelector('[data-frost-active="winter"]')).toBeTruthy()
    act(() => {
      localStorage.setItem('ambient-effects', 'paused')
      document.dispatchEvent(new Event('ambienteffectschange'))
    })
    expect(cap.style.opacity).toBe('0')
    expect(cap.style.transition).toContain('2000ms')
    expect(container.querySelector('[data-frost-active]')).toBeNull()
  })

  it('reduced motion: the cap appears without any transition', async () => {
    env.setMedia(REDUCED, true)
    stubContexts(null)
    const { container } = render(
      <SeasonalFrostFrame season="winter" snowCap>
        kid
      </SeasonalFrostFrame>,
    )
    await settle()
    expect(container.querySelector('svg')!.style.transition).toBe('none')
    expect(container.querySelector('canvas')!.style.transition).toBe('none')
  })

  it('without WebGL keeps only the cap, re-inked at night', async () => {
    const { container } = render(
      <SeasonalFrostFrame season="winter" snowCap enableWebgl={false}>
        kid
      </SeasonalFrostFrame>,
    )
    await settle()
    expect(container.querySelector('canvas')).toBeNull()
    expect(container.querySelector('path')!.getAttribute('fill')).toBe('#ffffff')
    act(() => {
      document.documentElement.dataset.appearance = 'night'
      document.dispatchEvent(new Event('appearancechange'))
    })
    expect(container.querySelector('path')!.getAttribute('fill')).toBe('#dceeff')
  })
})
