/**
 * Feature 006 (T005): the perch registry. Page components mark places the
 * mascot may stand on or point at with `data-perch="<kind>"`; the registry
 * keeps their viewport rect + availability current across scroll, resize,
 * locale switch (a full reload of the tree) and pinned/animated sections.
 *
 * Reads are coalesced into one rAF per change burst, and only the observers
 * trigger measurements, so an idle page costs nothing. Later features (007+)
 * only ever ask `registry.get('footer')`; no coordinates are hardcoded.
 */

export type PerchRect = { left: number; top: number; right: number; bottom: number }

export type Perch = {
  id: string
  kind: string
  /** Viewport rect, current as of the last measure. */
  rect: PerchRect
  /** In the viewport and visible: the mascot may target it. */
  available: boolean
}

export const PERCH_ATTRIBUTE = 'data-perch'

/** Pure: turn a measured rect into a Perch (testable without a DOM). */
export function makePerch(
  id: string,
  kind: string,
  rect: PerchRect,
  viewport: { width: number; height: number },
): Perch {
  const width = rect.right - rect.left
  const height = rect.bottom - rect.top
  const intersects =
    rect.right > 0 && rect.left < viewport.width && rect.bottom > 0 && rect.top < viewport.height
  return { id, kind, rect, available: intersects && width > 0 && height > 0 }
}

export type PerchRegistry = {
  list(): Perch[]
  /** First available perch of this kind (document order), or null. */
  get(kind: string): Perch | null
  subscribe(listener: () => void): () => void
  refresh(): void
  /** Synchronously re-measure all tracked perches and return the fresh list. */
  measureNow(): Perch[]
  destroy(): void
}

let activeRegistry: PerchRegistry | null = null

export function getActivePerchRegistry(): PerchRegistry | null {
  return activeRegistry
}

export function setActivePerchRegistry(registry: PerchRegistry | null): void {
  activeRegistry = registry
  if (typeof window !== 'undefined') {
    const win = window as Window & { __mascotPerches?: PerchRegistry }
    if (registry) {
      win.__mascotPerches = registry
    } else {
      delete win.__mascotPerches
    }
  }
}

export function createPerchRegistry(root: ParentNode = document): PerchRegistry {
  const elements = new Map<string, Element>()
  let perches: Perch[] = []
  let queued = 0
  const listeners = new Set<() => void>()
  let counter = 0
  const ids = new WeakMap<Element, string>()

  const idFor = (el: Element): string => {
    let id = ids.get(el)
    if (!id) {
      id = `perch-${counter++}`
      ids.set(el, id)
    }
    return id
  }

  const measure = (): void => {
    queued = 0
    const viewport = { width: window.innerWidth, height: window.innerHeight }
    perches = []
    for (const [id, el] of elements) {
      if (!el.isConnected) continue
      const r = el.getBoundingClientRect()
      perches.push(
        makePerch(
          id,
          el.getAttribute(PERCH_ATTRIBUTE) ?? '',
          { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
          viewport,
        ),
      )
    }
    for (const listener of listeners) listener()
  }

  const schedule = (): void => {
    if (queued) return
    queued = requestAnimationFrame(measure)
  }

  const resizeObserver =
    typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null
  const intersectionObserver =
    typeof IntersectionObserver === 'function' ? new IntersectionObserver(schedule) : null

  const track = (el: Element): void => {
    const id = idFor(el)
    if (elements.has(id)) return
    elements.set(id, el)
    resizeObserver?.observe(el)
    intersectionObserver?.observe(el)
  }

  const scan = (): void => {
    const current = new Set(Array.from(root.querySelectorAll(`[${PERCH_ATTRIBUTE}]`)))
    for (const el of current) track(el)
    for (const [id, el] of elements) {
      if (!el.isConnected || !current.has(el)) {
        elements.delete(id)
        resizeObserver?.unobserve(el)
        intersectionObserver?.unobserve(el)
      }
    }
    schedule()
  }

  // Re-scan when the tree or any `data-perch` attribute changes (route change, locale switch, hydration).
  const mutation = new MutationObserver(scan)
  mutation.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [PERCH_ATTRIBUTE],
  })
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('scrollend', schedule, { passive: true })
  window.addEventListener('resize', schedule, { passive: true })
  scan()

  return {
    list: () => perches,
    get: (kind) => perches.find((p) => p.kind === kind && p.available) ?? null,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    refresh: schedule,
    measureNow() {
      if (queued) {
        cancelAnimationFrame(queued)
        queued = 0
      }
      measure()
      return perches
    },
    destroy() {
      mutation.disconnect()
      resizeObserver?.disconnect()
      intersectionObserver?.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('scrollend', schedule)
      window.removeEventListener('resize', schedule)
      if (queued) cancelAnimationFrame(queued)
      listeners.clear()
      elements.clear()
    },
  }
}
