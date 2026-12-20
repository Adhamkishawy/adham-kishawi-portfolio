import { describe, expect, it } from 'vitest'

import { MASCOT_POSES, type MascotPoseId } from '@/lib/companion-dock'
import {
  ACTION_SEQUENCES,
  ON_TWOS_FPS,
  resolveSequenceFrameSrc,
  sampleOnTwosFrame,
  type ActionSequenceDef,
  type ActionSequenceId,
} from '@/lib/companion-sequences'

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

  it('falls back to pose sprites while frameUrls is empty or not loaded', () => {
    // Shipped state: every sequence still has empty frameUrls.
    const walk = ACTION_SEQUENCES.walk
    const out = resolveSequenceFrameSrc(walk, 2, new Set())
    expect(out.isSequenceFrame).toBe(false)
    expect(out.fallbackPose).toBe<MascotPoseId>('walkC')
    expect(out.src).toBe(MASCOT_POSES.walkC.src)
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
