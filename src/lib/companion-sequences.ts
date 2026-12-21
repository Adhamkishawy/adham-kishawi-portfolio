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

export type ActionSequenceId = 'walk' | 'jump' | 'fallRecover' | 'sitCard' | 'sitFloor'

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
  // sitCard01..03 / sitFloor01..03 / jump01..05 / fall01..08.webp: the 19
  // verified 007b action WebPs (~191.4 KB total, zero shirt holes, zero
  // dark-mode halo), promoted to `public/studio/mascot/` in 007b batch 11.
  sitCard: {
    id: 'sitCard',
    fps: ON_TWOS_FPS,
    loop: false,
    reversible: true,
    fallbackPoses: ['crouchDown', 'sitLaptop'],
    frameUrls: [
      '/studio/mascot/sitCard01.webp',
      '/studio/mascot/sitCard02.webp',
      '/studio/mascot/sitCard03.webp',
    ],
  },
  sitFloor: {
    id: 'sitFloor',
    fps: ON_TWOS_FPS,
    loop: false,
    reversible: true,
    fallbackPoses: ['crouchDown', 'sitFloorLaptopA'],
    frameUrls: [
      '/studio/mascot/sitFloor01.webp',
      '/studio/mascot/sitFloor02.webp',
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
      '/studio/mascot/jump01.webp',
      '/studio/mascot/jump02.webp',
      '/studio/mascot/jump03.webp',
      '/studio/mascot/jump04.webp',
      '/studio/mascot/jump05.webp',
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
      '/studio/mascot/fall02.webp',
      '/studio/mascot/fall03.webp',
      '/studio/mascot/fall04.webp',
      '/studio/mascot/fall05.webp',
      '/studio/mascot/fall06.webp',
      '/studio/mascot/fall07.webp',
      '/studio/mascot/fall08.webp',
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
 * Maps jump physics state to the 5-frame hand-painted jump sequence:
 * 0 anticipation crouch -> 1 takeoff -> 2 apex tuck -> 3 falling -> 4 land squash.
 */
export function selectJumpFrameIndex(vy: number, phase: JumpPhase): number {
  if (phase === 'anticipation') return 0
  if (phase === 'landing') return 4
  if (!Number.isFinite(vy) || Math.abs(vy) <= 180) return 2
  return vy < -180 ? 1 : 3
}

export type FallRecoverActivity = 'fallOnFloor' | 'getUpPush' | 'dustOff' | 'angry'

/**
 * Maps the post-throw recovery activities to the 8-frame upset acting sequence.
 * Batch 13 split points match the physical acting curves in
 * `computePaintedActionTransform` so each painted frame owns the beat its
 * motion curve is driving:
 * fallOnFloor (1.25s): 0 shock impact+shudder -> 1 propped "really?!" exhale
 * getUpPush   (0.92s): 2 stern kneel coil -> 3 effortful rise
 * dustOff     (1.65s): 4 exhale settle -> 5 brush sleeve x3 -> 6 brush trousers x3
 * angry       (1.45s): 7 dry unimpressed side-eye glare
 */
export function selectFallRecoverFrameIndex(
  activity: FallRecoverActivity,
  elapsedInActivitySec: number,
): number {
  const t = Number.isFinite(elapsedInActivitySec) ? Math.max(0, elapsedInActivitySec) : 0
  if (activity === 'fallOnFloor') return t < 0.48 ? 0 : 1
  if (activity === 'getUpPush') return t < 0.46 ? 2 : 3
  if (activity === 'dustOff') {
    if (t < 0.35) return 4
    return t < 1.0 ? 5 : 6
  }
  return 7
}

/** Frame source resolution: painted sequence frame when ready, pose otherwise. */
export interface ResolvedSequenceFrame {
  src: string
  /** `true` only when `src` is a loaded painted action frame, never a pose. */
  isSequenceFrame: boolean
  /** Closest pose for the same moment; also the warp landmark provider. */
  fallbackPose: MascotPoseId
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
