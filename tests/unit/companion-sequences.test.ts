import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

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

  it('promotes the approved 8-frame walk cycle yet falls back while frames are not loaded', () => {
    // 007b promotion: walk01..08.webp are approved and shipped from
    // `public/studio/mascot/`; every other action stays un-promoted.
    const walk = ACTION_SEQUENCES.walk
    expect(walk.frameUrls).toHaveLength(8)
    expect(walk.frameUrls).toEqual([
      '/studio/mascot/walk01.webp',
      '/studio/mascot/walk02.webp',
      '/studio/mascot/walk03.webp',
      '/studio/mascot/walk04.webp',
      '/studio/mascot/walk05.webp',
      '/studio/mascot/walk06.webp',
      '/studio/mascot/walk07.webp',
      '/studio/mascot/walk08.webp',
    ])
    for (const url of walk.frameUrls) {
      const fullPath = join(ROOT, 'public', url)
      expect(existsSync(fullPath), `${url} exists`).toBe(true)
      const size = statSync(fullPath).size
      expect(size, `${url} > 1 KB`).toBeGreaterThan(1_000)
      expect(size, `${url} < 20 KB`).toBeLessThan(20_000)
    }
    // In-flight safety: an unloaded painted frame still resolves to the pose
    // sprite, so a decoding cycle never flashes or stalls.
    const fallback = resolveSequenceFrameSrc(walk, 2, new Set())
    expect(fallback.isSequenceFrame).toBe(false)
    expect(fallback.fallbackPose).toBe<MascotPoseId>('walkC')
    expect(fallback.src).toBe(MASCOT_POSES.walkC.src)
    // The same moment draws the painted frame once it is in loadedUrls.
    const painted = resolveSequenceFrameSrc(walk, 2, new Set(walk.frameUrls))
    expect(painted.isSequenceFrame).toBe(true)
    expect(painted.src).toBe('/studio/mascot/walk03.webp')
    // Not yet approved: the other four actions keep pose-sprite fallbacks.
    expect(ACTION_SEQUENCES.sitCard.frameUrls).toEqual([])
    expect(ACTION_SEQUENCES.sitFloor.frameUrls).toEqual([])
    expect(ACTION_SEQUENCES.jump.frameUrls).toEqual([])
    expect(ACTION_SEQUENCES.fallRecover.frameUrls).toEqual([])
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
