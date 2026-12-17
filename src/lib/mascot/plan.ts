/**
 * Feature 006 (T004): the mascot plan gate + geometry helpers. All PURE.
 *
 * `resolveMascotPlan` is the single decision for what the visitor gets:
 *   'off'      no mascot code at all (dashboard off, mobile off, or storage says no)
 *   'docked'   resting: only the "Call Adham" control is shown
 *   'portrait' a still portrait, no animation loop (reduced motion, save-data,
 *              weak CPU, degraded, or mobile)
 *   'live'     the full walking rig
 */

export type MascotPlan = 'off' | 'docked' | 'portrait' | 'live'
export type MascotPreference = 'active' | 'rest'

export type PlanInput = {
  /** SiteSettings.mascotEnabled */
  enabled: boolean
  /** SiteSettings.mascotOnMobile */
  mobileEnabled: boolean
  viewportWidth: number
  viewportHeight?: number
  prefersReducedMotion: boolean
  saveData: boolean
  hardwareConcurrency: number | undefined
  /** The runtime measured sustained over-budget frames this session. */
  degraded: boolean
  preference: MascotPreference
}

export const MOBILE_MAX_WIDTH = 767
export const MIN_VIEWPORT_HEIGHT = 420

export function isMobileViewport(width: number): boolean {
  return width <= MOBILE_MAX_WIDTH
}

export function resolveMascotPlan(input: PlanInput): MascotPlan {
  if (!input.enabled) return 'off'
  if (typeof input.viewportHeight === 'number' && input.viewportHeight < MIN_VIEWPORT_HEIGHT) {
    return 'off'
  }
  const mobile = isMobileViewport(input.viewportWidth)
  if (mobile && !input.mobileEnabled) return 'off'
  if (input.preference === 'rest') return 'docked'
  if (mobile) return 'portrait'
  const weak = typeof input.hardwareConcurrency === 'number' && input.hardwareConcurrency <= 2
  if (input.prefersReducedMotion || input.saveData || weak || input.degraded) return 'portrait'
  return 'live'
}

export function parsePreference(raw: string | null | undefined): MascotPreference {
  return raw === 'rest' ? 'rest' : 'active'
}

export type TrackInput = {
  scrollY: number
  scrollHeight: number
  viewportHeight: number
  dir: 'ltr' | 'rtl'
  minX: number
  maxX: number
}

/**
 * Scroll progress → where he stands. At the top of the page he is on the
 * reading-start side; scrolling down walks him toward the end side (so he
 * walks in the scroll direction in both LTR and RTL).
 */
export function scrollTargetX(input: TrackInput): number {
  const scrollable = Math.max(0, input.scrollHeight - input.viewportHeight)
  const progress = scrollable === 0 ? 0 : Math.min(1, Math.max(0, input.scrollY / scrollable))
  const span = input.maxX - input.minX
  return input.dir === 'ltr' ? input.minX + progress * span : input.maxX - progress * span
}

export type Box = { left: number; top: number; right: number; bottom: number }

export function boxesOverlap(a: Box, b: Box, margin = 0): boolean {
  return (
    a.left < b.right + margin &&
    a.right > b.left - margin &&
    a.top < b.bottom + margin &&
    a.bottom > b.top - margin
  )
}

export type Avoidance = { kind: 'none' } | { kind: 'move'; x: number } | { kind: 'hide' }

/**
 * WCAG 2.4.11: a focused / text-editing element must never be hidden behind
 * the mascot. If the element overlaps where the figure stands, find a clear x
 * on the track; if no spot on the track is clear, fade him out instead.
 */
export function resolveAvoidance(input: {
  element: Box
  figureWidth: number
  figureHeight: number
  viewportHeight: number
  currentX: number
  minX: number
  maxX: number
}): Avoidance {
  const figureAt = (x: number): Box => ({
    left: x,
    right: x + input.figureWidth,
    top: input.viewportHeight - input.figureHeight,
    bottom: input.viewportHeight,
  })
  const MARGIN = 12
  if (!boxesOverlap(figureAt(input.currentX), input.element, MARGIN)) return { kind: 'none' }

  // Candidate spots: just beside the element on either side, and both track ends.
  const candidates = [
    input.element.left - input.figureWidth - MARGIN,
    input.element.right + MARGIN,
    input.minX,
    input.maxX,
  ]
    .map((x) => Math.min(input.maxX, Math.max(input.minX, x)))
    .filter((x) => !boxesOverlap(figureAt(x), input.element, MARGIN))
    .sort((a, b) => Math.abs(a - input.currentX) - Math.abs(b - input.currentX))

  return candidates.length > 0 ? { kind: 'move', x: candidates[0] } : { kind: 'hide' }
}
