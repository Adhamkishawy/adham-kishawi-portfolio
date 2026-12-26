import { clamp01 } from './studio-day'

/**
 * The walk along the gallery wall of About (specs/012-room-objects T023).
 *
 * Everything is measured along the wall in the reading direction: 0 is where
 * the wall starts, on the left in English and on the right in Arabic.
 */
export interface GalleryPlan {
  /** Width of the window onto the wall. */
  view: number
  /** Length of the wall. */
  wall: number
  /** Where he stands in the opening. */
  rest: number
  /** Where he stops, before the last frame. */
  end: number
}

/** The wall passes a little faster than the page is scrolled. */
export const PACE = 1.3
/** Where he walks in the window, from its start: what is ahead of him is what is being read. */
const LEAD = 0.125
/** While the window catches up with him he covers this much of its way. */
const AMBLE = 0.35
/** One full stride (two steps) in body heights. */
const STRIDE = 0.5
export const WALK_FRAMES = 8

const lead = ({ view }: GalleryPlan) => view * LEAD

const camera = ({ wall, view }: GalleryPlan) => Math.max(0, wall - view)

/** How far the whole visit is, in pixels along the wall. */
export function galleryLength(plan: GalleryPlan): number {
  const turn = camera(plan)
  return turn + Math.max(0, plan.end - Math.max(turn + lead(plan), plan.rest + AMBLE * turn))
}

/** After `way`: how far the wall has passed, and where he is on it. */
export function galleryAt(plan: GalleryPlan, way: number): { passed: number; him: number } {
  const at = Math.min(Math.max(0, way), galleryLength(plan))
  const passed = Math.min(at, camera(plan))
  return { passed, him: Math.max(plan.rest + AMBLE * passed, passed + lead(plan)) + (at - passed) }
}

/** The way that brings `along` (a point on the wall) to where it is read, just ahead of him. */
export function galleryWayTo(plan: GalleryPlan, along: number): number {
  return Math.min(Math.max(0, along - plan.view * (LEAD + 0.12)), camera(plan))
}

/** The painted frame after walking `distance`, for a figure of this height. */
export function strideFrame(distance: number, figure: number): number {
  const turn = distance / Math.max(1, figure * STRIDE)
  return Math.floor((turn - Math.floor(turn)) * WALK_FRAMES)
}

/** The camera eases after the scroll: the part of the way left that it covers in `ms`. */
export function ease(ms: number): number {
  return clamp01(1 - Math.exp(-ms / 130))
}
