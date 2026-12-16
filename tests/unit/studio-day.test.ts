import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  CINEMATIC_QUERY,
  DAY_SEQUENCE,
  LAMP_FOCAL,
  NIGHT_SHIFT_SEQUENCE,
  PAINTING,
  PLATES,
  PLATE_ORDER,
  STATIONS,
  STATION_ORDER,
  availablePlates,
  baseZoom,
  calmEase,
  cameraAt,
  coverBox,
  dominantPlate,
  interpolateStation,
  lampLevel,
  layerOpacities,
  moveWindowFor,
  plateMix,
  resolvePlate,
  stationLook,
  stationProgress,
  type PlateId,
  type StationId,
} from '@/lib/studio-day'

const ROOT = join(import.meta.dirname, '..', '..')
const sum = (weights: Partial<Record<PlateId, number>>) =>
  Object.values(weights).reduce((total, w) => total + (w ?? 0), 0)

/** Width × height of a WebP file (VP8, VP8L and VP8X containers). */
function webpSize(path: string): { width: number; height: number } {
  const b = readFileSync(path)
  expect(b.toString('ascii', 0, 4)).toBe('RIFF')
  expect(b.toString('ascii', 8, 12)).toBe('WEBP')
  const chunk = b.toString('ascii', 12, 16)
  if (chunk === 'VP8 ') {
    return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff }
  }
  if (chunk === 'VP8L') {
    const bits = b.readUInt32LE(21)
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
  }
  // VP8X: 24-bit canvas width/height minus one.
  return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 }
}

/** The two placeholder plates the engine first shipped with: exercises the stand-in logic. */
const SPIKE: PlateId[] = ['morning', 'golden']

describe('station table (studio-day.md §3)', () => {
  it('covers every station id with focal points inside the painting', () => {
    expect(Object.keys(STATIONS).sort()).toEqual([...STATION_ORDER].sort())
    for (const station of Object.values(STATIONS)) {
      for (const v of [station.fx, station.fy]) {
        expect(v).toBeGreaterThan(0)
        expect(v).toBeLessThan(1)
      }
      expect(station.zoom).toBeGreaterThanOrEqual(1)
      expect(station.bandZoom).toBeGreaterThanOrEqual(1)
    }
    expect(LAMP_FOCAL).toEqual({ fx: 0.29, fy: 0.53 })
    expect(STATIONS.monitor).toMatchObject({ fx: 0.2, fy: 0.57, zoom: 2.6 })
    expect(STATIONS.door).toMatchObject({ fx: 0.84, fy: 0.58, zoom: 1.7 })
  })

  it('orders the stations left to right through the room', () => {
    const fxs = STATION_ORDER.slice(1).map((id) => STATIONS[id].fx)
    expect([...fxs].sort((a, b) => a - b)).toEqual(fxs)
  })
})

describe('plate files (studio-day.md §4)', () => {
  it('marks exactly the plates whose files ship as available', () => {
    for (const id of PLATE_ORDER) {
      const onDisk = existsSync(join(ROOT, 'public', PLATES[id].src))
      expect({ id, available: PLATES[id].available }).toEqual({ id, available: onDisk })
    }
    expect(availablePlates()).toEqual(['morning', 'noon', 'golden', 'dusk', 'night'])
  })

  it('ships every available plate at the painting size', () => {
    for (const id of availablePlates()) {
      expect(webpSize(join(ROOT, 'public', PLATES[id].src))).toEqual({
        width: PAINTING.width,
        height: PAINTING.height,
      })
    }
  })

  it('keeps the cinematic media query identical in CSS and JS', () => {
    const css = readFileSync(join(ROOT, 'src', 'styles', 'globals.css'), 'utf8')
    expect(css).toContain(`@media ${CINEMATIC_QUERY}`)
  })
})

describe('coverBox (cover-and-focus camera)', () => {
  it('covers the frame at zoom 1 and centres the focal point when there is room', () => {
    const box = coverBox(1600, 900, 800, 450, 2, 0.5, 0.5)
    expect(box.w).toBeCloseTo(1600)
    expect(box.h).toBeCloseTo(900)
    expect(box.x).toBeCloseTo(400 - 800)
    expect(box.y).toBeCloseTo(225 - 450)
  })

  it('never lets an edge of the painting into the frame', () => {
    for (const [fx, fy] of [
      [0, 0],
      [1, 1],
      [0.02, 0.98],
      [0.98, 0.02],
    ]) {
      for (const z of [1, 1.7, 2.6]) {
        const box = coverBox(1344, 756, 1440, 900, z, fx, fy)
        expect(box.x).toBeLessThanOrEqual(0)
        expect(box.y).toBeLessThanOrEqual(0)
        expect(box.x + box.w).toBeGreaterThanOrEqual(1440 - 1e-6)
        expect(box.y + box.h).toBeGreaterThanOrEqual(900 - 1e-6)
      }
    }
  })

  it('pins the left edge for a focal point near the left (clamped, not centred)', () => {
    const box = coverBox(1344, 756, 1440, 900, 1, 0.05, 0.5)
    expect(box.x).toBe(0)
  })

  it('covers a frame taller than the painting by height', () => {
    const box = coverBox(1344, 756, 390, 844, 1, 0.5, 0.5)
    expect(box.h).toBeCloseTo(844)
    expect(box.w).toBeGreaterThan(390)
  })

  it('never zooms out below cover', () => {
    const a = coverBox(1344, 756, 1440, 900, 0.5, 0.5, 0.5)
    const b = coverBox(1344, 756, 1440, 900, 1, 0.5, 0.5)
    expect(a).toEqual(b)
  })
})

describe('interpolateStation', () => {
  const a = { fx: STATIONS.monitor.fx, fy: STATIONS.monitor.fy, zoom: STATIONS.monitor.zoom }
  const b = { fx: STATIONS.door.fx, fy: STATIONS.door.fy, zoom: STATIONS.door.zoom }

  it('starts exactly at a and ends exactly at b', () => {
    expect(interpolateStation(a, b, 0)).toEqual(a)
    expect(interpolateStation(a, b, 1)).toEqual(b)
    expect(interpolateStation(a, b, -3)).toEqual(a)
    expect(interpolateStation(a, b, 7)).toEqual(b)
  })

  it('moves monotonically along the room without overshoot', () => {
    let previous = a.fx
    for (let t = 0.05; t <= 1; t += 0.05) {
      const pose = interpolateStation(a, b, t)
      expect(pose.fx).toBeGreaterThanOrEqual(previous - 1e-9)
      expect(pose.fx).toBeLessThanOrEqual(b.fx + 1e-9)
      expect(pose.zoom).toBeGreaterThanOrEqual(1)
      previous = pose.fx
    }
  })

  it('pulls back mid-way on a far move, never below zoom 1', () => {
    const mid = interpolateStation(a, b, 0.5)
    expect(mid.zoom).toBeLessThan(Math.min(a.zoom, b.zoom))
    expect(mid.zoom).toBeGreaterThanOrEqual(1)
  })

  it('uses a soft ease that is still at both ends', () => {
    expect(calmEase(0)).toBe(0)
    expect(calmEase(1)).toBe(1)
    expect(calmEase(0.5)).toBeCloseTo(0.5)
    expect(calmEase(0.02)).toBeLessThan(0.002)
  })
})

describe('scroll → station progress', () => {
  const vh = 900
  const windows = [
    moveWindowFor(1000, 600, vh),
    moveWindowFor(3000, 600, vh),
    moveWindowFor(5000, 600, vh),
  ]

  it('derives the move window from the vista geometry', () => {
    expect(windows[0]).toEqual({ start: 100, end: 850 })
  })

  it('rests on the wide shot before the first window and on the last station after', () => {
    expect(stationProgress(0, windows)).toBe(0)
    expect(stationProgress(100, windows)).toBe(0)
    expect(stationProgress(1000, windows)).toBe(1)
    expect(stationProgress(2000, windows)).toBe(1)
    expect(stationProgress(99999, windows)).toBe(3)
  })

  it('is fractional inside a window and monotonic in scroll', () => {
    expect(stationProgress(475, windows)).toBeCloseTo(0.5)
    let previous = -1
    for (let s = -500; s < 7000; s += 37) {
      const q = stationProgress(s, windows)
      expect(q).toBeGreaterThanOrEqual(previous)
      previous = q
    }
  })

  it('stays monotonic when windows overlap (very short sections)', () => {
    const tight = [
      { start: 0, end: 500 },
      { start: 300, end: 600 },
    ]
    let previous = -1
    for (let s = 0; s < 800; s += 10) {
      const q = stationProgress(s, tight)
      expect(q).toBeGreaterThanOrEqual(previous)
      previous = q
    }
    expect(stationProgress(800, tight)).toBe(2)
  })

  it('walks the camera along the route', () => {
    const route = [STATIONS.desk, STATIONS.monitor, STATIONS.board]
    expect(cameraAt(0, route)).toMatchObject({ fx: 0.2, zoom: 1 })
    expect(cameraAt(1, route)).toMatchObject({ fx: 0.2, zoom: 2.6 })
    expect(cameraAt(2, route)).toMatchObject({ fx: 0.57, zoom: 2.1 })
    expect(cameraAt(9, route)).toMatchObject({ fx: 0.57, zoom: 2.1 })
  })

  it('lays the camera out no larger than the painting', () => {
    // Spike painting is smaller than a 1440 cover: layout at cover.
    expect(baseZoom(1344, 756, 1440, 900, 2.6)).toBe(1)
    // A 3200 px final plate gets rasterised at up to its own width.
    expect(baseZoom(3200, 1800, 1440, 900, 2.6)).toBeCloseTo(2)
    expect(baseZoom(9000, 5062, 1440, 900, 2.6)).toBe(2.6)
  })
})

describe('plate cross-fade', () => {
  const all: PlateId[] = ['morning', 'noon', 'golden', 'dusk', 'night']

  it('weights always sum to 1 over existing plates', () => {
    for (const available of [
      availablePlates(),
      all,
      ['golden'] as PlateId[],
      ['morning', 'night'] as PlateId[],
    ]) {
      for (const sequence of [DAY_SEQUENCE, NIGHT_SHIFT_SEQUENCE]) {
        for (let p = -0.2; p <= 1.2; p += 0.01) {
          const mix = plateMix(p, sequence, available)
          expect(sum(mix.weights)).toBeCloseTo(1, 10)
          for (const id of Object.keys(mix.weights)) expect(available).toContain(id)
          expect(mix.overlay).toBeGreaterThanOrEqual(0)
          expect(mix.overlay).toBeLessThanOrEqual(1)
        }
      }
    }
  })

  it('hits each stop exactly when every plate exists', () => {
    for (const stop of DAY_SEQUENCE) {
      expect(plateMix(stop.at, DAY_SEQUENCE, all)).toEqual({
        weights: { [stop.plate]: 1 },
        overlay: 0,
      })
    }
    const half = plateMix(0.125, DAY_SEQUENCE, all).weights
    expect(half.morning).toBeCloseTo(0.5)
    expect(half.noon).toBeCloseTo(0.5)
    // A real night plate standing in for dusk needs no extra overlay.
    expect(resolvePlate('dusk', ['morning', 'night'])).toEqual({ plate: 'night', overlay: 0 })
  })

  it('skips missing plates gracefully: stand-ins plus the night overlay', () => {
    const available = SPIKE
    expect(resolvePlate('noon', available)).toEqual({ plate: 'morning', overlay: 0 })
    expect(resolvePlate('dusk', available)).toEqual({
      plate: 'golden',
      overlay: PLATES.dusk.approxOverlay,
    })
    expect(resolvePlate('night', available)).toEqual({
      plate: 'golden',
      overlay: PLATES.night.approxOverlay,
    })
    expect(plateMix(0.25, DAY_SEQUENCE, available)).toEqual({ weights: { morning: 1 }, overlay: 0 })
    expect(plateMix(1, DAY_SEQUENCE, available)).toEqual({ weights: { golden: 1 }, overlay: PLATES.night.approxOverlay })
    // A real night plate replaces the overlay.
    expect(plateMix(1, DAY_SEQUENCE, [...available, 'night'])).toEqual({
      weights: { night: 1 },
      overlay: 0,
    })
    expect(() => resolvePlate('noon', [])).toThrow()
  })

  it('runs the night shift dusk → night under the Lamp-on theme', () => {
    expect(plateMix(0, NIGHT_SHIFT_SEQUENCE, all)).toEqual({ weights: { dusk: 1 }, overlay: 0 })
    expect(plateMix(1, NIGHT_SHIFT_SEQUENCE, all)).toEqual({ weights: { night: 1 }, overlay: 0 })
    const spike = SPIKE
    const start = plateMix(0, NIGHT_SHIFT_SEQUENCE, spike)
    const end = plateMix(1, NIGHT_SHIFT_SEQUENCE, spike)
    expect(start.weights).toEqual({ golden: 1 })
    expect(end.weights).toEqual({ golden: 1 })
    expect(start.overlay).toBeCloseTo(PLATES.dusk.approxOverlay)
    expect(end.overlay).toBeCloseTo(PLATES.night.approxOverlay)
    expect(plateMix(0.5, NIGHT_SHIFT_SEQUENCE, spike).overlay).toBeGreaterThan(start.overlay)
  })

  it('stacks layers so the composite equals the weights', () => {
    const order: PlateId[] = ['morning', 'golden']
    expect(layerOpacities(order, { morning: 1 })).toEqual({ morning: 1, golden: 0 })
    expect(layerOpacities(order, { golden: 1 })).toEqual({ morning: 0, golden: 1 })
    expect(layerOpacities(order, { morning: 0.25, golden: 0.75 })).toEqual({
      morning: 1,
      golden: 0.75,
    })
    const three = layerOpacities(['morning', 'noon', 'golden'], {
      morning: 0.2,
      noon: 0.3,
      golden: 0.5,
    })
    // Composite share of the bottom layer = 1 · (1 − 0.6) · (1 − 0.5) = 0.2.
    expect(three.morning * (1 - three.noon) * (1 - three.golden)).toBeCloseTo(0.2)
    expect(three.noon * (1 - three.golden)).toBeCloseTo(0.3)
  })

  it('picks the dominant plate for a static vignette', () => {
    expect(dominantPlate({ weights: { morning: 0.3, golden: 0.7 }, overlay: 0 })).toBe('golden')
  })
})

describe('lamp and static station looks', () => {
  const route = ['monitor', 'frames', 'board', 'door'] as const

  it('keeps the lamp off all day and floods it on the way to the door', () => {
    const full: StationId[] = ['desk', ...route]
    expect(lampLevel(0, full, false)).toBe(0)
    expect(lampLevel(3, full, false)).toBe(0)
    expect(lampLevel(3.5, full, false)).toBeCloseTo(0.5)
    expect(lampLevel(4, full, false)).toBe(1)
    expect(lampLevel(0, full, true)).toBe(1)
    expect(lampLevel(4, ['desk', 'monitor', 'board'] as StationId[], false)).toBe(0)
  })

  it('gives every station its own time of day, morning first and night at the door', () => {
    const looks = route.map((_, i) => stationLook(i, route.length, route, false, SPIKE))
    expect(looks[0]).toEqual({ plate: 'morning', overlay: 0, lamp: 0 })
    expect(looks[1].plate).toBe('golden')
    expect(looks[3]).toEqual({ plate: 'golden', overlay: PLATES.night.approxOverlay, lamp: 1 })
    const overlays = looks.map((look) => look.overlay)
    expect([...overlays].sort((a, b) => a - b)).toEqual(overlays)
  })

  it('renders the night shift with the lamp on everywhere', () => {
    const looks = route.map((_, i) => stationLook(i, route.length, route, true, SPIKE))
    for (const look of looks) expect(look.lamp).toBe(1)
    expect(looks[0].overlay).toBeLessThan(looks[3].overlay)
  })

  it('uses the real plates with no overlay once every plate ships', () => {
    const day = route.map((_, i) => stationLook(i, route.length, route, false))
    expect(['morning', 'noon']).toContain(day[0].plate)
    expect(day[3]).toEqual({ plate: 'night', overlay: 0, lamp: 1 })
    for (const look of day) expect(look.overlay).toBe(0)
    const shift = route.map((_, i) => stationLook(i, route.length, route, true))
    for (const look of shift) {
      expect(['dusk', 'night']).toContain(look.plate)
      expect(look.overlay).toBe(0)
    }
  })
})
