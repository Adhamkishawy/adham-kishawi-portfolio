import { describe, expect, it } from 'vitest'

import { MASCOT_POSES, type MascotPoseId } from '@/lib/companion-dock'
import {
  POSE_LANDMARKS,
  WARP_SPRITE_H,
  WARP_STRIP_H,
  computeStitchedStripRects,
  computeWarpInputsFromMotion,
  computeWarpStrips,
  createClothSway,
  smoothstep,
  stepClothSway,
  type StripRowSample,
} from '@/lib/companion-warp'

const ALL_IDS = Object.keys(MASCOT_POSES) as MascotPoseId[]

function centerOf(s: StripRowSample): number {
  return s.sy + s.sh / 2
}

const MAX_INPUTS = {
  breathPhase: 1,
  headTiltDeg: 6,
  leanDeg: 12,
  collarTrailDeg: 14,
  clothSwayPx: 8,
}

const NEG_MAX_INPUTS = {
  breathPhase: -1,
  headTiltDeg: -6,
  leanDeg: -12,
  collarTrailDeg: -14,
  clothSwayPx: -8,
}

const ZERO_INPUTS = {
  breathPhase: 0,
  headTiltDeg: 0,
  leanDeg: 0,
  collarTrailDeg: 0,
  clothSwayPx: 0,
}

function expectIdentity(s: StripRowSample, label: string): void {
  expect(s.dx, `${label} dx`).toBe(0)
  expect(s.dy, `${label} dy`).toBe(0)
  expect(s.scaleX, `${label} scaleX`).toBe(1)
  expect(s.scaleY, `${label} scaleY`).toBe(1)
}

describe('Canvas-2D strip soft-warp math (companion-warp, 007b)', () => {
  it('defines landmarks for every one of the 26 MASCOT_POSES keys', () => {
    expect(ALL_IDS).toHaveLength(26)
    expect(Object.keys(POSE_LANDMARKS)).toHaveLength(26)
    expect(Object.keys(POSE_LANDMARKS).sort()).toEqual([...ALL_IDS].sort())
  })

  it('keeps the landmark ordering invariant for every pose', () => {
    for (const id of ALL_IDS) {
      const lm = POSE_LANDMARKS[id]
      expect(lm.headTopY, `${id} headTopY >= 0`).toBeGreaterThanOrEqual(0)
      expect(lm.headTopY, `${id} headTopY < neckY`).toBeLessThan(lm.neckY)
      expect(lm.neckY, `${id} neckY < chestY`).toBeLessThan(lm.chestY)
      expect(lm.chestY, `${id} chestY < hipY`).toBeLessThan(lm.hipY)
      expect(lm.hipY, `${id} hipY <= contactY`).toBeLessThanOrEqual(lm.contactY)
      expect(lm.contactY, `${id} contactY <= 320`).toBeLessThanOrEqual(WARP_SPRITE_H)
    }
  })

  it('covers the full 320px sprite with 80 strips and clean non-divisor tails', () => {
    const strips = computeWarpStrips('idle', ZERO_INPUTS)
    expect(strips).toHaveLength(WARP_SPRITE_H / WARP_STRIP_H)
    expect(strips[0]).toMatchObject({ sy: 0, sh: WARP_STRIP_H })
    expect(strips.at(-1)).toMatchObject({ sy: WARP_SPRITE_H - WARP_STRIP_H, sh: WARP_STRIP_H })
    expect(strips.reduce((sum, s) => sum + s.sh, 0)).toBe(WARP_SPRITE_H)

    const odd = computeWarpStrips('idle', ZERO_INPUTS, 7)
    expect(odd.reduce((sum, s) => sum + s.sh, 0)).toBe(WARP_SPRITE_H)
    for (const s of odd) {
      expect(s.sh).toBeLessThanOrEqual(7)
      expect(s.sh).toBeGreaterThan(0)
    }
  })

  it('pins standing feet exactly even under max lean, sway and breath', () => {
    for (const pose of ['idle', 'walkA'] as MascotPoseId[]) {
      const lm = POSE_LANDMARKS[pose]
      for (const s of computeWarpStrips(pose, MAX_INPUTS)) {
        if (centerOf(s) >= lm.contactY) expectIdentity(s, `${pose} feet @${s.sy}`)
      }
    }
  })

  it('pins everything from the hips down on floor and crouch poses', () => {
    for (const pose of ['sitFloorLaptopA', 'sitFloorCoffee', 'crouchDown'] as MascotPoseId[]) {
      const lm = POSE_LANDMARKS[pose]
      expect(lm.hipY).toBeGreaterThanOrEqual(240)
      for (const s of computeWarpStrips(pose, MAX_INPUTS)) {
        if (centerOf(s) >= lm.hipY) expectIdentity(s, `${pose} floor @${s.sy}`)
      }
    }
  })

  it('pins the thigh/seat band of card-sitting poses exactly', () => {
    for (const pose of ['sitLaptop', 'sitCoffee', 'sitBook'] as MascotPoseId[]) {
      const lm = POSE_LANDMARKS[pose]
      expect(lm.hipY).toBeLessThan(240)
      let pinned = 0
      for (const s of computeWarpStrips(pose, MAX_INPUTS)) {
        if (centerOf(s) >= lm.hipY && centerOf(s) <= lm.contactY) {
          expectIdentity(s, `${pose} seat @${s.sy}`)
          pinned++
        }
      }
      expect(pinned, `${pose} pinned row count`).toBeGreaterThan(0)
    }
  })

  it('pins the collar and trails the legs downward on airborne poses', () => {
    const lm = POSE_LANDMARKS.grabbed
    const trail = { ...ZERO_INPUTS, collarTrailDeg: 14 }
    const strips = computeWarpStrips('grabbed', trail)
    const nearest = strips.reduce((a, b) =>
      Math.abs(centerOf(b) - lm.neckY) < Math.abs(centerOf(a) - lm.neckY) ? b : a,
    )
    expect(Math.abs(nearest.dx)).toBeLessThan(0.05)
    for (const s of strips) {
      if (centerOf(s) > lm.hipY) expect(s.dx, `trailing dx @${s.sy}`).toBeGreaterThan(0.5)
    }
    const flipped = computeWarpStrips('grabbed', { ...trail, collarTrailDeg: -14 })
    for (const s of flipped) {
      if (centerOf(s) > lm.hipY) expect(s.dx, `flipped dx @${s.sy}`).toBeLessThan(-0.5)
    }
  })

  it('never lets props wobble: cloth sway is strictly zero for hasProp poses', () => {
    const poses = [
      'sitCoffee',
      'sitLaptop',
      'sitBook',
      'sitFloorLaptopA',
      'sitFloorLaptopB',
      'sitFloorCoffee',
      'sitFloorBookA',
      'sitFloorBookB',
    ] as MascotPoseId[]
    const base = { ...ZERO_INPUTS, breathPhase: 0.6, headTiltDeg: 3, leanDeg: 6 }
    for (const pose of poses) {
      const still = computeWarpStrips(pose, { ...base, clothSwayPx: 0 })
      const windy = computeWarpStrips(pose, { ...base, clothSwayPx: 8 })
      expect(windy, pose).toStrictEqual(still)
    }
  })

  it('clamps bends hard: oversized inputs warp identically to the clamp maximum', () => {
    const base = { ...ZERO_INPUTS, breathPhase: 0.3, clothSwayPx: 2 }
    expect(computeWarpStrips('idle', { ...base, headTiltDeg: 90 })).toStrictEqual(
      computeWarpStrips('idle', { ...base, headTiltDeg: 6 }),
    )
    expect(computeWarpStrips('idle', { ...base, leanDeg: -90 })).toStrictEqual(
      computeWarpStrips('idle', { ...base, leanDeg: -12 }),
    )
    expect(computeWarpStrips('grabbed', { ...base, collarTrailDeg: 90 })).toStrictEqual(
      computeWarpStrips('grabbed', { ...base, collarTrailDeg: 14 }),
    )
  })

  it('applies breathing only inside the chest band and honours enableBreathing: false', () => {
    // stripH = 8 puts a strip centre exactly on chestY (124) and headTopY (26).
    const on = computeWarpStrips('idle', { ...ZERO_INPUTS, breathPhase: 1 }, 8)
    const off = computeWarpStrips('idle', { ...ZERO_INPUTS, breathPhase: 1, enableBreathing: false }, 8)
    const lm = POSE_LANDMARKS.idle
    const nearestChest = on.reduce((a, b) =>
      Math.abs(centerOf(b) - lm.chestY) < Math.abs(centerOf(a) - lm.chestY) ? b : a,
    )
    expect(centerOf(nearestChest)).toBe(lm.chestY)
    expect(nearestChest.scaleX).toBeCloseTo(1.012, 10)
    expect(nearestChest.scaleY).toBeCloseTo(1.01, 10)
    expect(nearestChest.dy).toBeCloseTo(-1.1, 10)
    const nearestHead = on.reduce((a, b) =>
      Math.abs(centerOf(b) - lm.headTopY) < Math.abs(centerOf(a) - lm.headTopY) ? b : a,
    )
    expectIdentity(nearestHead, 'idle head band')
    expect(off).toStrictEqual(computeWarpStrips('idle', ZERO_INPUTS, 8))
  })

  it('steps cloth sway as a bounded damped spring that settles to zero', () => {
    const sway = createClothSway()
    for (let i = 0; i < 120; i++) stepClothSway(sway, 300, 1 / 60)
    expect(Number.isFinite(sway.x)).toBe(true)
    expect(Math.abs(sway.x)).toBeGreaterThan(0.5)
    for (let i = 0; i < 300; i++) stepClothSway(sway, 0, 1 / 60)
    expect(Math.abs(sway.x)).toBeLessThan(0.01)
    expect(Math.abs(sway.vx)).toBeLessThan(0.5)

    const extreme = createClothSway()
    for (let i = 0; i < 50; i++) stepClothSway(extreme, 5000, 5)
    expect(Number.isFinite(extreme.x)).toBe(true)
    expect(Number.isFinite(extreme.vx)).toBe(true)
    expect(Math.abs(extreme.x)).toBeLessThanOrEqual(8)
    expect(Math.abs(extreme.vx)).toBeLessThanOrEqual(90)
  })

  it('maps runtime motion into clamped warp inputs', () => {
    const wildParams = {
      timeSec: 2.5,
      vx: 5000,
      cursorDx: 400,
      cursorDy: -100,
      laggedOmegaDegSec: 5000,
      clothSwayPx: 500,
      isSitting: false,
      isAirborne: true,
    }
    const wild = computeWarpInputsFromMotion(wildParams)
    expect(wild.headTiltDeg).toBeGreaterThanOrEqual(-6)
    expect(wild.headTiltDeg).toBeLessThanOrEqual(6)
    expect(wild.leanDeg).toBe(12)
    expect(wild.collarTrailDeg).toBe(14)
    expect(wild.clothSwayPx).toBe(8)
    expect(wild.breathPhase).toBeCloseTo(Math.sin(2.5 * 1.75), 10)

    const grounded = computeWarpInputsFromMotion({
      ...wildParams,
      isAirborne: false,
      vx: 0,
      cursorDx: 0,
    })
    expect(grounded.collarTrailDeg).toBe(0)

    const near = computeWarpInputsFromMotion({
      timeSec: 1,
      vx: 0,
      cursorDx: 80,
      cursorDy: 0,
      laggedOmegaDegSec: 0,
      clothSwayPx: 0,
      isSitting: false,
      isAirborne: false,
    })
    expect(near.headTiltDeg).toBeGreaterThan(0)
    expect(near.headTiltDeg).toBeLessThanOrEqual(6)

    const far = computeWarpInputsFromMotion({
      timeSec: 1,
      vx: 0,
      cursorDx: 900,
      cursorDy: 900,
      laggedOmegaDegSec: 0,
      clothSwayPx: 0,
      isSitting: false,
      isAirborne: false,
    })
    expect(far.headTiltDeg).toBe(0)

    const sittingParams = {
      timeSec: 0,
      vx: 600,
      cursorDx: 0,
      cursorDy: 0,
      laggedOmegaDegSec: 0,
      clothSwayPx: 0,
      isAirborne: false,
    }
    const sitting = computeWarpInputsFromMotion({ ...sittingParams, isSitting: true })
    const standing = computeWarpInputsFromMotion({ ...sittingParams, isSitting: false })
    expect(sitting.leanDeg).toBeCloseTo(600 / 60 * 0.45, 10)
    expect(sitting.leanDeg).toBeLessThan(standing.leanDeg)

    const noBreath = computeWarpInputsFromMotion({
      ...sittingParams,
      isSitting: false,
      enableBreathing: false,
    })
    expect(noBreath.enableBreathing).toBe(false)
  })

  it('smoothstep hits exact edges and clamps outside the range', () => {
    expect(smoothstep(0, 1, 0)).toBe(0)
    expect(smoothstep(0, 1, 1)).toBe(1)
    expect(smoothstep(0, 1, 0.5)).toBe(0.5)
    expect(smoothstep(0, 1, -3)).toBe(0)
    expect(smoothstep(0, 1, 7)).toBe(1)
  })
})

describe('Edge-stitched device-pixel rows (computeStitchedStripRects, 007b batch 12)', () => {
  it('returns [] for empty strips at any DPR', () => {
    expect(computeStitchedStripRects([], 1)).toEqual([])
    expect(computeStitchedStripRects([], 1.5)).toEqual([])
  })

  it('stitches gap-free integer rows for all 26 poses at every fractional DPR', () => {
    for (const dpr of [1, 1.25, 1.5, 1.75, 2]) {
      const targetH = Math.round(WARP_SPRITE_H * dpr)
      for (const pose of ALL_IDS) {
        for (const inputs of [MAX_INPUTS, NEG_MAX_INPUTS]) {
          const rects = computeStitchedStripRects(computeWarpStrips(pose, inputs), dpr)
          const label = `${pose} @dpr ${dpr}`
          expect(rects.length, `${label} emitted rows`).toBeGreaterThan(0)
          // Every coordinate is an exact finite integer device pixel.
          for (const r of rects) {
            expect(Number.isInteger(r.y0), `${label} y0 integer`).toBe(true)
            expect(Number.isInteger(r.y1), `${label} y1 integer`).toBe(true)
            expect(Number.isInteger(r.dh), `${label} dh integer`).toBe(true)
            expect(r.dh, `${label} dh > 0`).toBeGreaterThan(0)
            expect(r.dh, `${label} dh === y1 - y0`).toBe(r.y1 - r.y0)
          }
          // Full coverage: starts at 0, ends at the canvas height, and every
          // neighbouring pair shares one exact edge — zero transparent gaps
          // and zero double-alpha overlaps between strips.
          expect(rects[0].y0, `${label} first y0`).toBe(0)
          expect(rects.at(-1)!.y1, `${label} last y1`).toBe(targetH)
          for (let k = 0; k + 1 < rects.length; k++) {
            expect(rects[k].y1, `${label} seam ${k}`).toBe(rects[k + 1].y0)
          }
        }
      }
    }
  }, 30_000) // 26 poses x every DPR: slow under coverage instrumentation

  it('falls back to a safe DPR of 1 for 0, negative and NaN device ratios', () => {
    const strips = computeWarpStrips('idle', MAX_INPUTS)
    for (const badDpr of [0, -1.25, Number.NaN]) {
      const rects = computeStitchedStripRects(strips, badDpr)
      expect(rects.length, `dpr ${badDpr} emitted rows`).toBeGreaterThan(0)
      expect(rects[0].y0, `dpr ${badDpr} first y0`).toBe(0)
      expect(rects.at(-1)!.y1, `dpr ${badDpr} last y1`).toBe(WARP_SPRITE_H)
      for (let k = 0; k + 1 < rects.length; k++) {
        expect(rects[k].y1, `dpr ${badDpr} seam ${k}`).toBe(rects[k + 1].y0)
      }
      for (const r of rects) {
        expect(r.dh, `dpr ${badDpr} dh > 0`).toBeGreaterThan(0)
      }
    }
  })
})
