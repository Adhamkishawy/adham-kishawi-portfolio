// Controllable browser fakes for the studio client-component tests (jsdom).
import { vi } from 'vitest'

type Listener = (event: { matches: boolean }) => void

export function installBrowserFakes(initial: Record<string, boolean> = {}) {
  const matches: Record<string, boolean> = { ...initial }
  const media = new Map<string, Set<Listener>>()
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => {
      const listeners = media.get(query) ?? new Set<Listener>()
      media.set(query, listeners)
      return {
        media: query,
        get matches() {
          return matches[query] ?? false
        },
        addEventListener: (_: string, l: Listener) => listeners.add(l),
        removeEventListener: (_: string, l: Listener) => listeners.delete(l),
      }
    }),
  )

  const io: FakeObserver[] = []
  const ro: FakeObserver[] = []
  class FakeObserver {
    observed: Element[] = []
    disconnected = false
    constructor(readonly callback: (entries: unknown[]) => void) {}
    observe(el: Element) {
      this.observed.push(el)
    }
    unobserve() {}
    disconnect() {
      this.disconnected = true
    }
    emit(isIntersecting = true) {
      this.callback([{ isIntersecting }])
    }
  }
  vi.stubGlobal(
    'IntersectionObserver',
    class extends FakeObserver {
      constructor(cb: (entries: unknown[]) => void) {
        super(cb)
        io.push(this)
      }
    },
  )
  vi.stubGlobal(
    'ResizeObserver',
    class extends FakeObserver {
      constructor(cb: (entries: unknown[]) => void) {
        super(cb)
        ro.push(this)
      }
    },
  )

  let nextId = 0
  const frames = new Map<number, (now: number) => void>()
  vi.stubGlobal('requestAnimationFrame', (cb: (now: number) => void) => {
    frames.set(++nextId, cb)
    return nextId
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))

  return {
    io,
    ro,
    frames,
    /** Runs the frames queued right now (not the ones they queue). */
    step(now = 16) {
      const due = [...frames.values()]
      frames.clear()
      for (const cb of due) cb(now)
    },
    setMedia(query: string, value: boolean) {
      matches[query] = value
      for (const l of [...(media.get(query) ?? [])]) l({ matches: value })
    },
    mediaListeners: (query: string) => media.get(query)?.size ?? 0,
  }
}

export function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  document.dispatchEvent(new Event('visibilitychange'))
}
