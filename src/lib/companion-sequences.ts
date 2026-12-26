/**
 * Pure action-gated "On Twos" frame-sequence engine for the living companion
 * (Feature 007b, specs/007-companion-dock/mesh-warp-plan.md §10 & §12).
 *
 * Hand-painted action frames step crisply at 12 fps with zero cross-dissolve
 * (it ghosts the dark ink outlines), while the Canvas-2D strip soft-warp and
 * the physics stay at 60 fps on top. Frames for an action are fetched only
 * when that action first plays in living mode: mobile, reduced-motion and
 * save-data visitors keep the static pose sprites and fetch nothing extra.
 *
 * `frameUrls` holds the approved painted WebPs promoted to
 * `public/studio/mascot/`; helpers still fall back to the existing pose
 * sprites whenever a frame is not loaded, so nothing changes visually.
 * Zero DOM or React dependencies: unit-testable pure math.
 */

import { MASCOT_POSES, type MascotPoseId } from '@/lib/companion-dock'

/** Hand-drawn stepping rate: one painted frame every two 24 fps film frames. */
export const ON_TWOS_FPS = 12

export type ActionSequenceId =
  | 'walk'
  | 'jump'
  | 'fallRecover'
  | 'sitCard'
  | 'sitFloor'
  | 'wave'

export interface ActionSequenceDef {
  id: ActionSequenceId
  fps: number
  /** `true` for cycles (walk) that wrap; `false` plays once and holds/clamps. */
  loop: boolean
  /** `true` when playing the frames backwards is meaningful (sit -> stand up). */
  reversible: boolean
  /** Existing pose sprites used while the painted frames are not loaded. */
  fallbackPoses: readonly MascotPoseId[]
  /** Approved painted frames in play order; empty until promoted (§12 order). */
  frameUrls: readonly string[]
}

export const ACTION_SEQUENCES: Record<ActionSequenceId, ActionSequenceDef> = {
  // walk01..08.webp: Adham-approved 8-frame hand-painted walk cycle (240x320
  // RGBA, ~50.8 KB total), promoted to `public/studio/mascot/` in 007b.
  walk: {
    id: 'walk',
    fps: ON_TWOS_FPS,
    loop: true,
    reversible: false,
    fallbackPoses: ['walkA', 'walkB', 'walkC', 'walkB'],
    frameUrls: [
      '/studio/mascot/walk01.webp',
      '/studio/mascot/walk02.webp',
      '/studio/mascot/walk03.webp',
      '/studio/mascot/walk04.webp',
      '/studio/mascot/walk05.webp',
      '/studio/mascot/walk06.webp',
      '/studio/mascot/walk07.webp',
      '/studio/mascot/walk08.webp',
    ],
  },
  // sitCard01..03 / sitFloor01..03 / jump01..05 / fall01..08 + the 6 painted
  // in-betweens fall01b/02b/03b/04b/06b/07b.webp: the 25 verified 007b action
  // WebPs (~254.8 KB total, zero shirt holes, zero dark-mode halo), promoted to
  // `public/studio/mascot/` in 007b batches 11 (19) and 14 (in-betweens).
  sitCard: {
    id: 'sitCard',
    fps: ON_TWOS_FPS,
    loop: false,
    reversible: true,
    fallbackPoses: ['crouchDown', 'sitLaptop'],
    // 00 and 02b (feature 010): the knees giving on landing, and the weight
    // going back onto the edge before the arms come down.
    frameUrls: [
      '/studio/mascot/sitCard00.webp',
      '/studio/mascot/sitCard01.webp',
      '/studio/mascot/sitCard02.webp',
      '/studio/mascot/sitCard02b.webp',
      '/studio/mascot/sitCard03.webp',
    ],
  },
  sitFloor: {
    id: 'sitFloor',
    fps: ON_TWOS_FPS,
    loop: false,
    reversible: true,
    fallbackPoses: ['crouchDown', 'sitFloorLaptopA'],
    // 00 (feature 010): the knees bend before he is down on his heels.
    frameUrls: [
      '/studio/mascot/sitFloor00.webp',
      '/studio/mascot/sitFloor01.webp',
      '/studio/mascot/sitFloor01b.webp',
      '/studio/mascot/sitFloor02.webp',
      '/studio/mascot/sitFloor02b.webp',
      '/studio/mascot/sitFloor03.webp',
    ],
  },
  jump: {
    id: 'jump',
    fps: ON_TWOS_FPS,
    loop: false,
    reversible: false,
    fallbackPoses: ['crouchDown', 'jumpFall'],
    frameUrls: [
      '/studio/mascot/jump00.webp',
      '/studio/mascot/jump01.webp',
      '/studio/mascot/jump02.webp',
      '/studio/mascot/jump03.webp',
      '/studio/mascot/jump04.webp',
      '/studio/mascot/jump05.webp',
      '/studio/mascot/jump05b.webp',
    ],
  },
  fallRecover: {
    id: 'fallRecover',
    fps: ON_TWOS_FPS,
    loop: false,
    reversible: false,
    fallbackPoses: ['fallOnFloor', 'getUpPush', 'dustOff', 'dustOffB'],
    frameUrls: [
      '/studio/mascot/fall01.webp',
      '/studio/mascot/fall01b.webp',
      '/studio/mascot/fall02.webp',
      '/studio/mascot/fall02b.webp',
      '/studio/mascot/fall03.webp',
      '/studio/mascot/fall03b.webp',
      '/studio/mascot/fall04.webp',
      '/studio/mascot/fall04b.webp',
      '/studio/mascot/fall05.webp',
      '/studio/mascot/fall06.webp',
      '/studio/mascot/fall06b.webp',
      '/studio/mascot/fall07.webp',
      '/studio/mascot/fall07b.webp',
      '/studio/mascot/fall08.webp',
    ],
  },
  // wave01..03.webp: batch 21 locked-body wrist swing. All three (and the
  // regenerated `wave`/`waveB` pose sprites) are baked from the exact same
  // waveB master body, so the greeting can never teleport his left arm out
  // of its pocket or flash teeth the way the old mismatched pair did.
  wave: {
    id: 'wave',
    fps: 9,
    loop: true,
    reversible: false,
    fallbackPoses: ['wave', 'waveB'],
    frameUrls: [
      '/studio/mascot/wave01.webp',
      '/studio/mascot/wave02.webp',
      '/studio/mascot/wave03.webp',
      // The arm on its way up; played backwards on the way down.
      '/studio/mascot/waveUp1.webp',
      '/studio/mascot/waveUp2.webp',
    ],
  },
}

/**
 * Crisp on-twos frame stepping (no cross-dissolve): which frame index should
 * be on screen after `elapsedSec` at `fps`. Looping sequences wrap; one-shot
 * sequences clamp on the last frame; `reverse` plays them backwards (used for
 * stand-up, which is the sit-down run reversed). Non-finite time, dead frame
 * counts and dead frame rates all resolve safely to frame `0`.
 */
export function sampleOnTwosFrame(
  elapsedSec: number,
  frameCount: number,
  fps: number = ON_TWOS_FPS,
  loop: boolean = true,
  reverse: boolean = false,
): number {
  if (frameCount <= 1 || !Number.isFinite(elapsedSec) || fps <= 0) return 0
  const stepped = Math.floor(Math.max(0, elapsedSec) * fps)
  let idx = loop ? stepped % frameCount : Math.min(stepped, frameCount - 1)
  if (reverse) idx = frameCount - 1 - idx
  return idx
}

export type JumpPhase = 'anticipation' | 'airborne' | 'landing'

/**
 * Maps jump physics state to the 7-frame hand-painted jump sequence:
 * 0 knees bending -> 1 anticipation crouch -> 2 takeoff -> 3 apex tuck ->
 * 4 falling -> 5 land squash -> 6 rising out of it. On the ground `progress`
 * (0 to 1 through the crouch or the landing) picks the frame.
 */
export function selectJumpFrameIndex(vy: number, phase: JumpPhase, progress = 0): number {
  if (phase === 'anticipation') return progress < 0.4 ? 0 : 1
  if (phase === 'landing') return progress < 0.55 ? 5 : 6
  if (!Number.isFinite(vy) || Math.abs(vy) <= 180) return 3
  return vy < -180 ? 2 : 4
}

export type FallRecoverActivity = 'fallOnFloor' | 'getUpPush' | 'dustOff' | 'angry'

/**
 * Maps the post-throw recovery activities to the 14-frame upset acting arc
 * (8 key poses + 6 painted in-betweens, 007b batch 14). Batch 17 retimed every
 * beat to true snappy on-twos film pacing (~8.7–10.5 fps, matching `walk`),
 * holding only on intentional acting beats; batch 22 slows getUpPush to
 * natural human weight-transfer pacing; split points still match the
 * physical acting curves in `computePaintedActionTransform` so each painted
 * frame owns the beat its motion curve is driving:
 * fallOnFloor (0.76s): 0 shock impact+shudder -> 1 rolling-up wince ->
 *   2 propped "really?!" acting hold -> 3 rolling legs sideways into kneel
 * getUpPush   (0.64s): 4 stern kneel coil -> 5 mid-push lunge ->
 *   6 crouched push -> 7 rising nearly upright (160ms/frame = 6.25 fps)
 * dustOff     (1.36s): 8 exhale settle -> 9/10 brush sleeve x3 ->
 *   11/12 brush trousers x3 (95ms/stroke = 10.5 fps)
 * angry       (1.15s): 13 dry unimpressed side-eye glare
 */
export function selectFallRecoverFrameIndex(
  activity: FallRecoverActivity,
  elapsedInActivitySec: number,
): number {
  const t = Number.isFinite(elapsedInActivitySec) ? Math.max(0, elapsedInActivitySec) : 0
  if (activity === 'fallOnFloor') {
    if (t < 0.13) return 0 // fall01: impact bounce + shudder
    if (t < 0.25) return 1 // fall01b: rolling-up wince
    if (t < 0.62) return 2 // fall02: propped "really?!" acting hold
    return 3 // fall02b: rolling legs sideways into kneel
  }
  if (activity === 'getUpPush') {
    if (t < 0.16) return 4 // fall03: stern kneel
    if (t < 0.32) return 5 // fall03b: mid-push lunge, back knee lifted
    if (t < 0.48) return 6 // fall04: crouched push
    return 7 // fall04b: rising nearly upright
  }
  if (activity === 'dustOff') {
    if (t < 0.22) return 8 // fall05: exasperated stand exhale
    if (t < 0.79) {
      // 3 brisk sleeve-brush strokes synced to sin(bt * pi / 0.095)
      return Math.floor((t - 0.22) / 0.095) % 2 === 0 ? 9 : 10
    }
    // 3 brisk trouser-brush strokes synced to sin(bt * pi / 0.095)
    return Math.floor((t - 0.79) / 0.095) % 2 === 0 ? 11 : 12
  }
  return 13 // fall08: dry unimpressed side-eye glare
}

/** Frame source resolution: painted sequence frame when ready, pose otherwise. */
export interface ResolvedSequenceFrame {
  src: string
  /** `true` only when `src` is a loaded painted action frame, never a pose. */
  isSequenceFrame: boolean
  /** Closest pose for the same moment; also the warp landmark provider. */
  fallbackPose: MascotPoseId
}

/** Seconds each painted arm-raising frame is held, on the way up and down. */
export const WAVE_ARM_STEP_SEC = 0.1

/**
 * The whole greeting: the arm comes up (3, 4), the wrist swings in a 4-beat
 * ping-pong at 9 fps (neutral -> inward -> neutral -> outward, batch 21), and
 * the arm goes back down (4, 3) so he ends on the resting pose instead of
 * dropping his hand in one frame. Dead time reads as the start of the wave.
 */
export function selectWaveFrameIndex(elapsedInActivitySec: number, durationSec: number): number {
  const t = Number.isFinite(elapsedInActivitySec) ? Math.max(0, elapsedInActivitySec) : 0
  const left = durationSec - t
  if (t < WAVE_ARM_STEP_SEC || left <= WAVE_ARM_STEP_SEC) return 3
  if (t < WAVE_ARM_STEP_SEC * 2 || left <= WAVE_ARM_STEP_SEC * 2) return 4
  const pattern = [1, 0, 1, 2] as const
  return pattern[Math.floor((t - WAVE_ARM_STEP_SEC * 2) * 9) % pattern.length]
}

/**
 * Resolves the image to draw for one sequence moment. Returns the painted
 * frame URL only when the sequence has frames, the clamped index resolves to
 * one, and it is already in `loadedUrls` — otherwise the matching fallback
 * pose sprite, so an in-flight or missing frame never flashes or stalls.
 */
export function resolveSequenceFrameSrc(
  seq: ActionSequenceDef,
  frameIdx: number,
  loadedUrls: ReadonlySet<string>,
): ResolvedSequenceFrame {
  const poseIdx = Math.min(Math.max(frameIdx, 0), seq.fallbackPoses.length - 1)
  const fallbackPose = seq.fallbackPoses[poseIdx] ?? seq.fallbackPoses[0]
  if (seq.frameUrls.length > 0) {
    const urlIdx = Math.min(Math.max(frameIdx, 0), seq.frameUrls.length - 1)
    const url = seq.frameUrls[urlIdx]
    if (url && loadedUrls.has(url)) {
      return { src: url, isSequenceFrame: true, fallbackPose }
    }
  }
  return { src: MASCOT_POSES[fallbackPose].src, isSequenceFrame: false, fallbackPose }
}

/** Source-pixel row where every grounded frame's feet end (240x320 art). */
export const FRAME_FOOT_BASELINE = 308

/**
 * Painted frames whose feet end above the shared baseline (measured from the
 * alpha channel): mid-air tucks. Drawn as-is they hovered 24–42 px over the
 * body anchor, so the figure seemed to float before touching down.
 */
const FRAME_FOOT_BOTTOM: Readonly<Record<string, number>> = {
  '/studio/mascot/jump03.webp': 266,
  '/studio/mascot/jump04.webp': 284,
}

/**
 * How far (as a fraction of the frame height) a painted frame must be drawn
 * lower so its feet meet the body anchor. 0 for every baseline frame.
 */
export function frameFootDropRatio(url: string | undefined): number {
  if (!url) return 0
  const bottom = FRAME_FOOT_BOTTOM[url]
  if (bottom === undefined) return 0
  return Math.max(0, FRAME_FOOT_BASELINE - bottom) / 320
}
