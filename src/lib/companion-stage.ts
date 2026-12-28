/**
 * The page as the small painted Adham sees it (specs/013-companion-life): what
 * he can sit on, what his head must not cover, which part of the room is in
 * front of the visitor, and what is within reach of his hand. Every function
 * reads layout, so the dock calls them from its slow routine, never per frame.
 */

import type { ActTouch } from '@/lib/companion-acts'
import type { PerchSurface, RectLike } from '@/lib/companion-dock'

/** Cards, frames, the board, the computer, the bookcase, his sheets of paper. */
const PERCHES =
  '.studio-card, .pc-shell, .case, .cork, .framed, .exhibition-who, .page-intro-copy, .paper, .project-print, .orbit-caption, main article, main section[id]'

/** Words count line by line where they are really set, controls by their whole box. */
const WORDS = 'main :is(h1, h2, h3, h4, p, li, dt, dd, label, a, span, strong), footer :is(p, a)'
const CONTROLS = 'header, main :is(button, input, textarea, select)'

const ROOM_OBJECT = '[data-room-object]'

const perchElements = new Map<string, HTMLElement>()
// Module-wide so ids stay unique across scans and route changes.
let perchSeq = 0

const shown = (el: Element) => {
  const object = el.closest(ROOM_OBJECT)
  return !object || Number(getComputedStyle(object).opacity || 1) > 0.6
}

export function scanVisiblePerches(): PerchSurface[] {
  if (typeof document === 'undefined') return []
  const out: PerchSurface[] = []
  const scrollY = window.scrollY
  perchElements.clear()
  for (const el of document.querySelectorAll<HTMLElement>(PERCHES)) {
    if (!el.dataset.mascotPerchId) {
      perchSeq += 1
      el.dataset.mascotPerchId = el.id ? `${el.id}-${perchSeq}` : `perch-${perchSeq}`
    }
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0 || !shown(el)) continue
    const id = el.dataset.mascotPerchId
    perchElements.set(id, el)
    out.push({
      id,
      left: rect.left,
      right: rect.right,
      top: rect.top,
      docTop: rect.top + scrollY,
    })
  }
  return out
}

/**
 * The thing he sits on carries him: the room's objects move with its camera,
 * the frames on About run past sideways. Brings the perch up to date and says
 * how far it went sideways; `null` once it has left the room.
 */
export function followPerch(perch: PerchSurface): number | null {
  const el = perchElements.get(perch.id)
  if (!el?.isConnected || !shown(el)) return null
  const rect = el.getBoundingClientRect()
  const dx = (rect.left + rect.right - perch.left - perch.right) / 2
  perch.left = rect.left
  perch.right = rect.right
  perch.top = rect.top
  perch.docTop = rect.top + window.scrollY
  return dx
}

/** Headings, links and fields his head must stay clear of while he sits. */
export function scanPerchObstacles(): RectLike[] {
  if (typeof document === 'undefined') return []
  const out: RectLike[] = []
  const add = ({ left, top, right, bottom, width, height }: DOMRect) => {
    if (width > 0 && height > 0 && bottom > 0 && top < window.innerHeight) out.push({ left, top, right, bottom })
  }
  const near = (el: Element) => {
    const { top, bottom, width } = el.getBoundingClientRect()
    return width > 0 && bottom > 0 && top < window.innerHeight && !el.closest('[data-companion-dock], .sr-only') && shown(el)
  }
  for (const el of document.querySelectorAll(CONTROLS)) if (near(el)) add(el.getBoundingClientRect())
  const line = document.createRange()
  for (const el of document.querySelectorAll(WORDS)) {
    if (!near(el)) continue
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue
      line.selectNodeContents(node)
      for (const rect of line.getClientRects()) add(rect)
    }
  }
  return out
}

/** The station whose object fills the middle of the window (Home only). */
export function stationInView(): string | null {
  const middle = window.innerHeight / 2
  for (const el of document.querySelectorAll<HTMLElement>(`${ROOM_OBJECT}[data-station]`)) {
    const rect = el.getBoundingClientRect()
    if (rect.top < middle && rect.bottom > middle && shown(el)) return el.dataset.station ?? null
  }
  return null
}

const TOUCHABLE: Readonly<Record<Exclude<ActTouch, 'plane'>, string>> = {
  level: '.framed, .hung-frame',
  lift: '.volume',
  // The globe stands above his reach at most window sizes: a book of the low shelf does as well.
  rock: '.case-thing[src*="globe"], .case-books .volume',
  wipe: '.pc-shell',
  pin: '.note, .cork-steps > li',
}

export interface TouchTarget {
  el: HTMLElement
  /** Where he stands, and which way he faces, for his hand to be on it. */
  x: number
  facing: 'left' | 'right'
}

/**
 * Something his raised hand can really touch from the floor: `hand` is how far
 * it is in front of him and above his feet, in px.
 */
export function findTouchTarget(
  touch: ActTouch,
  hand: readonly [ahead: number, up: number],
  from: { x: number; y: number },
  width: number,
): TouchTarget | null {
  if (touch === 'plane') return null
  const [ahead, up] = hand
  const handY = from.y - up
  let best: TouchTarget | null = null
  for (const el of document.querySelectorAll<HTMLElement>(TOUCHABLE[touch])) {
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || handY < rect.top + 4 || handY > rect.bottom + 6 || !shown(el)) continue
    const inset = Math.min(14, rect.width / 2)
    for (const facing of ['right', 'left'] as const) {
      const x = facing === 'right' ? rect.left + inset - ahead : rect.right - inset + ahead
      if (x < 84 || x > width - 84) continue
      if (!best || Math.abs(x - from.x) < Math.abs(best.x - from.x)) best = { el, x, facing }
    }
  }
  return best
}

/** Leaves his hand, rises a little, glides through the page and is gone. */
export function flyPlane(from: { x: number; y: number }, facing: 'left' | 'right'): void {
  const plane = document.createElement('img')
  if (typeof plane.animate !== 'function') return
  plane.src = '/studio/mascot/acts/planeAway.webp'
  plane.alt = ''
  plane.setAttribute('aria-hidden', 'true')
  plane.className = 'companion-plane'
  plane.style.left = `${from.x}px`
  plane.style.top = `${from.y}px`
  document.body.appendChild(plane)
  const way = facing === 'right' ? 1 : -1
  const far = Math.min(620, window.innerWidth * 0.5)
  const at = (along: number, up: number, turn: number, scale = 1) =>
    `translate(-50%, -50%) translate(${Math.round(way * far * along)}px, ${-up}px) scale(${way * scale}, ${scale}) rotate(${turn}deg)`
  const flight = plane.animate(
    [
      { transform: at(0, 0, -8), opacity: 1 },
      { transform: at(0.3, 74, -14), opacity: 1, offset: 0.28 },
      { transform: at(0.62, 66, 7), opacity: 1, offset: 0.6 },
      { transform: at(1, 128, -12, 0.72), opacity: 0 },
    ],
    { duration: 3400, easing: 'cubic-bezier(0.25, 0.6, 0.4, 1)', fill: 'forwards' },
  )
  const gone = () => plane.remove()
  flight.onfinish = gone
  flight.oncancel = gone
}

/** The thing answers his hand: a frame is put straight, a book comes half out and goes back. */
/** The glass he has just wiped catches the light once. */
function shine(glass: HTMLElement): void {
  const light = document.createElement('span')
  light.setAttribute('aria-hidden', 'true')
  light.className = 'companion-shine'
  glass.appendChild(light)
  const pass = light.animate([{ transform: 'translateX(-100%)' }, { transform: 'translateX(100%)' }], {
    duration: 1500,
    easing: 'cubic-bezier(0.45, 0, 0.2, 1)',
  })
  pass.onfinish = pass.oncancel = () => light.remove()
}

export function answerTouch(el: HTMLElement, touch: ActTouch): void {
  if (typeof el.animate !== 'function') return
  const options: KeyframeAnimationOptions = { duration: 1700, easing: 'ease-in-out', composite: 'add' }
  if (touch === 'rock') {
    el.animate([{ rotate: '0deg' }, { rotate: '2.4deg', offset: 0.25 }, { rotate: '-1.4deg', offset: 0.6 }, { rotate: '0deg' }], options)
  } else if (touch === 'wipe') {
    shine(el)
  } else if (touch === 'level' || touch === 'pin') {
    el.animate([{ rotate: '0deg' }, { rotate: '1.1deg', offset: 0.3 }, { rotate: '-0.5deg', offset: 0.68 }, { rotate: '0deg' }], options)
  } else if (touch === 'lift') {
    el.animate([{ translate: '0 0' }, { translate: '0 -0.8rem', offset: 0.35 }, { translate: '0 -0.8rem', offset: 0.7 }, { translate: '0 0' }], options)
  }
}
