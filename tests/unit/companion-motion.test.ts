import { describe, expect, it } from 'vitest'

import { computePaintedActionTransform, type PaintedActionKind } from '@/lib/companion-motion'

/** Every kind's real in-dock duration (must stay 1:1 with CompanionDock). */
const DURATIONS: Record<PaintedActionKind, number> = {
  anticipation: 0.22,
  airborneJump: 1,
  landHold: 0.28,
  perchSettle: 0.48,
  crouchToSit: 0.52,
  crouchToStand: 0.52,
  fallOnFloor: 1.25,
  getUpPush: 0.92,
  dustOff: 1.65,
  angry: 1.45,
}

const KINDS = Object.keys(DURATIONS) as PaintedActionKind[]

function expectFiniteBounded(m: ReturnType<typeof computePaintedActionTransform>, label: string) {
  for (const v of [m.tx, m.ty, m.sx, m.sy, m.rotDeg]) {
    expect(Number.isFinite(v), `${label} finite`).toBe(true)
  }
  expect(m.sx, `${label} sx lower bound`).toBeGreaterThanOrEqual(0.84)
  expect(m.sx, `${label} sx upper bound`).toBeLessThanOrEqual(1.18)
  expect(m.sy, `${label} sy lower bound`).toBeGreaterThanOrEqual(0.84)
  expect(m.sy, `${label} sy upper bound`).toBeLessThanOrEqual(1.18)
  expect(Math.abs(m.tx), `${label} |tx| <= 5`).toBeLessThanOrEqual(5)
  expect(Math.abs(m.ty), `${label} |ty| <= 16`).toBeLessThanOrEqual(16)
  expect(Math.abs(m.rotDeg), `${label} |rotDeg| <= 6`).toBeLessThanOrEqual(6)
}

describe('Physical acting transforms (computePaintedActionTransform, 007b batch 13)', () => {
  it('returns finite bounded samples for every kind across the whole duration at 60fps', () => {
    for (const kind of KINDS) {
      const dur = DURATIONS[kind]
      for (let t = 0; t <= dur + 1 / 120; t += 1 / 60) {
        expectFiniteBounded(
          computePaintedActionTransform(kind, t, dur),
          `${kind} t=${t.toFixed(3)}`,
        )
      }
      // Slightly past the end must stay safe too (held/clamped activity).
      expectFiniteBounded(computePaintedActionTransform(kind, dur + 2, dur), `${kind} past end`)
    }
  })

  it('treats dead time inputs as t=0 and dead durations as dur=1', () => {
    const deadTimes = [-3, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]
    for (const kind of KINDS) {
      const dur = DURATIONS[kind]
      const atZero = computePaintedActionTransform(kind, 0, dur)
      for (const bad of deadTimes) {
        expect(computePaintedActionTransform(kind, bad, dur), `${kind} t=${bad}`).toEqual(atZero)
      }
      const safeDur = computePaintedActionTransform(kind, 0.1, 1)
      expect(computePaintedActionTransform(kind, 0.1, 0), `${kind} dur=0`).toEqual(safeDur)
      expect(computePaintedActionTransform(kind, 0.1, Number.NaN), `${kind} dur=NaN`).toEqual(
        safeDur,
      )
      expectFiniteBounded(safeDur, `${kind} safe dur`)
    }
  })

  it('anticipation coils downward, wider, with a lean into the launch', () => {
    const m = computePaintedActionTransform('anticipation', 0.11, 0.22) // u = 0.5
    expect(m.ty).toBeGreaterThan(1) // sinks
    expect(m.sy).toBeLessThan(1) // compresses
    expect(m.sx).toBeGreaterThan(1) // widens
    expect(m.rotDeg).toBeGreaterThan(0) // leans
    // At t=0 nothing has moved yet.
    expect(computePaintedActionTransform('anticipation', 0, 0.22)).toEqual({
      tx: 0,
      ty: 0,
      sx: 1,
      sy: 1,
      rotDeg: 0,
    })
  })

  it('airborneJump stretches vertically with |vy| and clamps rotDeg to [-5, 5]', () => {
    const apex = computePaintedActionTransform('airborneJump', 0.2, 1, 0, 0)
    const rising = computePaintedActionTransform('airborneJump', 0.2, 1, -880, 0)
    expect(apex.sy).toBe(1) // apex tuck: no flight stretch
    expect(rising.sy).toBeGreaterThan(apex.sy) // vertical stretch grows with |vy|
    expect(rising.sx).toBeLessThan(apex.sx) // volume-preserving narrow
    expect(computePaintedActionTransform('airborneJump', 0.2, 1, 0, 1_000).rotDeg).toBe(5)
    expect(computePaintedActionTransform('airborneJump', 0.2, 1, 0, -1_000).rotDeg).toBe(-5)
    // Dead velocity inputs read as a calm apex hold.
    expect(computePaintedActionTransform('airborneJump', 0.2, 1, Number.NaN, Number.NaN)).toEqual(
      apex,
    )
  })

  it('landHold settles smoothly close to identity by the end of its beat', () => {
    const m = computePaintedActionTransform('landHold', 0.28, 0.28)
    expect(Math.abs(m.ty)).toBeLessThan(0.5)
    expect(Math.abs(m.sx - 1)).toBeLessThan(0.01)
    expect(Math.abs(m.sy - 1)).toBeLessThan(0.01)
    expect(m.rotDeg).toBe(0)
  })

  it('perchSettle starts elevated and lands cleanly near ty = 0 on the card edge', () => {
    const start = computePaintedActionTransform('perchSettle', 0, 0.48)
    expect(start.ty).toBeLessThan(-10) // still dropping in from above
    const midDrop = computePaintedActionTransform('perchSettle', 0.16, 0.48)
    expect(midDrop.ty).toBeLessThan(0) // halfway through the drop
    const touchdown = computePaintedActionTransform('perchSettle', 0.48, 0.48)
    expect(Math.abs(touchdown.ty)).toBeLessThan(0.5) // cushion fully absorbed
  })

  it('crouchToSit drops with weight while crouchToStand lifts mid-push', () => {
    const sitStart = computePaintedActionTransform('crouchToSit', 0, 0.52)
    const sitMid = computePaintedActionTransform('crouchToSit', 0.3, 0.52) // beat 2
    expect(sitStart.ty).toBeLessThan(0) // slight lift before the drop
    expect(sitMid.ty).toBeGreaterThan(sitStart.ty + 3) // weighted downward drop
    const standMid = computePaintedActionTransform('crouchToStand', 0.4, 0.52) // beat 3
    expect(standMid.ty).toBeLessThan(-1) // pushed up past neutral
    let minTy = Number.POSITIVE_INFINITY
    for (let t = 0.52 * (2 / 3); t < 0.52; t += 1 / 60) {
      minTy = Math.min(minTy, computePaintedActionTransform('crouchToStand', t, 0.52).ty)
    }
    expect(minTy).toBeLessThan(-2.5) // the rise beat visibly lifts
    // Both transitions end settled on identity.
    expect(computePaintedActionTransform('crouchToStand', 0.52, 0.52)).toEqual({
      tx: 0,
      ty: 0,
      sx: 1,
      sy: 1,
      rotDeg: 0,
    })
  })

  it('fallOnFloor exhibits a measurable horizontal impact shudder near touchdown', () => {
    const m = computePaintedActionTransform('fallOnFloor', 0.03, 1.25)
    expect(Math.abs(m.tx)).toBeGreaterThan(0.5) // shudder reads on screen
    // The exhale beat has no horizontal drift left.
    expect(computePaintedActionTransform('fallOnFloor', 0.8, 1.25).tx).toBe(0)
  })

  it('dustOff brush strokes oscillate horizontally through both fall06 and fall07', () => {
    const sweep = (from: number, to: number) => {
      let minTx = Number.POSITIVE_INFINITY
      let maxTx = Number.NEGATIVE_INFINITY
      for (let t = from; t < to; t += 1 / 60) {
        const tx = computePaintedActionTransform('dustOff', t, 1.65).tx
        minTx = Math.min(minTx, tx)
        maxTx = Math.max(maxTx, tx)
      }
      return { minTx, maxTx }
    }
    const sleeve = sweep(0.35, 1.0) // fall06: 3 sleeve strokes
    expect(sleeve.minTx).toBeLessThan(-1)
    expect(sleeve.maxTx).toBeGreaterThan(1)
    const trousers = sweep(1.0, 1.65) // fall07: 3 trouser strokes
    expect(trousers.minTx).toBeLessThan(-1)
    expect(trousers.maxTx).toBeGreaterThan(1)
    // The settle beat before the brushes has no horizontal swing.
    const settle = sweep(0, 0.35)
    expect(settle.minTx).toBe(0)
    expect(settle.maxTx).toBe(0)
  })

  it('angry fades its glare breath out close to identity by the end', () => {
    const live = computePaintedActionTransform('angry', 0.5, 1.45)
    expect(live.ty).not.toBe(0) // breathing mid-glare
    const end = computePaintedActionTransform('angry', 1.45, 1.45)
    expect(end.tx).toBe(0)
    expect(end.ty).toBeCloseTo(0, 6) // fade reaches ~0 (fp residue only)
    expect(end.sx).toBeCloseTo(1, 6)
    expect(end.sy).toBeCloseTo(1, 6)
    expect(end.rotDeg).toBeCloseTo(0, 6)
  })
})
