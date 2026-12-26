// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { whenQuiet } from '@/lib/when-quiet'

let state: DocumentReadyState
beforeEach(() => {
  vi.useFakeTimers()
  state = 'complete'
  vi.spyOn(document, 'readyState', 'get').mockImplementation(() => state)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('whenQuiet', () => {
  it('waits for load, then for the pause where the browser has no idle call', () => {
    state = 'loading'
    const task = vi.fn()
    whenQuiet(task, { pause: 50 })
    vi.advanceTimersByTime(1_000)
    expect(task).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('load'))
    vi.advanceTimersByTime(49)
    expect(task).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(task).toHaveBeenCalledOnce()
  })

  it('uses the idle call, with a limit on the wait', () => {
    const idle = vi.fn((run: () => void) => (run(), 7))
    vi.stubGlobal('requestIdleCallback', idle)
    const task = vi.fn()
    whenQuiet(task, { timeout: 900 })
    expect(task).toHaveBeenCalledOnce()
    expect(idle).toHaveBeenCalledWith(expect.any(Function), { timeout: 900 })
  })

  it.each(['loading', 'complete'] as const)('can be called off (%s)', (readyState) => {
    state = readyState
    const task = vi.fn()
    whenQuiet(task)()
    window.dispatchEvent(new Event('load'))
    vi.advanceTimersByTime(5_000)
    expect(task).not.toHaveBeenCalled()
  })

  it('cancels the idle call too', () => {
    const cancel = vi.fn()
    vi.stubGlobal('requestIdleCallback', () => 7)
    vi.stubGlobal('cancelIdleCallback', cancel)
    whenQuiet(vi.fn())()
    expect(cancel).toHaveBeenCalledWith(7)
  })
})
