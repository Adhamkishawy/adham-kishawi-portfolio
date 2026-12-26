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
  selectWaveFrameIndex,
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
  it('defines all 6 action sequences with sane fps and valid fallback poses', () => {
    expect(SEQ_IDS.sort()).toEqual(['fallRecover', 'jump', 'sitCard', 'sitFloor', 'walk', 'wave'])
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

  it('hits every sit frame in order, forwards and backwards, inside one move', () => {
    const count = ACTION_SEQUENCES.sitFloor.frameUrls.length
    const beatSec = 0.56
    const SIT_FPS = count / beatSec
    const order = Array.from({ length: count }, (_, i) => i)
    const forward: number[] = []
    const reversed: number[] = []
    // Sample every animation frame of the move: each painted sit frame must
    // own an equal slot, played in order.
    for (let t = 0; t < beatSec; t += 1 / 60) {
      forward.push(sampleOnTwosFrame(t, count, SIT_FPS, false, false))
      reversed.push(sampleOnTwosFrame(t, count, SIT_FPS, false, true))
    }
    expect([...new Set(forward)], 'crouchToSit order').toEqual(order)
    expect([...new Set(reversed)], 'crouchToStand order').toEqual([...order].reverse())
    // The last frame is still up when the move's timer ends it.
    expect(sampleOnTwosFrame(beatSec - 0.005, count, SIT_FPS, false, false)).toBe(count - 1)
    expect(sampleOnTwosFrame(beatSec - 0.005, count, SIT_FPS, false, true)).toBe(0)
  })

  it('promotes all 45 approved action frames with exact paths and on-disk files', () => {
    // 007b batch 11 promotion: walk01..08, sitCard01..03, sitFloor01..03,
    // jump01..05 and fall01..08.webp (27 painted WebPs); batch 14 adds the 6
    // painted fall in-betweens fall01b/02b/03b/04b/06b/07b.webp; batch 21 adds
    // the locked-body wrist swing wave01..03.webp; feature
    // 010 adds nine in-betweens (sitCard00/02b, sitFloor00/01b/02b, waveUp1/2, jump00/05b) — 45
    // total, all approved and shipped from `public/studio/mascot/`.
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
        '/studio/mascot/sitCard00.webp',
        '/studio/mascot/sitCard01.webp',
        '/studio/mascot/sitCard02.webp',
        '/studio/mascot/sitCard02b.webp',
        '/studio/mascot/sitCard03.webp',
      ],
      sitFloor: [
        '/studio/mascot/sitFloor00.webp',
        '/studio/mascot/sitFloor01.webp',
        '/studio/mascot/sitFloor01b.webp',
        '/studio/mascot/sitFloor02.webp',
        '/studio/mascot/sitFloor02b.webp',
        '/studio/mascot/sitFloor03.webp',
      ],
      jump: [
        '/studio/mascot/jump00.webp',
        '/studio/mascot/jump01.webp',
        '/studio/mascot/jump02.webp',
        '/studio/mascot/jump03.webp',
        '/studio/mascot/jump04.webp',
        '/studio/mascot/jump05.webp',
        '/studio/mascot/jump05b.webp',
      ],
      fallRecover: [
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
      wave: [
        '/studio/mascot/wave01.webp',
        '/studio/mascot/wave02.webp',
        '/studio/mascot/wave03.webp',
        '/studio/mascot/waveUp1.webp',
        '/studio/mascot/waveUp2.webp',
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
    // 8 + 5 + 6 + 7 + 14 + 5: every painted 007b WebP is live in the dock.
    expect(promotedTotal).toBe(45)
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
    expect(selectJumpFrameIndex(0, 'anticipation')).toBe(0) // jump00 knees bending
    expect(selectJumpFrameIndex(-900, 'anticipation', 0.7)).toBe(1) // jump01 crouch, vy ignored
    expect(selectJumpFrameIndex(0, 'landing')).toBe(5) // jump05 squash
    expect(selectJumpFrameIndex(600, 'landing', 0.9)).toBe(6) // jump05b rising, vy ignored
  })

  it('tracks the physics while airborne: takeoff, apex tuck, falling', () => {
    expect(selectJumpFrameIndex(-600, 'airborne')).toBe(2) // rising fast -> takeoff
    expect(selectJumpFrameIndex(-181, 'airborne')).toBe(2) // still rising
    expect(selectJumpFrameIndex(-180, 'airborne')).toBe(3) // apex boundary
    expect(selectJumpFrameIndex(0, 'airborne')).toBe(3) // apex tuck
    expect(selectJumpFrameIndex(180, 'airborne')).toBe(3) // apex boundary
    expect(selectJumpFrameIndex(181, 'airborne')).toBe(4) // falling fast
    expect(selectJumpFrameIndex(900, 'airborne')).toBe(4) // terminal descent
  })

  it('treats dead vy inputs as the apex tuck, never a wrong frame', () => {
    expect(selectJumpFrameIndex(Number.NaN, 'airborne')).toBe(3)
    expect(selectJumpFrameIndex(Number.POSITIVE_INFINITY, 'airborne')).toBe(3)
    expect(selectJumpFrameIndex(Number.NEGATIVE_INFINITY, 'airborne')).toBe(3)
  })
})

describe('Fall-recover acting arc (selectFallRecoverFrameIndex, 007b batches 13-17)', () => {
  it('plays the 4-beat fallOnFloor impact -> wince -> "really?!" -> fold arc', () => {
    expect(selectFallRecoverFrameIndex('fallOnFloor', 0)).toBe(0) // impact shudder
    expect(selectFallRecoverFrameIndex('fallOnFloor', 0.125)).toBe(0) // still frame 0
    expect(selectFallRecoverFrameIndex('fallOnFloor', 0.13)).toBe(1) // rolling-up wince
    expect(selectFallRecoverFrameIndex('fallOnFloor', 0.245)).toBe(1)
    expect(selectFallRecoverFrameIndex('fallOnFloor', 0.25)).toBe(2) // propped "really?!"
    expect(selectFallRecoverFrameIndex('fallOnFloor', 0.615)).toBe(2) // acting hold
    expect(selectFallRecoverFrameIndex('fallOnFloor', 0.62)).toBe(3) // rolling legs sideways
    expect(selectFallRecoverFrameIndex('fallOnFloor', 0.76)).toBe(3) // activity ends
  })

  it('plays the 4-beat getUpPush kneel -> lunge -> push -> rise arc at 6.25 fps', () => {
    expect(selectFallRecoverFrameIndex('getUpPush', 0)).toBe(4) // stern kneel
    expect(selectFallRecoverFrameIndex('getUpPush', 0.155)).toBe(4)
    expect(selectFallRecoverFrameIndex('getUpPush', 0.16)).toBe(5) // mid-push lunge
    expect(selectFallRecoverFrameIndex('getUpPush', 0.315)).toBe(5)
    expect(selectFallRecoverFrameIndex('getUpPush', 0.32)).toBe(6) // crouched push
    expect(selectFallRecoverFrameIndex('getUpPush', 0.475)).toBe(6)
    expect(selectFallRecoverFrameIndex('getUpPush', 0.48)).toBe(7) // rising upright
    expect(selectFallRecoverFrameIndex('getUpPush', 0.64)).toBe(7)
  })

  it('alternates crisp sleeve 9<->10 and trouser 11<->12 brush beats on the dustOff arc', () => {
    expect(selectFallRecoverFrameIndex('dustOff', 0)).toBe(8) // exasperated stand
    expect(selectFallRecoverFrameIndex('dustOff', 0.215)).toBe(8)
    // Sleeve window [0.22, 0.79): 3 brisk strokes, 9 <-> 10 at 0.095s beats.
    expect(selectFallRecoverFrameIndex('dustOff', 0.22)).toBe(9)
    expect(selectFallRecoverFrameIndex('dustOff', 0.2675)).toBe(9) // beat A
    expect(selectFallRecoverFrameIndex('dustOff', 0.3625)).toBe(10) // beat B
    expect(selectFallRecoverFrameIndex('dustOff', 0.4575)).toBe(9) // beat A
    expect(selectFallRecoverFrameIndex('dustOff', 0.7425)).toBe(10) // last sleeve beat
    // Trouser window [0.79, 1.36): 3 brisk strokes, 11 <-> 12.
    expect(selectFallRecoverFrameIndex('dustOff', 0.79)).toBe(11)
    expect(selectFallRecoverFrameIndex('dustOff', 0.8375)).toBe(11) // beat A
    expect(selectFallRecoverFrameIndex('dustOff', 0.9325)).toBe(12) // beat B
    expect(selectFallRecoverFrameIndex('dustOff', 1.0275)).toBe(11) // beat A
    expect(selectFallRecoverFrameIndex('dustOff', 1.355)).toBe(12) // activity ends
  })

  it('holds the dry unimpressed side-eye for the whole angry beat', () => {
    expect(selectFallRecoverFrameIndex('angry', 0)).toBe(13)
    expect(selectFallRecoverFrameIndex('angry', 0.5)).toBe(13)
    expect(selectFallRecoverFrameIndex('angry', 1.15)).toBe(13)
  })

  it('covers every one of the 14 painted frames across the full recovery arc', () => {
    // Sampled at animation-frame rate across all four activities: every index
    // 0..13 must own at least one slot of the physical acting curve.
    const seen = new Set<number>()
    for (let t = 0; t <= 0.76; t += 1 / 60) seen.add(selectFallRecoverFrameIndex('fallOnFloor', t))
    for (let t = 0; t <= 0.64; t += 1 / 60) seen.add(selectFallRecoverFrameIndex('getUpPush', t))
    for (let t = 0; t <= 1.36; t += 1 / 60) seen.add(selectFallRecoverFrameIndex('dustOff', t))
    for (let t = 0; t <= 1.15; t += 1 / 60) seen.add(selectFallRecoverFrameIndex('angry', t))
    expect([...seen].sort((a, b) => a - b)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
    ])
  })

  it('clamps negative and non-finite time to the start of each arc', () => {
    expect(selectFallRecoverFrameIndex('fallOnFloor', -3)).toBe(0)
    expect(selectFallRecoverFrameIndex('getUpPush', -0.5)).toBe(4)
    expect(selectFallRecoverFrameIndex('dustOff', -0.01)).toBe(8)
    expect(selectFallRecoverFrameIndex('angry', Number.NaN)).toBe(13) // time is irrelevant
    expect(selectFallRecoverFrameIndex('dustOff', Number.NaN)).toBe(8)
    expect(selectFallRecoverFrameIndex('fallOnFloor', Number.NaN)).toBe(0)
    expect(selectFallRecoverFrameIndex('fallOnFloor', Number.POSITIVE_INFINITY)).toBe(0)
  })
})

describe('Wave greeting (selectWaveFrameIndex)', () => {
  const DUR = 1.733

  it('raises the arm, swings the wrist, and lowers the arm the way it came', () => {
    const seen: number[] = []
    for (let t = 0; t < DUR; t += 1 / 120) {
      const f = selectWaveFrameIndex(t, DUR)
      if (seen.at(-1) !== f) seen.push(f)
    }
    expect(seen.slice(0, 2)).toEqual([3, 4])
    expect(seen.slice(-2)).toEqual([4, 3])
    // Three full swings, each one neutral -> inward -> neutral -> outward.
    expect(seen.slice(2, -2)).toEqual([1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2])
  })

  it('reads dead time as the start of the wave', () => {
    for (const t of [-1, 0, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(selectWaveFrameIndex(t, DUR)).toBe(3)
    }
  })
})
