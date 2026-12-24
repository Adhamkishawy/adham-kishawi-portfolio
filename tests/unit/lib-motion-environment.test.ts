// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

import { writeStoredAmbientPaused } from '@/lib/ambient-effects'
import { motionEnvironment, resolveStoryGate } from '@/lib/motion-gating'

const query = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  query.matches = false
  window.localStorage.clear()
  Reflect.deleteProperty(navigator, 'connection')
})

describe('motionEnvironment (browser reader)', () => {
  it('reads all four inputs', () => {
    vi.stubGlobal('matchMedia', () => ({ ...query, matches: true }))
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } })
    window.localStorage.setItem('ambient-effects', 'paused')
    expect(motionEnvironment().read()).toEqual({
      prefersReducedMotion: true,
      saveData: true,
      ambientPaused: true,
      hidden: false,
    })
  })

  it('emits on subscribe, on ambient pause changes, and stops after unsubscribe', () => {
    vi.stubGlobal('matchMedia', () => query)
    const connection = { addEventListener: vi.fn(), removeEventListener: vi.fn() }
    Object.defineProperty(navigator, 'connection', { configurable: true, value: connection })
    const listener = vi.fn()
    const unsubscribe = motionEnvironment().subscribe(listener)
    expect(listener).toHaveBeenLastCalledWith('full', expect.any(Object))
    writeStoredAmbientPaused(true)
    expect(listener).toHaveBeenLastCalledWith('static', expect.objectContaining({ ambientPaused: true }))
    expect(connection.addEventListener).toHaveBeenCalledWith('change', expect.any(Function))
    unsubscribe()
    const calls = listener.mock.calls.length
    writeStoredAmbientPaused(false)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(listener).toHaveBeenCalledTimes(calls)
    expect(query.removeEventListener).toHaveBeenCalled()
    expect(connection.removeEventListener).toHaveBeenCalled()
  })

  it('reports static once on the server', () => {
    vi.stubGlobal('window', undefined)
    const listener = vi.fn()
    motionEnvironment().subscribe(listener)()
    expect(listener).toHaveBeenCalledWith('static', expect.any(Object))
  })

  it('story gate ignores the ambient pause and hidden tab', () => {
    const base = { prefersReducedMotion: false, saveData: false, ambientPaused: true, hidden: true }
    expect(resolveStoryGate(base)).toBe('full')
    expect(resolveStoryGate({ ...base, prefersReducedMotion: true })).toBe('static')
    expect(resolveStoryGate({ ...base, saveData: true })).toBe('static')
  })
})
