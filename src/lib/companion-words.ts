/**
 * The small companion never stands on the page's words (2026-12-25).
 *
 * On a window with no free side margin his corner is on top of the content:
 * he then steps aside while there is something to read or press under him and
 * is back as soon as that spot is clear. The corner button calls him anyway;
 * he stays until the visitor scrolls on.
 */

import { rectsOverlap, type RectLike } from './companion-dock'

/** From this width the page's margin has room for him beside the text. */
export const COMPANION_ROOMY_WIDTH = 1280

/** On <html> while he is aside because of the words under him. */
export const COMPANION_ASIDE_ATTR = 'companionAside'

const COMPANION_CALL_EVENT = 'companion:call'

const READABLE =
  'h1, h2, h3, h4, p, li, dt, dd, label, figcaption, a, summary, time, legend'
const SOLID = 'img, input, textarea, select, button, iframe, canvas, svg[role="img"]'

function toRect(r: DOMRect): RectLike {
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
}

function isDecoration(el: Element): boolean {
  return el.closest('[aria-hidden="true"], [data-companion-dock]') !== null
}

/** The lines of text inside `el`, not its box: a short last line leaves room. */
function textOverlaps(el: Element, spot: RectLike, margin: number): boolean {
  const range = document.createRange()
  range.selectNodeContents(el)
  if (typeof range.getClientRects !== 'function') return true
  for (const line of Array.from(range.getClientRects())) {
    if (line.width > 0 && line.height > 0 && rectsOverlap(toRect(line), spot, margin)) return true
  }
  return false
}

/** True when `spot` (viewport px) lies on something the visitor reads, looks at or presses. */
export function coversPageContent(spot: RectLike, root: ParentNode = document, margin = 6): boolean {
  const scope = (list: string) =>
    list
      .split(', ')
      .flatMap((s) => [`main ${s}`, `footer ${s}`])
      .join(', ')
  const hit = (el: Element) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && rectsOverlap(toRect(r), spot, margin) && !isDecoration(el)
  }
  for (const el of root.querySelectorAll(scope(SOLID))) if (hit(el)) return true
  for (const el of root.querySelectorAll(scope(READABLE))) {
    if (hit(el) && textOverlaps(el, spot, margin)) return true
  }
  return false
}

/** The corner button, pressed while he is aside: "come here". */
export function callCompanion(): void {
  window.dispatchEvent(new Event(COMPANION_CALL_EVENT))
}

export function subscribeCompanionCall(listener: () => void): () => void {
  window.addEventListener(COMPANION_CALL_EVENT, listener)
  return () => window.removeEventListener(COMPANION_CALL_EVENT, listener)
}

export function isCompanionAside(): boolean {
  return document.documentElement.dataset[COMPANION_ASIDE_ATTR] === 'true'
}
