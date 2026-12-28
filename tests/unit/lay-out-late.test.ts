// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { whenLaidOut } from '@/lib/lay-out-late'

const root = document.documentElement
const laid = () => document.querySelectorAll('[data-laid]').length
let frames: FrameRequestCallback[]
/** One frame, and the gap after it. */
const frame = () => {
  frames.splice(0).forEach((run) => run(0))
  vi.advanceTimersByTime(0)
}

beforeEach(() => {
  vi.useFakeTimers()
  frames = []
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => frames.push(run))
  vi.stubGlobal('requestIdleCallback', undefined)
  vi.spyOn(document, 'readyState', 'get').mockReturnValue('complete')
  document.body.innerHTML = '<div class="station-group"></div>'.repeat(3)
  root.dataset.late = ''
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  delete root.dataset.late
})

describe('whenLaidOut', () => {
  it('lays the sections out one per frame, then runs every task once', () => {
    const first = vi.fn()
    const second = vi.fn()
    whenLaidOut(first)
    whenLaidOut(second)
    expect(laid()).toBe(0)
    vi.advanceTimersByTime(200)
    expect(laid()).toBe(1)
    frame()
    expect(laid()).toBe(2)
    frame()
    expect(laid()).toBe(3)
    expect(first).not.toHaveBeenCalled()
    frame()
    expect(first).toHaveBeenCalledOnce()
    expect(second).toHaveBeenCalledOnce()
    expect('late' in root.dataset).toBe(false)
  })

  it('does not wait where the page came laid out', () => {
    delete root.dataset.late
    const task = vi.fn()
    whenLaidOut(task)
    vi.advanceTimersByTime(200)
    expect(task).toHaveBeenCalledOnce()
    expect(laid()).toBe(0)
  })

  it('can be called off before and during, and the page still gets laid out', () => {
    const before = vi.fn()
    const during = vi.fn()
    whenLaidOut(before)()
    const cancel = whenLaidOut(during)
    vi.advanceTimersByTime(200)
    cancel()
    for (let i = 0; i < 3; i++) frame()
    expect(before).not.toHaveBeenCalled()
    expect(during).not.toHaveBeenCalled()
    expect(laid()).toBe(3)
    expect('late' in root.dataset).toBe(false)
  })
})
