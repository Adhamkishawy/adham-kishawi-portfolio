import type { PerchId } from '@/lib/studio-assets'

export type MascotAnchorId = PerchId | 'coffee-anchor'

export interface PerchAnchor {
  id: MascotAnchorId
  x1: number
  x2: number
  y: number
  width: number
  height: number
  priority: number
}

export interface FocusClearanceRect {
  left: number
  top: number
  right: number
  bottom: number
}

export interface MascotPlacement {
  mode: 'perch' | 'dock'
  perchId: MascotAnchorId | 'dock'
  x: number
  y: number
  facing: 1 | -1
  shiftedFromFocus: boolean
}

export interface PerchResolveInput {
  perches: PerchAnchor[]
  scrollY: number
  viewportW: number
  viewportH: number
  isCoarsePointer: boolean
  dir: 'ltr' | 'rtl'
  focusedRect: FocusClearanceRect | null
  desktopSpriteW?: number
  desktopSpriteH?: number
  mobileSpriteW?: number
  mobileSpriteH?: number
}

export const PERCH_PRIORITY: Record<MascotAnchorId, number> = {
  'featured-monitor': 95,
  'hero-stage': 90,
  'contact-desk': 88,
  'about-photo': 84,
  'services-band': 80,
  'faq-notebook': 78,
  'process-board': 76,
  'timeline-calendar': 74,
  'testimonials-cards': 72,
  'skills-shelf': 70,
  'coffee-anchor': 65,
  'footer-doormat': 60,
} as Record<MascotAnchorId, number>

const HEADER_CLEARANCE = 76
const EDGE_MARGIN = 16
const FOCUS_GAP = 10

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

export function isOverlap(a: FocusClearanceRect, b: FocusClearanceRect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

/**
 * Collect `[data-perch]` and `[data-coffee-anchor]` bounding rectangles once
 * in document coordinates (called strictly on invalidation events, never per frame).
 */
export function collectDocumentPerches(root: ParentNode = document): PerchAnchor[] {
  const scrollX = typeof window !== 'undefined' ? window.scrollX : 0
  const scrollY = typeof window !== 'undefined' ? window.scrollY : 0
  const anchors: PerchAnchor[] = []

  const pushEl = (el: Element, id: MascotAnchorId) => {
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    anchors.push({
      id,
      x1: rect.left + scrollX,
      x2: rect.right + scrollX,
      y: rect.top + scrollY + rect.height,
      width: rect.width,
      height: rect.height,
      priority: PERCH_PRIORITY[id] ?? 50,
    })
  }

  root.querySelectorAll('[data-perch]').forEach((el) => {
    const id = el.getAttribute('data-perch')
    if (id) pushEl(el, id as MascotAnchorId)
  })

  const coffeeEl = root.querySelector('[data-coffee-anchor]')
  if (coffeeEl) {
    pushEl(coffeeEl, 'coffee-anchor')
  }

  return anchors
}

/** Select the highest-priority cached perch visible inside `[scrollY, scrollY + viewportH]`. */
export function selectActivePerch(
  perches: PerchAnchor[],
  scrollY: number,
  viewportH: number,
): PerchAnchor | null {
  const viewTop = scrollY + HEADER_CLEARANCE
  const viewBottom = scrollY + viewportH
  let best: PerchAnchor | null = null

  for (const perch of perches) {
    const top = perch.y - perch.height
    const visible = perch.y > viewTop && top < viewBottom
    if (!visible) continue
    if (!best || perch.priority > best.priority) {
      best = perch
    }
  }
  return best
}

/**
 * WCAG 2.4.11 Focus Not Obscured solver: if `box` intersects `focus`,
 * tries clean inline-end, inline-start, above, and below shifts within viewport.
 */
export function resolveFocusClearance(
  box: { x: number; y: number; width: number; height: number },
  focus: FocusClearanceRect | null,
  viewportW: number,
  viewportH: number,
): { x: number; y: number; shifted: boolean } {
  if (!focus) return { x: box.x, y: box.y, shifted: false }

  const expandedFocus: FocusClearanceRect = {
    left: focus.left - FOCUS_GAP,
    top: focus.top - FOCUS_GAP,
    right: focus.right + FOCUS_GAP,
    bottom: focus.bottom + FOCUS_GAP,
  }
  const rect: FocusClearanceRect = {
    left: box.x,
    top: box.y,
    right: box.x + box.width,
    bottom: box.y + box.height,
  }

  if (!isOverlap(rect, expandedFocus)) {
    return { x: box.x, y: box.y, shifted: false }
  }

  const maxX = Math.max(EDGE_MARGIN, viewportW - box.width - EDGE_MARGIN)
  const maxY = Math.max(HEADER_CLEARANCE, viewportH - box.height - EDGE_MARGIN)

  const candidates = [
    { x: clamp(expandedFocus.right, EDGE_MARGIN, maxX), y: box.y },
    { x: clamp(expandedFocus.left - box.width, EDGE_MARGIN, maxX), y: box.y },
    { x: box.x, y: clamp(expandedFocus.top - box.height, HEADER_CLEARANCE, maxY) },
    { x: box.x, y: clamp(expandedFocus.bottom, HEADER_CLEARANCE, maxY) },
    { x: maxX, y: maxY },
    { x: EDGE_MARGIN, y: maxY },
  ]

  for (const cand of candidates) {
    const candRect: FocusClearanceRect = {
      left: cand.x,
      top: cand.y,
      right: cand.x + box.width,
      bottom: cand.y + box.height,
    }
    if (!isOverlap(candRect, expandedFocus)) {
      return { x: cand.x, y: cand.y, shifted: true }
    }
  }

  return { x: maxX, y: maxY, shifted: true }
}

/** Resolve final viewport placement (desktop perch vs mobile corner dock) cleanly. */
export function resolveMascotPlacement(input: PerchResolveInput): MascotPlacement {
  const {
    perches,
    scrollY,
    viewportW,
    viewportH,
    isCoarsePointer,
    dir,
    focusedRect,
    desktopSpriteW = 160,
    desktopSpriteH = 210,
    mobileSpriteW = 112,
    mobileSpriteH = 140,
  } = input

  const isMobile = viewportW < 1024 || isCoarsePointer
  if (isMobile) {
    const rawX =
      dir === 'rtl' ? EDGE_MARGIN : Math.max(EDGE_MARGIN, viewportW - mobileSpriteW - EDGE_MARGIN)
    const rawY = Math.max(HEADER_CLEARANCE, viewportH - mobileSpriteH - EDGE_MARGIN)
    const cleared = resolveFocusClearance(
      { x: rawX, y: rawY, width: mobileSpriteW, height: mobileSpriteH },
      focusedRect,
      viewportW,
      viewportH,
    )
    return {
      mode: 'dock',
      perchId: 'dock',
      x: cleared.x,
      y: cleared.y,
      facing: dir === 'rtl' ? 1 : -1,
      shiftedFromFocus: cleared.shifted,
    }
  }

  const maxX = Math.max(EDGE_MARGIN, viewportW - desktopSpriteW - EDGE_MARGIN)
  const maxY = Math.max(HEADER_CLEARANCE, viewportH - desktopSpriteH - EDGE_MARGIN)
  const active = selectActivePerch(perches, scrollY, viewportH)

  let rawX = dir === 'rtl' ? EDGE_MARGIN : maxX
  let rawY = maxY
  let perchId: MascotAnchorId | 'dock' = 'dock'

  if (active) {
    perchId = active.id
    // Place gently beside or on the top-outer shoulder of the active perch frame without covering card copy.
    const preferRight = dir === 'rtl'
    const besideRight = active.x2 + 12
    const besideLeft = active.x1 - desktopSpriteW - 12
    if (preferRight && besideRight <= maxX) {
      rawX = besideRight
    } else if (!preferRight && besideLeft >= EDGE_MARGIN) {
      rawX = besideLeft
    } else if (active.x2 - desktopSpriteW >= EDGE_MARGIN) {
      rawX = clamp(dir === 'rtl' ? active.x1 : active.x2 - desktopSpriteW, EDGE_MARGIN, maxX)
    }
    const anchorScreenY = active.y - scrollY - desktopSpriteH
    rawY = clamp(anchorScreenY, HEADER_CLEARANCE, maxY)
  }

  const cleared = resolveFocusClearance(
    { x: rawX, y: rawY, width: desktopSpriteW, height: desktopSpriteH },
    focusedRect,
    viewportW,
    viewportH,
  )

  return {
    mode: 'perch',
    perchId,
    x: cleared.x,
    y: cleared.y,
    facing: cleared.x > viewportW / 2 ? -1 : 1,
    shiftedFromFocus: cleared.shifted,
  }
}
