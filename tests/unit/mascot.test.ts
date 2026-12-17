import { describe, expect, it } from 'vitest'

import {
  createActor,
  skipToStanding,
  startEntrance,
  startLeaving,
  startYawn,
  stepActor,
  type StepInput,
} from '@/lib/mascot/actor'
import {
  MIN_VIEWPORT_HEIGHT,
  parsePreference,
  resolveAvoidance,
  resolveMascotPlan,
  scrollTargetX,
  type PlanInput,
} from '@/lib/mascot/plan'
import { makePerch } from '@/lib/mascot/perches'
import { NEUTRAL_INPUT, RIG_PARTS, RIG_PART_NAMES, solvePose } from '@/lib/mascot/rig'

const base: PlanInput = {
  enabled: true,
  mobileEnabled: false,
  viewportWidth: 1280,
  prefersReducedMotion: false,
  saveData: false,
  hardwareConcurrency: 8,
  degraded: false,
  preference: 'active',
}

describe('rig manifest', () => {
  it('lists every part once, parents before children, with a valid parent', () => {
    expect(RIG_PARTS.map((p) => p.name).sort()).toEqual([...RIG_PART_NAMES].sort())
    const seen = new Set<string>()
    for (const part of RIG_PARTS) {
      if (part.parent) expect(seen.has(part.parent)).toBe(true)
      seen.add(part.name)
    }
  })

  it('solves a transform for every part', () => {
    const pose = solvePose(NEUTRAL_INPUT)
    for (const name of RIG_PART_NAMES) expect(pose.parts[name]).toBeDefined()
  })

  it('swings opposite legs while walking and not while standing', () => {
    const walking = solvePose({ ...NEUTRAL_INPUT, walk: 1, walkPhase: Math.PI / 2 })
    expect(walking.parts.thighL.rot).toBeCloseTo(-walking.parts.thighR.rot, 5)
    expect(walking.parts.thighR.rot).not.toBe(0)
    const still = solvePose({ ...NEUTRAL_INPUT, walkPhase: Math.PI / 2 })
    expect(still.parts.thighR.rot).toBeCloseTo(0, 6)
  })

  it('swaps sunglasses between face and collar and shows the mug at night', () => {
    const day = solvePose({ ...NEUTRAL_INPUT, glassesOn: 1, mug: 0 })
    expect(day.parts.glasses.alpha).toBe(1)
    expect(day.parts.glassesClip.alpha).toBe(0)
    expect(day.parts.mug.alpha).toBe(0)
    const night = solvePose({ ...NEUTRAL_INPUT, glassesOn: 0, mug: 1 })
    expect(night.parts.glasses.alpha).toBe(0)
    expect(night.parts.glassesClip.alpha).toBe(1)
    expect(night.parts.mug.alpha).toBe(1)
  })

  it('lowers the pelvis for the seated pose and opens the mouth for a yawn', () => {
    const seated = solvePose({ ...NEUTRAL_INPUT, sit: 1 })
    expect(seated.parts.pelvis.y).toBeGreaterThan(40)
    expect(seated.parts.thighR.rot).toBeLessThan(-1)
    const yawn = solvePose({ ...NEUTRAL_INPUT, yawn: 1 })
    expect(yawn.face.mouthOpen).toBe(1)
    expect(yawn.face.eyeClosed).toBeGreaterThan(0.5)
  })

  it('raises the right arm to wave', () => {
    const wave = solvePose({ ...NEUTRAL_INPUT, wave: 1 })
    expect(wave.parts.armUpperR.rot).toBeGreaterThan(2)
  })
})

describe('mascot plan gate', () => {
  it('is off when disabled, too short, or when mobile is not enabled', () => {
    expect(resolveMascotPlan({ ...base, enabled: false })).toBe('off')
    expect(resolveMascotPlan({ ...base, viewportWidth: 390 })).toBe('off')
    expect(resolveMascotPlan({ ...base, viewportHeight: MIN_VIEWPORT_HEIGHT - 1 })).toBe('off')
    expect(resolveMascotPlan({ ...base, viewportHeight: MIN_VIEWPORT_HEIGHT })).toBe('live')
  })
  it('shows a still portrait on mobile when enabled', () => {
    expect(resolveMascotPlan({ ...base, viewportWidth: 390, mobileEnabled: true })).toBe('portrait')
  })
  it('is live on a capable desktop', () => {
    expect(resolveMascotPlan(base)).toBe('live')
  })
  it('falls back to the portrait for reduced motion, save-data, weak CPU or degrade', () => {
    expect(resolveMascotPlan({ ...base, prefersReducedMotion: true })).toBe('portrait')
    expect(resolveMascotPlan({ ...base, saveData: true })).toBe('portrait')
    expect(resolveMascotPlan({ ...base, hardwareConcurrency: 2 })).toBe('portrait')
    expect(resolveMascotPlan({ ...base, degraded: true })).toBe('portrait')
  })
  it('docks (control only) while resting, whatever else is true', () => {
    expect(resolveMascotPlan({ ...base, preference: 'rest' })).toBe('docked')
    expect(resolveMascotPlan({ ...base, preference: 'rest', enabled: false })).toBe('off')
  })
  it('parses the stored preference defensively', () => {
    expect(parsePreference('rest')).toBe('rest')
    expect(parsePreference('anything')).toBe('active')
    expect(parsePreference(null)).toBe('active')
  })
})

describe('scroll target mapping', () => {
  const track = { scrollHeight: 3000, viewportHeight: 1000, minX: 16, maxX: 816 }
  it('starts on the reading-start side and ends on the end side', () => {
    expect(scrollTargetX({ ...track, scrollY: 0, dir: 'ltr' })).toBe(16)
    expect(scrollTargetX({ ...track, scrollY: 2000, dir: 'ltr' })).toBe(816)
    expect(scrollTargetX({ ...track, scrollY: 0, dir: 'rtl' })).toBe(816)
    expect(scrollTargetX({ ...track, scrollY: 2000, dir: 'rtl' })).toBe(16)
  })
  it('handles a page that does not scroll', () => {
    expect(scrollTargetX({ ...track, scrollHeight: 900, scrollY: 0, dir: 'ltr' })).toBe(16)
  })
})

describe('focus avoidance (WCAG 2.4.11)', () => {
  const common = {
    figureWidth: 120,
    figureHeight: 180,
    viewportHeight: 800,
    minX: 16,
    maxX: 1000,
  }
  it('does nothing when the focused element is clear of the figure', () => {
    const r = resolveAvoidance({
      ...common,
      currentX: 16,
      element: { left: 600, top: 100, right: 700, bottom: 140 },
    })
    expect(r.kind).toBe('none')
  })
  it('moves to the nearest clear spot when overlapped', () => {
    const r = resolveAvoidance({
      ...common,
      currentX: 300,
      element: { left: 280, top: 700, right: 480, bottom: 760 },
    })
    expect(r.kind).toBe('move')
    if (r.kind === 'move') {
      expect(r.x + 120).toBeLessThanOrEqual(280 - 12 + 0.001)
    }
  })
  it('hides when no spot on the track is clear', () => {
    const r = resolveAvoidance({
      ...common,
      currentX: 300,
      element: { left: 0, top: 700, right: 1200, bottom: 800 },
    })
    expect(r.kind).toBe('hide')
  })
})

describe('actor', () => {
  const input: StepInput = {
    targetX: 400,
    minX: 16,
    maxX: 1000,
    night: false,
    startSide: -1,
    figureWidth: 120,
    viewportWidth: 1280,
    random: 0.5,
  }
  const run = (state: ReturnType<typeof createActor>, seconds: number, step: StepInput = input) => {
    let s = state
    for (let i = 0; i < seconds * 60; i++) s = stepActor(s, step, 1 / 60)
    return s
  }

  it('enters from the start side, waves, then stands at the target', () => {
    const entering = startEntrance(createActor(), input)
    expect(entering.x).toBeLessThan(0)
    const mid = run(entering, 1)
    expect(mid.x).toBeGreaterThan(entering.x)
    const done = run(entering, 6)
    expect(done.mode).toBe('standing')
    expect(done.x).toBe(400)
    expect(done.facing).toBe(1)
  })

  it('enters from the right in RTL', () => {
    const rtl = { ...input, startSide: 1 as const }
    const entering = startEntrance(createActor(), rtl)
    expect(entering.x).toBeGreaterThan(1280)
    expect(entering.facing).toBe(-1)
  })

  it('walks toward a moved target and faces the walking direction', () => {
    const standing = skipToStanding(createActor(), 400)
    const moved = run(standing, 0.5, { ...input, targetX: 100 })
    expect(moved.x).toBeLessThan(400)
    expect(moved.facing).toBe(-1)
    expect(moved.walk).toBeGreaterThan(0.3)
  })

  it('stands still once he has arrived', () => {
    const standing = skipToStanding(createActor(), 400)
    const still = run(standing, 2)
    expect(still.walk).toBe(0)
    expect(still.x).toBe(400)
  })

  it('waves goodbye, walks off the far side and becomes away', () => {
    const standing = skipToStanding(createActor(), 400)
    const leaving = startLeaving(standing)
    expect(leaving.mode).toBe('leaving')
    const gone = run(leaving, 8)
    expect(gone.mode).toBe('away')
    expect(gone.x).toBeGreaterThan(1280)
  })

  it('yawns once and returns to zero', () => {
    const standing = startYawn(skipToStanding(createActor(), 400))
    const peak = run(standing, 1.1)
    expect(peak.yawn).toBeGreaterThan(0.9)
    const after = run(standing, 3)
    expect(after.yawn).toBe(0)
  })

  it('eases the sunglasses off and the mug on for lamp-on', () => {
    const standing = skipToStanding(createActor(), 400)
    const night = run(standing, 1, { ...input, night: true })
    expect(night.glassesOn).toBe(0)
    expect(night.mug).toBe(1)
  })
})

describe('perch geometry', () => {
  const viewport = { width: 1000, height: 800 }
  it('is available when it intersects the viewport', () => {
    const p = makePerch('a', 'footer', { left: 0, top: 700, right: 400, bottom: 900 }, viewport)
    expect(p.available).toBe(true)
  })
  it('is unavailable when scrolled out of view or empty', () => {
    expect(
      makePerch('a', 'footer', { left: 0, top: 900, right: 400, bottom: 1100 }, viewport).available,
    ).toBe(false)
    expect(
      makePerch('a', 'footer', { left: 10, top: 10, right: 10, bottom: 10 }, viewport).available,
    ).toBe(false)
  })
})
