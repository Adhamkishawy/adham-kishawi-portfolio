import type { SeasonId } from '@/lib/seasons'

export type MascotRigPose = 'idle' | 'walk' | 'wave' | 'point' | 'thinking' | 'yawn' | 'coffee'
export type MascotMood = 'day' | 'night'
export type MascotSeason = SeasonId

export interface MascotRigState {
  pose: MascotRigPose
  mood: MascotMood
  season: MascotSeason
  facing: 1 | -1
  clockMs: number
  walkPhase: number
  blinkFactor: number
  gazeX: number
  gazeY: number
  sunglassesMode: 'worn' | 'clipped'
  holdingMug: boolean
  yawnProgress: number
  yawnCompleted?: boolean
}

export interface MascotRigInput {
  targetPose: MascotRigPose
  mood: MascotMood
  season: MascotSeason
  facing: 1 | -1
  targetGazeX: number
  targetGazeY: number
  isMoving: boolean
}

export interface MascotSkeletonPose {
  breatheY: number
  torsoTilt: number
  headBobY: number
  headTilt: number
  legAngleL: number
  legAngleR: number
  armAngleL: number
  armAngleR: number
  forearmAngleL: number
  forearmAngleR: number
  mouthOpen: number
}

const MAX_DT_MS = 50
const YAWN_DURATION_MS = 1400
const BLINK_PERIOD_MS = 4200
const BLINK_WINDOW_MS = 150

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value
}

function damp(current: number, target: number, lambda: number, dtSec: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dtSec))
}

function computeBlink(clockMs: number): number {
  const phase = clockMs % BLINK_PERIOD_MS
  const start = BLINK_PERIOD_MS - BLINK_WINDOW_MS
  if (phase < start) return 0
  const norm = (phase - start) / BLINK_WINDOW_MS
  return Math.sin(norm * Math.PI)
}

/** Create the initial deterministic cut-out rig state (`specs/006-mascot-runtime/data-model.md` §1). */
export function createInitialRigState(mood: MascotMood, season: MascotSeason): MascotRigState {
  return {
    pose: 'idle',
    mood,
    season,
    facing: 1,
    clockMs: 0,
    walkPhase: 0,
    blinkFactor: 0,
    gazeX: 0,
    gazeY: 0,
    sunglassesMode: mood === 'night' ? 'clipped' : 'worn',
    holdingMug: mood === 'night',
    yawnProgress: 0,
  }
}

/** Advance rig state by clamped `dtMs` (`<= 50 ms`) without allocating arrays or closures. */
export function stepRigState(
  prev: MascotRigState,
  input: MascotRigInput,
  rawDtMs: number,
): MascotRigState {
  const dtMs = clamp(Number.isFinite(rawDtMs) ? rawDtMs : 16.67, 0, MAX_DT_MS)
  const dtSec = dtMs / 1000
  const clockMs = prev.clockMs + dtMs

  const clampedTargetX = clamp(Number.isFinite(input.targetGazeX) ? input.targetGazeX : 0, -1, 1)
  const clampedTargetY = clamp(Number.isFinite(input.targetGazeY) ? input.targetGazeY : 0, -1, 1)
  const gazeX = damp(prev.gazeX, clampedTargetX, 12, dtSec)
  const gazeY = damp(prev.gazeY, clampedTargetY, 12, dtSec)

  const sunglassesMode: 'worn' | 'clipped' = input.mood === 'night' ? 'clipped' : 'worn'
  const holdingMug = input.mood === 'night' || input.targetPose === 'coffee'

  // Single-shot Night yawn: plays from 0 -> 1 over YAWN_DURATION_MS, then settles to 'idle'
  // until input.targetPose leaves 'yawn'.
  let pose: MascotRigPose = input.isMoving ? 'walk' : input.targetPose
  let yawnProgress = prev.yawnProgress
  let yawnCompleted = Boolean(prev.yawnCompleted)
  if (input.mood === 'day' || input.targetPose !== 'yawn') {
    yawnProgress = 0
    yawnCompleted = false
  } else if (input.isMoving) {
    yawnProgress = 0
  } else if (yawnCompleted) {
    pose = 'idle'
    yawnProgress = 0
  } else {
    yawnProgress = prev.yawnProgress + dtMs / YAWN_DURATION_MS
    if (yawnProgress >= 1) {
      yawnProgress = 0
      yawnCompleted = true
      pose = 'idle'
    }
  }

  const walkPhase = input.isMoving ? (prev.walkPhase + dtSec * 8.5) % (Math.PI * 2) : 0

  return {
    pose,
    mood: input.mood,
    season: input.season,
    facing: input.facing,
    clockMs,
    walkPhase,
    blinkFactor: computeBlink(clockMs),
    gazeX,
    gazeY,
    sunglassesMode,
    holdingMug,
    yawnProgress,
    yawnCompleted,
  }
}

/** Resolve FK bone angles and local offsets from `MascotRigState`. */
export function computeSkeletonPose(state: MascotRigState): MascotSkeletonPose {
  const tSec = state.clockMs / 1000
  const breathe = Math.sin(tSec * 2.1)
  const breatheY = breathe * 1.6

  let torsoTilt = state.gazeX * 0.03
  let headBobY = breatheY * 0.7
  let headTilt = state.gazeX * 0.06
  let legAngleL = 0
  let legAngleR = 0
  let armAngleL = 0.08 + breathe * 0.02
  let armAngleR = state.holdingMug ? -0.32 : -0.08 - breathe * 0.02
  let forearmAngleL = 0.12
  let forearmAngleR = state.holdingMug ? -0.82 : -0.1
  let mouthOpen = 0

  if (state.pose === 'walk') {
    const stride = Math.sin(state.walkPhase)
    legAngleL = stride * 0.42
    legAngleR = -stride * 0.42
    headBobY += Math.abs(Math.cos(state.walkPhase)) * -3.0
    torsoTilt += stride * 0.03
    armAngleL = -stride * 0.34
    if (!state.holdingMug) {
      armAngleR = stride * 0.34
    }
  } else if (state.pose === 'wave') {
    armAngleL = -0.95
    forearmAngleL = -1.25 + Math.sin(tSec * 7.5) * 0.25
    mouthOpen = 0.35
  } else if (state.pose === 'point') {
    armAngleL = -0.78
    forearmAngleL = -0.35
    headTilt = 0.05
  } else if (state.pose === 'thinking') {
    armAngleR = -0.58
    forearmAngleR = -1.45
    headTilt = -0.1
  } else if (state.pose === 'yawn') {
    const bell = Math.sin(clamp(state.yawnProgress, 0, 1) * Math.PI)
    mouthOpen = bell * 0.85
    headTilt = -0.14 * bell
    armAngleL = -0.55 * bell
    forearmAngleL = -1.15 * bell
  } else if (state.pose === 'coffee') {
    armAngleR = -0.45
    forearmAngleR = -0.98
  }

  return {
    breatheY,
    torsoTilt,
    headBobY,
    headTilt,
    legAngleL,
    legAngleR,
    armAngleL,
    armAngleR,
    forearmAngleL,
    forearmAngleR,
    mouthOpen,
  }
}
