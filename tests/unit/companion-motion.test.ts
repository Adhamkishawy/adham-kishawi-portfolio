import { describe, expect, it } from 'vitest'

import {
  computePaintedActionTransform,
  computeRestMicroLife,
  type PaintedActionKind,
} from '@/lib/companion-motion'

/** Every kind's real in-dock duration (must stay 1:1 with CompanionDock). */
const DURATIONS: Record<PaintedActionKind, number> = {
  anticipation: 0.15,
  airborneJump: 1,
  landHold: 0.18,
  perchSettle: 0.44,
  crouchToSit: 0.48,
  crouchToStand: 0.48,
  fallOnFloor: 0.76,
  getUpPush: 0.64,
  dustOff: 1.36,
  angry: 1.15,
  wave: 1.55,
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
    const m = computePaintedActionTransform('anticipation', 0.075, 0.15) // u = 0.5
    expect(m.ty).toBeGreaterThan(1) // sinks
    expect(m.sy).toBeLessThan(1) // compresses
    expect(m.sx).toBeGreaterThan(1) // widens
    expect(m.rotDeg).toBeGreaterThan(0) // leans
    // At t=0 nothing has moved yet.
    expect(computePaintedActionTransform('anticipation', 0, 0.15)).toEqual({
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
    const m = computePaintedActionTransform('landHold', 0.18, 0.18)
    expect(Math.abs(m.ty)).toBeLessThan(0.5)
    expect(Math.abs(m.sx - 1)).toBeLessThan(0.01)
    expect(Math.abs(m.sy - 1)).toBeLessThan(0.01)
    expect(m.rotDeg).toBe(0)
  })

  it('perchSettle starts elevated and lands cleanly near ty = 0 on the card edge', () => {
    const start = computePaintedActionTransform('perchSettle', 0, 0.44)
    expect(start.ty).toBeLessThan(-10) // still dropping in from above
    const midDrop = computePaintedActionTransform('perchSettle', 0.12, 0.44)
    expect(midDrop.ty).toBeLessThan(0) // halfway through the drop
    const touchdown = computePaintedActionTransform('perchSettle', 0.44, 0.44)
    expect(Math.abs(touchdown.ty)).toBeLessThan(0.5) // cushion fully absorbed
  })

  it('crouchToSit drops with weight while crouchToStand lifts mid-push', () => {
    // crouchToSit starts on exact identity, reaches the full weighted drop at
    // the u = 0.68 split, and settles back to identity at t = 0.48.
    const sitStart = computePaintedActionTransform('crouchToSit', 0, 0.48)
    expect(sitStart.ty).toBe(0) // exact identity before the drop
    const sitDeep = computePaintedActionTransform('crouchToSit', 0.33, 0.48) // u ≈ 0.6875
    expect(sitDeep.ty).toBeGreaterThan(3) // full weighted drop at the split
    expect(computePaintedActionTransform('crouchToSit', 0.48, 0.48)).toEqual({
      tx: 0,
      ty: 0,
      sx: 1,
      sy: 1,
      rotDeg: 0,
    })
    // crouchToStand coils down around u = 0.28, then pushes past neutral into
    // the rise around u = 0.72, and settles to identity at t = 0.48.
    const standCoil = computePaintedActionTransform('crouchToStand', 0.134, 0.48) // u ≈ 0.28
    expect(standCoil.ty).toBeGreaterThan(1.5) // weight settles before the push
    const standRise = computePaintedActionTransform('crouchToStand', 0.346, 0.48) // u ≈ 0.72
    expect(standRise.ty).toBeLessThan(-2.5) // the rise beat visibly lifts
    expect(computePaintedActionTransform('crouchToStand', 0.48, 0.48)).toEqual({
      tx: 0,
      ty: 0,
      sx: 1,
      sy: 1,
      rotDeg: 0,
    })
  })

  it('crouchToSit / crouchToStand stay smooth at 60fps: zero velocity snaps (batch 22)', () => {
    for (const kind of ['crouchToSit', 'crouchToStand'] as const) {
      // Exact identity at both ends of the transition.
      expect(computePaintedActionTransform(kind, 0, 0.48)).toEqual({
        tx: 0,
        ty: 0,
        sx: 1,
        sy: 1,
        rotDeg: 0,
      })
      let prev = computePaintedActionTransform(kind, 0, 0.48)
      for (let t = 1 / 60; t < 0.48; t += 1 / 60) {
        const m = computePaintedActionTransform(kind, t, 0.48)
        expect(Math.abs(m.ty - prev.ty), `${kind} t=${t.toFixed(3)} |Δty| <= 0.8`).toBeLessThanOrEqual(0.8)
        expect(Math.abs(m.rotDeg - prev.rotDeg), `${kind} t=${t.toFixed(3)} |ΔrotDeg| <= 0.5`).toBeLessThanOrEqual(0.5)
        expect(Math.abs(m.sx - prev.sx), `${kind} t=${t.toFixed(3)} |Δsx| <= 0.015`).toBeLessThanOrEqual(0.015)
        expect(Math.abs(m.sy - prev.sy), `${kind} t=${t.toFixed(3)} |Δsy| <= 0.015`).toBeLessThanOrEqual(0.015)
        prev = m
      }
      expect(computePaintedActionTransform(kind, 0.48, 0.48)).toEqual({
        tx: 0,
        ty: 0,
        sx: 1,
        sy: 1,
        rotDeg: 0,
      })
    }
  })

  it('fallOnFloor exhibits a measurable horizontal impact shudder near touchdown', () => {
    const m = computePaintedActionTransform('fallOnFloor', 0.03, 0.76)
    expect(Math.abs(m.tx)).toBeGreaterThan(0.5) // shudder reads on screen
    // The exhale beat has no horizontal drift left.
    expect(computePaintedActionTransform('fallOnFloor', 0.6, 0.76).tx).toBe(0)
  })

  it('dustOff brush strokes oscillate horizontally through both fall06 and fall07', () => {
    const sweep = (from: number, to: number) => {
      let minTx = Number.POSITIVE_INFINITY
      let maxTx = Number.NEGATIVE_INFINITY
      for (let t = from; t < to; t += 1 / 60) {
        const tx = computePaintedActionTransform('dustOff', t, 1.36).tx
        minTx = Math.min(minTx, tx)
        maxTx = Math.max(maxTx, tx)
      }
      return { minTx, maxTx }
    }
    const sleeve = sweep(0.22, 0.79) // fall06: 3 sleeve strokes
    expect(sleeve.minTx).toBeLessThan(-1)
    expect(sleeve.maxTx).toBeGreaterThan(1)
    const trousers = sweep(0.79, 1.36) // fall07: 3 trouser strokes
    expect(trousers.minTx).toBeLessThan(-1)
    expect(trousers.maxTx).toBeGreaterThan(1)
    // The settle beat before the brushes has no horizontal swing.
    const settle = sweep(0, 0.22)
    expect(settle.minTx).toBe(0)
    expect(settle.maxTx).toBe(0)
  })

  it('angry fades its glare breath out close to identity by the end', () => {
    const live = computePaintedActionTransform('angry', 0.5, 1.15)
    expect(live.ty).not.toBe(0) // breathing mid-glare
    const end = computePaintedActionTransform('angry', 1.15, 1.15)
    expect(end.tx).toBe(0)
    expect(end.ty).toBeCloseTo(0, 6) // fade reaches ~0 (fp residue only)
    expect(end.sx).toBeCloseTo(1, 6)
    expect(end.sy).toBeCloseTo(1, 6)
    expect(end.rotDeg).toBeCloseTo(0, 6)
  })

  it('wave starts and settles on exact identity while swaying warmly mid-greeting', () => {
    // Ramps in softly from idle: nothing has moved at t = 0.
    expect(computePaintedActionTransform('wave', 0, 1.55)).toEqual({
      tx: 0,
      ty: 0,
      sx: 1,
      sy: 1,
      rotDeg: 0,
    })
    // Mid-greeting: a gentle lift (ty < 0) plus a visible greeting sway.
    const mid = computePaintedActionTransform('wave', 0.5, 1.55)
    expect(mid.ty).toBeLessThan(0)
    expect(mid.ty).toBeLessThanOrEqual(-1) // the micro-lift reads on screen
    expect(mid.rotDeg).not.toBe(0)
    // Settles back to exact identity by the end of the wave.
    expect(computePaintedActionTransform('wave', 1.55, 1.55)).toEqual({
      tx: 0,
      ty: 0,
      sx: 1,
      sy: 1,
      rotDeg: 0,
    })
  })
})

describe('Everyday rest micro-life (computeRestMicroLife, 007b batch 17)', () => {
  const REST_ACTIVITIES = [
    'floorCoffee',
    'sitCoffee',
    'floorBook',
    'sitBook',
    'floorLaptop',
    'sitLaptop',
  ] as const

  it('returns finite bounded samples for every rest activity across long horizons', () => {
    for (const activity of REST_ACTIVITIES) {
      for (let t = 0; t <= 12; t += 1 / 60) {
        const m = computeRestMicroLife(activity, t)
        expect(Number.isFinite(m.tx), `${activity} t=${t.toFixed(3)} tx finite`).toBe(true)
        expect(Number.isFinite(m.ty), `${activity} t=${t.toFixed(3)} ty finite`).toBe(true)
        expect(Number.isFinite(m.rotDeg), `${activity} t=${t.toFixed(3)} rotDeg finite`).toBe(true)
        expect(Math.abs(m.tx), `${activity} t=${t.toFixed(3)} |tx| <= 2`).toBeLessThanOrEqual(2)
        expect(Math.abs(m.ty), `${activity} t=${t.toFixed(3)} |ty| <= 2.5`).toBeLessThanOrEqual(2.5)
        expect(Math.abs(m.rotDeg), `${activity} t=${t.toFixed(3)} |rotDeg| <= 2.5`).toBeLessThanOrEqual(2.5)
        expect(typeof m.sipExhale).toBe('boolean')
      }
    }
  })

  it('treats dead time inputs (negative / NaN / ±Infinity) as t=0', () => {
    const deadTimes = [-3, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]
    for (const activity of REST_ACTIVITIES) {
      const atZero = computeRestMicroLife(activity, 0)
      for (const bad of deadTimes) {
        expect(computeRestMicroLife(activity, bad), `${activity} t=${bad}`).toEqual(atZero)
      }
      expect(atZero).toEqual({ tx: 0, ty: 0, rotDeg: 0, sipExhale: false })
    }
  })

  it('returns exact stillness for non-rest activities', () => {
    for (const activity of ['idle', 'walk', 'angry']) {
      for (const t of [0, 0.5, 2.7]) {
        expect(computeRestMicroLife(activity, t), `${activity} t=${t}`).toEqual({
          tx: 0,
          ty: 0,
          rotDeg: 0,
          sipExhale: false,
        })
      }
    }
  })

  it('coffee: mid-sip nod around t = 0.95 and a warm exhale flag around t = 1.50', () => {
    const sip = computeRestMicroLife('sitCoffee', 0.95)
    expect(sip.rotDeg).toBeLessThan(-1) // head tilts toward the mug
    expect(sip.ty).toBeLessThan(-0.8) // lifted toward the mug
    expect(sip.sipExhale).toBe(false)
    const exhale = computeRestMicroLife('floorCoffee', 1.5)
    expect(exhale.sipExhale).toBe(true) // extra steam cue window
    expect(Math.abs(exhale.rotDeg)).toBeLessThanOrEqual(0.4) // gentle settle only
    // Outside the exhale window the flag is strictly off again.
    expect(computeRestMicroLife('floorCoffee', 1.7).sipExhale).toBe(false)
  })

  it('book: page-turn shift around t = 2.08, calm scanning otherwise', () => {
    const turn = computeRestMicroLife('sitBook', 2.08)
    expect(turn.tx).toBeGreaterThan(0.5) // leans across the page
    expect(turn.ty).toBeLessThan(0)
    expect(turn.rotDeg).toBeGreaterThan(0.5)
    const calm = computeRestMicroLife('floorBook', 1.0)
    expect(calm.tx).toBe(0) // no horizontal drift while reading
    expect(Math.abs(calm.ty)).toBeLessThanOrEqual(0.4)
    expect(Math.abs(calm.rotDeg)).toBeLessThanOrEqual(0.6)
  })

  it('laptop: typing burst oscillates visibly then pauses cleanly', () => {
    let minTx = Number.POSITIVE_INFINITY
    let maxTx = Number.NEGATIVE_INFINITY
    for (let t = 0.5; t <= 1.5; t += 1 / 60) {
      const tx = computeRestMicroLife('sitLaptop', t).tx
      minTx = Math.min(minTx, tx)
      maxTx = Math.max(maxTx, tx)
    }
    expect(maxTx - minTx).toBeGreaterThan(0.5) // rhythmic typing oscillation
    const pause = computeRestMicroLife('floorLaptop', 2.4)
    expect(pause.tx).toBe(0) // screen-read pause: no typing rhythm
    expect(pause.ty).toBe(0)
    expect(Math.abs(pause.rotDeg)).toBeLessThanOrEqual(0.4) // tiny readability tilt only
    expect(pause.sipExhale).toBe(false)
  })
})
