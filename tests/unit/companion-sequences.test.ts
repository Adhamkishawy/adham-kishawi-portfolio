import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { MASCOT_POSES, type MascotPoseId } from '@/lib/companion-dock'
import {
  ACTION_SEQUENCES,
  ON_TWOS_FPS,
  resolveSequenceFrameSrc,
  sampleOnTwosFrame,
  selectFallRecoverFrameIndex,
  selectJumpFrameIndex,
  type ActionSequenceDef,
  type ActionSequenceId,
} from '@/lib/companion-sequences'

const ROOT = join(import.meta.dirname, '..', '..')

const SEQ_IDS = Object.keys(ACTION_SEQUENCES) as ActionSequenceId[]

function makeSeq(overrides: Partial<ActionSequenceDef>): ActionSequenceDef {
  return {
    id: 'jump',
    fps: ON_TWOS_FPS,
    loop: false,
    reversible: false,
    fallbackPoses: ['crouchDown', 'jumpFall'],
    frameUrls: [],
    ...overrides,
  }
}

describe('On-twos action sequence engine (companion-sequences, 007b)', () => {
  it('defines all 5 action sequences with sane fps and valid fallback poses', () => {
    expect(SEQ_IDS.sort()).toEqual(['fallRecover', 'jump', 'sitCard', 'sitFloor', 'walk'])
    for (const id of SEQ_IDS) {
      const seq = ACTION_SEQUENCES[id]
      expect(seq.id, `${id} self id`).toBe(id)
      expect(seq.fps, `${id} fps`).toBeGreaterThan(0)
      expect(seq.fallbackPoses.length, `${id} fallbackPoses`).toBeGreaterThan(0)
      for (const pose of seq.fallbackPoses) {
        expect(Object.keys(MASCOT_POSES), `${id} fallback pose ${pose}`).toContain(pose)
      }
    }
    // §10/§12 semantics: only the walk cycle loops; sits play reversed to stand up.
    expect(ACTION_SEQUENCES.walk.loop).toBe(true)
    expect(ACTION_SEQUENCES.walk.reversible).toBe(false)
    expect(ACTION_SEQUENCES.sitCard.loop).toBe(false)
    expect(ACTION_SEQUENCES.sitCard.reversible).toBe(true)
    expect(ACTION_SEQUENCES.sitFloor.loop).toBe(false)
    expect(ACTION_SEQUENCES.sitFloor.reversible).toBe(true)
  })

  it('steps crisply on twos and wraps while looping', () => {
    const frames = 8
    expect(sampleOnTwosFrame(0, frames)).toBe(0)
    expect(sampleOnTwosFrame(1 / ON_TWOS_FPS, frames)).toBe(1)
    expect(sampleOnTwosFrame(0.5, frames)).toBe(6) // 0.5 s * 12 = 6
    expect(sampleOnTwosFrame(8 / ON_TWOS_FPS, frames)).toBe(0) // wraps cleanly
    expect(sampleOnTwosFrame(8 / ON_TWOS_FPS + 3 / ON_TWOS_FPS, frames)).toBe(3)
    // Crisp stepping: no sub-frame drift between frame boundaries.
    expect(sampleOnTwosFrame(1.999 / ON_TWOS_FPS, frames)).toBe(1)
  })

  it('clamps on the last frame when not looping', () => {
    expect(sampleOnTwosFrame(0, 5, ON_TWOS_FPS, false)).toBe(0)
    expect(sampleOnTwosFrame(1 / ON_TWOS_FPS, 5, ON_TWOS_FPS, false)).toBe(1)
    expect(sampleOnTwosFrame(10, 5, ON_TWOS_FPS, false)).toBe(4)
    // Non-finite time is a dead input, not "the end" (see dead-inputs test).
    expect(sampleOnTwosFrame(Number.POSITIVE_INFINITY, 5, ON_TWOS_FPS, false)).toBe(0)
  })

  it('plays reversed for stand-up (reversible sit sequences)', () => {
    // Non-looping reverse: starts on the last (seated) frame, ends standing.
    expect(sampleOnTwosFrame(0, 4, ON_TWOS_FPS, false, true)).toBe(3)
    expect(sampleOnTwosFrame(10, 4, ON_TWOS_FPS, false, true)).toBe(0)
    // Looping + reverse stays inside range.
    expect(sampleOnTwosFrame(5 / ON_TWOS_FPS, 4, ON_TWOS_FPS, true, true)).toBe(2)
  })

  it('returns frame 0 for dead inputs', () => {
    expect(sampleOnTwosFrame(0, 0)).toBe(0)
    expect(sampleOnTwosFrame(0, 1)).toBe(0)
    expect(sampleOnTwosFrame(Number.NaN, 8)).toBe(0)
    expect(sampleOnTwosFrame(-3, 8)).toBe(0) // negative time reads as 0
    // Negative time still reads as t=0; reversed playback of t=0 shows the
    // LAST frame (stand-up starts seated), which is the correct §10 semantic.
    expect(sampleOnTwosFrame(-3, 8, ON_TWOS_FPS, false, true)).toBe(7)
    expect(sampleOnTwosFrame(1, 8, 0)).toBe(0)
    expect(sampleOnTwosFrame(1, 8, -12)).toBe(0)
  })

  it('honours a custom fps (24 fps video-rate stepping)', () => {
    expect(sampleOnTwosFrame(0.5, 16, 24)).toBe(12)
    expect(sampleOnTwosFrame(16 / 24, 16, 24)).toBe(0) // wrap
  })

  it('hits all 3 sit frames in order across one 360ms beat at 8.5 fps (batch 12)', () => {
    const SIT_FPS = 8.5
    const beatSec = 0.36
    const forward: number[] = []
    const reversed: number[] = []
    // Sample every animation frame across [0, 0.36): each painted sit frame
    // must own at least one full ~117.6ms slot, played in order.
    for (let t = 0; t < beatSec; t += 1 / 60) {
      forward.push(sampleOnTwosFrame(t, 3, SIT_FPS, false, false))
      reversed.push(sampleOnTwosFrame(t, 3, SIT_FPS, false, true))
    }
    expect([...new Set(forward)], 'crouchToSit order').toEqual([0, 1, 2])
    expect([...new Set(reversed)], 'crouchToStand order').toEqual([2, 1, 0])
    // The whole run fits inside the 360ms state-machine timeout
    // (3 / 8.5 ≈ 353ms), so frame 3 is never cut off mid-read.
    expect(sampleOnTwosFrame(0.355, 3, SIT_FPS, false, false)).toBe(2)
    expect(sampleOnTwosFrame(0.355, 3, SIT_FPS, false, true)).toBe(0)
  })

  it('promotes all 27 approved action frames with exact paths and on-disk files', () => {
    // 007b batch 11 promotion: walk01..08, sitCard01..03, sitFloor01..03,
    // jump01..05 and fall01..08.webp (27 painted WebPs) are approved and
    // shipped from `public/studio/mascot/`.
    const expected: Record<ActionSequenceId, readonly string[]> = {
      walk: [
        '/studio/mascot/walk01.webp',
        '/studio/mascot/walk02.webp',
        '/studio/mascot/walk03.webp',
        '/studio/mascot/walk04.webp',
        '/studio/mascot/walk05.webp',
        '/studio/mascot/walk06.webp',
        '/studio/mascot/walk07.webp',
        '/studio/mascot/walk08.webp',
      ],
      sitCard: [
        '/studio/mascot/sitCard01.webp',
        '/studio/mascot/sitCard02.webp',
        '/studio/mascot/sitCard03.webp',
      ],
      sitFloor: [
        '/studio/mascot/sitFloor01.webp',
        '/studio/mascot/sitFloor02.webp',
        '/studio/mascot/sitFloor03.webp',
      ],
      jump: [
        '/studio/mascot/jump01.webp',
        '/studio/mascot/jump02.webp',
        '/studio/mascot/jump03.webp',
        '/studio/mascot/jump04.webp',
        '/studio/mascot/jump05.webp',
      ],
      fallRecover: [
        '/studio/mascot/fall01.webp',
        '/studio/mascot/fall02.webp',
        '/studio/mascot/fall03.webp',
        '/studio/mascot/fall04.webp',
        '/studio/mascot/fall05.webp',
        '/studio/mascot/fall06.webp',
        '/studio/mascot/fall07.webp',
        '/studio/mascot/fall08.webp',
      ],
    }
    let promotedTotal = 0
    for (const id of Object.keys(expected) as ActionSequenceId[]) {
      const seq = ACTION_SEQUENCES[id]
      expect(seq.frameUrls, `${id} promoted frames`).toEqual(expected[id])
      promotedTotal += seq.frameUrls.length
      for (const url of seq.frameUrls) {
        const fullPath = join(ROOT, 'public', url)
        expect(existsSync(fullPath), `${url} exists`).toBe(true)
        const size = statSync(fullPath).size
        expect(size, `${url} > 1 KB`).toBeGreaterThan(1_000)
        expect(size, `${url} < 18 KB`).toBeLessThan(18_000)
      }
    }
    // 8 + 3 + 3 + 5 + 8: every painted 007b WebP is live in the dock.
    expect(promotedTotal).toBe(27)
    // In-flight safety: an unloaded painted frame still resolves to the pose
    // sprite, so a decoding cycle never flashes or stalls.
    const fallback = resolveSequenceFrameSrc(ACTION_SEQUENCES.walk, 2, new Set())
    expect(fallback.isSequenceFrame).toBe(false)
    expect(fallback.fallbackPose).toBe<MascotPoseId>('walkC')
    expect(fallback.src).toBe(MASCOT_POSES.walkC.src)
    // The same moment draws the painted frame once it is in loadedUrls.
    const painted = resolveSequenceFrameSrc(
      ACTION_SEQUENCES.walk,
      2,
      new Set(ACTION_SEQUENCES.walk.frameUrls),
    )
    expect(painted.isSequenceFrame).toBe(true)
    expect(painted.src).toBe('/studio/mascot/walk03.webp')
  })

  it('falls back when the painted frame exists but is not in loadedUrls', () => {
    const seq = makeSeq({ fallbackPoses: ['crouchDown', 'sitLaptop'], frameUrls: ['/f/0.webp', '/f/1.webp'] })
    const out = resolveSequenceFrameSrc(seq, 1, new Set(['/f/0.webp']))
    expect(out.isSequenceFrame).toBe(false)
    expect(out.fallbackPose).toBe<MascotPoseId>('sitLaptop')
    expect(out.src).toBe(MASCOT_POSES.sitLaptop.src)
  })

  it('returns the loaded painted frame when ready', () => {
    const seq = makeSeq({ frameUrls: ['/f/0.webp', '/f/1.webp'] })
    const out = resolveSequenceFrameSrc(seq, 1, new Set(['/f/0.webp', '/f/1.webp']))
    expect(out).toEqual({
      src: '/f/1.webp',
      isSequenceFrame: true,
      fallbackPose: 'jumpFall',
    })
  })

  it('clamps out-of-range and negative frame indices safely', () => {
    const seq = makeSeq({
      fallbackPoses: ['fallOnFloor', 'getUpPush', 'dustOff', 'dustOffB'],
      frameUrls: ['/f/0.webp'],
    })
    // frameIdx beyond both arrays: clamps to the last entries.
    expect(resolveSequenceFrameSrc(seq, 99, new Set(['/f/0.webp']))).toEqual({
      src: '/f/0.webp',
      isSequenceFrame: true,
      fallbackPose: 'dustOffB',
    })
    // Negative frameIdx reads as frame 0; URL not loaded -> pose fallback.
    const neg = resolveSequenceFrameSrc(seq, -7, new Set())
    expect(neg.isSequenceFrame).toBe(false)
    expect(neg.fallbackPose).toBe<MascotPoseId>('fallOnFloor')
    expect(neg.src).toBe(MASCOT_POSES.fallOnFloor.src)
  })
})

describe('Jump frame selection (selectJumpFrameIndex, 007b batch 11)', () => {
  it('pins the anticipation crouch and land squash frames by phase', () => {
    expect(selectJumpFrameIndex(0, 'anticipation')).toBe(0) // jump01 crouch
    expect(selectJumpFrameIndex(-900, 'anticipation')).toBe(0) // vy ignored
    expect(selectJumpFrameIndex(0, 'landing')).toBe(4) // jump05 squash
    expect(selectJumpFrameIndex(600, 'landing')).toBe(4) // vy ignored
  })

  it('tracks the physics while airborne: takeoff, apex tuck, falling', () => {
    expect(selectJumpFrameIndex(-600, 'airborne')).toBe(1) // rising fast -> takeoff
    expect(selectJumpFrameIndex(-221, 'airborne')).toBe(1) // still rising
    expect(selectJumpFrameIndex(-220, 'airborne')).toBe(2) // apex boundary
    expect(selectJumpFrameIndex(0, 'airborne')).toBe(2) // apex tuck
    expect(selectJumpFrameIndex(220, 'airborne')).toBe(2) // apex boundary
    expect(selectJumpFrameIndex(221, 'airborne')).toBe(3) // falling fast
    expect(selectJumpFrameIndex(900, 'airborne')).toBe(3) // terminal descent
  })

  it('treats dead vy inputs as the apex tuck, never a wrong frame', () => {
    expect(selectJumpFrameIndex(Number.NaN, 'airborne')).toBe(2)
    expect(selectJumpFrameIndex(Number.POSITIVE_INFINITY, 'airborne')).toBe(2)
    expect(selectJumpFrameIndex(Number.NEGATIVE_INFINITY, 'airborne')).toBe(2)
  })
})

describe('Fall-recover acting arc (selectFallRecoverFrameIndex, 007b batch 11)', () => {
  it('plays the 2-beat fallOnFloor shock -> propped "really?!" arc', () => {
    expect(selectFallRecoverFrameIndex('fallOnFloor', 0)).toBe(0) // shock!
    expect(selectFallRecoverFrameIndex('fallOnFloor', 0.44)).toBe(0) // still frame 0
    expect(selectFallRecoverFrameIndex('fallOnFloor', 0.45)).toBe(1) // propped up
    expect(selectFallRecoverFrameIndex('fallOnFloor', 1.15)).toBe(1) // activity ends
  })

  it('plays the 2-beat getUpPush kneel -> grumpy rise arc', () => {
    expect(selectFallRecoverFrameIndex('getUpPush', 0)).toBe(2) // stern kneel
    expect(selectFallRecoverFrameIndex('getUpPush', 0.33)).toBe(2)
    expect(selectFallRecoverFrameIndex('getUpPush', 0.34)).toBe(3) // grumpy rise
    expect(selectFallRecoverFrameIndex('getUpPush', 0.68)).toBe(3)
  })

  it('plays the 3-beat dustOff stand -> sleeve -> trousers arc', () => {
    expect(selectFallRecoverFrameIndex('dustOff', 0)).toBe(4) // exasperated stand
    expect(selectFallRecoverFrameIndex('dustOff', 0.31)).toBe(4)
    expect(selectFallRecoverFrameIndex('dustOff', 0.32)).toBe(5) // brush sleeve
    expect(selectFallRecoverFrameIndex('dustOff', 0.91)).toBe(5)
    expect(selectFallRecoverFrameIndex('dustOff', 0.92)).toBe(6) // brush trousers
    expect(selectFallRecoverFrameIndex('dustOff', 1.55)).toBe(6)
  })

  it('holds the dry unimpressed side-eye for the whole angry beat', () => {
    expect(selectFallRecoverFrameIndex('angry', 0)).toBe(7)
    expect(selectFallRecoverFrameIndex('angry', 0.5)).toBe(7)
    expect(selectFallRecoverFrameIndex('angry', 1.35)).toBe(7)
  })

  it('clamps negative and non-finite time to the start of each arc', () => {
    expect(selectFallRecoverFrameIndex('fallOnFloor', -3)).toBe(0)
    expect(selectFallRecoverFrameIndex('getUpPush', -0.5)).toBe(2)
    expect(selectFallRecoverFrameIndex('dustOff', -0.01)).toBe(4)
    expect(selectFallRecoverFrameIndex('angry', Number.NaN)).toBe(7) // time is irrelevant
    expect(selectFallRecoverFrameIndex('dustOff', Number.NaN)).toBe(4)
    expect(selectFallRecoverFrameIndex('fallOnFloor', Number.NaN)).toBe(0)
    expect(selectFallRecoverFrameIndex('fallOnFloor', Number.POSITIVE_INFINITY)).toBe(0)
  })
})
