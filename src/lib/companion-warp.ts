/**
 * Pure Canvas-2D strip soft-warp math for the living companion (Feature 007b),
 * implementing specs/007-companion-dock/mesh-warp-plan.md §9.1–§9.6 & §12.
 *
 * The 240x320 painted sprites are sliced into 4px horizontal strips (~80
 * `drawImage` calls per frame, §9.5) and each strip is shifted/scaled from
 * per-pose anatomical landmarks: feet / seat / collar pinning (§9.2), subtle
 * chest-band breathing (§9.4), cursor head tilt, walk lean, collar-pendulum
 * leg trail, and jacket-hem / hair cloth sway (§9.3). Props painted into a
 * sprite (laptop, mug, book) never receive cloth sway. Bends stay small (a
 * few degrees) so the warp adds life between painted frames and never
 * replaces a pose. Zero DOM or React dependencies: unit-testable pure math.
 */

import type { MascotPoseId } from '@/lib/companion-dock'

export const WARP_SPRITE_W = 240
export const WARP_SPRITE_H = 320
/** Default strip height: 320 / 4 = 80 strips per frame (§9.5). */
export const WARP_STRIP_H = 4

const MAX_HEAD_TILT_DEG = 6
const MAX_LEAN_DEG = 12
const MAX_TRAIL_DEG = 14
const MAX_SWAY_PX = 8
/** Seat poses with hips above this line perch on a card edge (§9.2). */
const CARD_SEAT_HIP_Y = 240

export type WarpPivot = 'feet' | 'seat' | 'collar'

/** Measured sprite-space anatomy for one pose (§9.1: data, not rigging). */
export interface PoseLandmarks {
  /** Top of the hair in sprite pixels (0 = sprite top edge). */
  headTopY: number
  neckY: number
  chestY: number
  hipY: number
  /** Lowest row that touches the world: floor, card edge, or dangle end. */
  contactY: number
  pivot: WarpPivot
  /** Laptop / mug / book painted into the sprite: never gets cloth sway. */
  hasProp: boolean
}

function standingLandmarks(headTopY: number): PoseLandmarks {
  return { headTopY, neckY: 78, chestY: 124, hipY: 185, contactY: 285, pivot: 'feet', hasProp: false }
}

function floorLandmarks(headTopY: number, hasProp: boolean): PoseLandmarks {
  return { headTopY, neckY: 165, chestY: 205, hipY: 255, contactY: 304, pivot: 'seat', hasProp }
}

/**
 * Per-pose landmarks measured from `public/studio/mascot/*.webp`
 * (mesh-warp-plan.md §9.1 & §11). Treat every record as immutable.
 */
export const POSE_LANDMARKS: Record<MascotPoseId, PoseLandmarks> = {
  idle: standingLandmarks(26),
  idleBlink: standingLandmarks(26),
  wave: standingLandmarks(27),
  waveB: standingLandmarks(27),
  walkA: standingLandmarks(28),
  walkB: standingLandmarks(24),
  walkC: standingLandmarks(28),
  crouchDown: floorLandmarks(118, false),
  sitFloorLaptopA: floorLandmarks(112, true),
  sitFloorLaptopB: floorLandmarks(114, true),
  sitFloorCoffee: floorLandmarks(110, true),
  sitFloorBookA: floorLandmarks(113, true),
  sitFloorBookB: floorLandmarks(115, true),
  sitLaptop: { headTopY: 53, neckY: 100, chestY: 146, hipY: 222, contactY: 240, pivot: 'seat', hasProp: true },
  sitCoffee: { headTopY: 53, neckY: 100, chestY: 146, hipY: 222, contactY: 240, pivot: 'seat', hasProp: true },
  sitBook: { headTopY: 53, neckY: 100, chestY: 146, hipY: 222, contactY: 240, pivot: 'seat', hasProp: true },
  glassesReach: standingLandmarks(25),
  coolGuide: standingLandmarks(25),
  grabbed: { headTopY: 26, neckY: 78, chestY: 124, hipY: 185, contactY: 288, pivot: 'collar', hasProp: false },
  jumpFall: { headTopY: 26, neckY: 78, chestY: 124, hipY: 185, contactY: 288, pivot: 'collar', hasProp: false },
  fallOnFloor: floorLandmarks(109, false),
  getUpPush: floorLandmarks(125, false),
  dustOff: standingLandmarks(27),
  dustOffB: standingLandmarks(27),
  angry: standingLandmarks(30),
  yawnStretch: standingLandmarks(14),
}

export interface WarpInputs {
  /** Breath sine sample in `-1..1` (`Math.sin(timeSec * 1.75)`, phase-locked with `computeAliveIdle`). */
  breathPhase: number
  headTiltDeg: number
  leanDeg: number
  collarTrailDeg: number
  clothSwayPx: number
  /** Default `true`; `false` disables the warp's chest breathing entirely. */
  enableBreathing?: boolean
}

export interface ClothSwayState {
  x: number
  vx: number
}

/** One horizontal source slice of the sprite plus its warp transform. */
export interface StripRowSample {
  sy: number
  sh: number
  dx: number
  dy: number
  scaleX: number
  scaleY: number
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

/** GLSL-style smoothstep; also works with descending edges (`edge0 > edge1`). */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Smooth bump peaked at `center`, falling to 0 at `center ± halfWidth`. */
function bump(center: number, halfWidth: number, y: number): number {
  return smoothstep(center - halfWidth, center, y) * smoothstep(center + halfWidth, center, y)
}

/**
 * §9.2 — pin what touches the world. Returns `true` when the row at `y` must
 * stay exactly identity (shoes never slide, thighs/seat never leave the card,
 * crossed legs and the laptop in the lap never move).
 */
function isPinnedRow(lm: PoseLandmarks, y: number): boolean {
  if (lm.pivot === 'feet') return y >= lm.contactY
  if (lm.pivot === 'collar') return false
  if (lm.hipY < CARD_SEAT_HIP_Y) return y >= lm.hipY && y <= lm.contactY
  return y >= lm.hipY
}

/** Breathing weight: plateau at `chestY`, smoothstep fall-off to 0 at neck and hips. */
function chestBandWeight(lm: PoseLandmarks, y: number): number {
  return smoothstep(lm.neckY, lm.chestY, y) * smoothstep(lm.hipY, lm.chestY, y)
}

/** Horizontal shear for one row from tilt, lean, pendulum trail and cloth sway. */
function rowDx(
  lm: PoseLandmarks,
  y: number,
  tiltDeg: number,
  leanDeg: number,
  trailDeg: number,
  swayPx: number,
): number {
  const headW = smoothstep(lm.neckY, lm.headTopY, y)
  if (lm.pivot === 'collar') {
    // Airborne: the collar is the fixed point; the pendulum trail grows
    // downward from the neck so the legs lag the swing, plus a tiny
    // counter-shift of the head above the collar.
    const trailW = smoothstep(lm.neckY, lm.contactY, y)
    return trailDeg * 0.5 * trailW - trailDeg * 0.06 * headW
  }
  const bendW = smoothstep(lm.contactY, lm.neckY, y)
  let dx = tiltDeg * 0.35 * headW + leanDeg * 0.5 * bendW
  if (lm.pivot === 'seat' && lm.hipY < CARD_SEAT_HIP_Y) {
    // Card sitting: below the seat contact only the shins sway gently
    // (<= 0.15 * lean), never cloth wobble.
    const shinW = smoothstep(lm.contactY, lm.contactY + 24, y)
    dx += leanDeg * 0.12 * shinW
  } else if (lm.pivot === 'feet') {
    // Standing / stretch only: jacket hem around the hips + top of the hair.
    const hemW = bump(lm.hipY, 28, y)
    const hairW = bump(lm.headTopY, 18, y)
    dx += swayPx * Math.min(1, hemW + 0.4 * hairW)
  }
  return dx
}

/**
 * Slices the pose into horizontal strips covering `0..WARP_SPRITE_H` and
 * computes each strip's warp. Inputs are clamped to the §9.4 bend limits;
 * pinned bands are returned as exact identity rows.
 */
export function computeWarpStrips(
  poseId: MascotPoseId,
  inputs: WarpInputs,
  stripH: number = WARP_STRIP_H,
): StripRowSample[] {
  const lm = POSE_LANDMARKS[poseId]
  const tilt = clamp(inputs.headTiltDeg, -MAX_HEAD_TILT_DEG, MAX_HEAD_TILT_DEG)
  const lean = clamp(inputs.leanDeg, -MAX_LEAN_DEG, MAX_LEAN_DEG)
  const trail = clamp(inputs.collarTrailDeg, -MAX_TRAIL_DEG, MAX_TRAIL_DEG)
  const sway =
    lm.pivot === 'feet' && !lm.hasProp ? clamp(inputs.clothSwayPx, -MAX_SWAY_PX, MAX_SWAY_PX) : 0
  const breath = inputs.enableBreathing === false ? 0 : clamp(inputs.breathPhase, -1, 1)
  const rowH = Number.isFinite(stripH) && stripH > 0 ? stripH : WARP_STRIP_H

  const strips: StripRowSample[] = []
  for (let sy = 0; sy < WARP_SPRITE_H; sy += rowH) {
    const sh = Math.min(rowH, WARP_SPRITE_H - sy)
    const y = sy + sh / 2
    if (isPinnedRow(lm, y)) {
      strips.push({ sy, sh, dx: 0, dy: 0, scaleX: 1, scaleY: 1 })
      continue
    }
    const chestW = chestBandWeight(lm, y)
    // Normalise `-0` so rows outside the chest band stay exact identity.
    const dy = -breath * 1.1 * chestW
    strips.push({
      sy,
      sh,
      dx: rowDx(lm, y, tilt, lean, trail, sway),
      dy: dy === 0 ? 0 : dy,
      scaleX: 1 + breath * 0.012 * chestW,
      scaleY: 1 + breath * 0.01 * chestW,
    })
  }
  return strips
}

/** One stitched destination rect in integer backing-store device pixels. */
export interface StitchedStripRect {
  /** Index into the source `strips` array. */
  srcSy: number
  srcSh: number
  scaleX: number
  dx: number
  /** Integer backing-store pixel top edge (inclusive). */
  y0: number
  /** Integer backing-store pixel bottom edge (exclusive). */
  y1: number
  /** Exact height `y1 - y0` in device pixels (> 0). */
  dh: number
}

/**
 * Converts float warp strips into edge-stitched integer backing-store device
 * pixel rows spanning `0..canvasH` (`Math.round(WARP_SPRITE_H * dpr)`), so
 * neighboring strips share zero transparent gaps and zero double-alpha overlaps
 * across any DPR (including fractional Windows 1.25 / 1.5 scaling).
 *
 * Row `i` owns `edge[i]..edge[i+1]` where `edge[i]` is the warped top of strip
 * `i` rounded to whole device pixels (clamped into the canvas). A monotonic
 * cursor guarantees `rects[0].y0 === 0`, `rects.at(-1).y1 === canvasH`,
 * `rects[k].y1 === rects[k + 1].y0`, and `dh > 0` for every emitted rect.
 */
export function computeStitchedStripRects(
  strips: readonly StripRowSample[],
  dpr: number,
  canvasH: number = Math.round(WARP_SPRITE_H * dpr),
): StitchedStripRect[] {
  if (strips.length === 0) return []
  const safeDpr = !Number.isFinite(dpr) || dpr <= 0 ? 1 : dpr
  const targetH = !Number.isFinite(canvasH) || canvasH <= 0
    ? Math.round(WARP_SPRITE_H * safeDpr)
    : canvasH
  // Warped top edge of every strip, rounded to a whole device-pixel row.
  const edges = new Array<number>(strips.length + 1)
  edges[0] = 0
  for (let i = 1; i < strips.length; i++) {
    edges[i] = clamp(Math.round((strips[i].sy + strips[i].dy) * safeDpr), 0, targetH)
  }
  edges[strips.length] = targetH
  const rects: StitchedStripRect[] = []
  let cursor = 0
  for (let i = 0; i < strips.length; i++) {
    const s = strips[i]
    const y0 = cursor
    // Math.max keeps the cursor monotonic even under extreme negative shifts;
    // the final edge is `targetH` so the last emitted row always reaches it.
    const y1 = Math.max(y0, edges[i + 1])
    if (y1 <= y0) continue
    cursor = y1
    rects.push({ srcSy: s.sy, srcSh: s.sh, scaleX: s.scaleX, dx: s.dx, y0, y1, dh: y1 - y0 })
  }
  return rects
}

/** Runtime physics values ready to be converted into clamped `WarpInputs`. */
export interface WarpMotionParams {
  timeSec: number
  vx: number
  cursorDx: number
  cursorDy: number
  laggedOmegaDegSec: number
  clothSwayPx: number
  isSitting: boolean
  isAirborne: boolean
  enableBreathing?: boolean
}

/**
 * Converts runtime motion (velocity, cursor, lagged pendulum omega, cloth
 * spring) into clamped warp inputs. Cursor proximity gates the head tilt the
 * same way `computeAliveIdle` does (`dist < 260`), sitting leans stay smaller,
 * and the collar trail exists only while airborne.
 */
export function computeWarpInputsFromMotion(params: WarpMotionParams): WarpInputs {
  const dist = Math.hypot(params.cursorDx, params.cursorDy)
  const prox = dist < 260 ? 1 - dist / 260 : 0
  const headTiltDeg = clamp(
    clamp(params.cursorDx / 110, -1, 1) * prox * MAX_HEAD_TILT_DEG,
    -MAX_HEAD_TILT_DEG,
    MAX_HEAD_TILT_DEG,
  )
  const leanRaw = (params.vx / 60) * (params.isSitting ? 0.45 : 1)
  const collarTrailDeg = params.isAirborne
    ? clamp(params.laggedOmegaDegSec * 0.05, -MAX_TRAIL_DEG, MAX_TRAIL_DEG)
    : 0
  return {
    breathPhase: Math.sin(params.timeSec * 1.75),
    headTiltDeg,
    leanDeg: clamp(leanRaw, -MAX_LEAN_DEG, MAX_LEAN_DEG),
    collarTrailDeg,
    clothSwayPx: clamp(params.clothSwayPx, -MAX_SWAY_PX, MAX_SWAY_PX),
    enableBreathing: params.enableBreathing,
  }
}

export function createClothSway(): ClothSwayState {
  return { x: 0, vx: 0 }
}

/**
 * Damped spring chasing a velocity-derived target, so the jacket hem and hair
 * trail horizontal motion with a small lag and settle like fabric. `dt` and
 * both state fields are clamped so extreme inputs stay finite and bounded.
 */
export function stepClothSway(state: ClothSwayState, velocityPxSec: number, dt: number): void {
  const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 1 / 30)
  const target = clamp(velocityPxSec * 0.012, -MAX_SWAY_PX, MAX_SWAY_PX)
  const k = 130
  const c = 14
  const ax = (target - state.x) * k - state.vx * c
  state.vx = clamp(state.vx + ax * safeDt, -90, 90)
  state.x = clamp(state.x + state.vx * safeDt, -MAX_SWAY_PX, MAX_SWAY_PX)
  if (!Number.isFinite(state.x) || !Number.isFinite(state.vx)) {
    state.x = 0
    state.vx = 0
  }
}
