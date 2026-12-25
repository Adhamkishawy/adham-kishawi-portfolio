import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  CINEMATIC_QUERY,
  DAY_SEQUENCE,
  HERO_FIGURE,
  HERO_FRAMING,
  LAMP_FOCAL,
  MONITOR_SCREEN,
  MUG_FOCAL,
  NIGHT_SHIFT_SEQUENCE,
  PAINTING,
  PAINTING_SM,
  PLATES,
  PLATE_SIZES,
  PLATE_ORDER,
  SPLIT_FRAMING,
  STATIONS,
  STATION_ORDER,
  availablePlates,
  baseZoom,
  calmEase,
  cameraAt,
  coverBox,
  dominantPlate,
  heroCamera,
  heroHandoff,
  edgeFeather,
  poseWeights,
  farewellPose,
  responsiveCameraPose,
  availablePoses,
  STATION_POSES,
  POSE_FLOOR,
  EDGE_FEATHER,
  interpolateStation,
  lampLevel,
  layerOpacities,
  moveWindowFor,
  plateMix,
  plateSrcSet,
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
    expect(STATIONS.monitor).toMatchObject({ fx: 0.24, fy: 0.54, zoom: 2.6 })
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

  it('ships every available plate at the painting size, with its small variant', () => {
    expect(PAINTING).toEqual({ width: 3200, height: 1800 })
    expect(PAINTING.width / PAINTING.height).toBeCloseTo(PAINTING_SM.width / PAINTING_SM.height, 2)
    for (const id of availablePlates()) {
      expect(webpSize(join(ROOT, 'public', PLATES[id].src))).toEqual({
        width: PAINTING.width,
        height: PAINTING.height,
      })
      expect(webpSize(join(ROOT, 'public', PLATES[id].srcSm))).toEqual({
        width: PAINTING_SM.width,
        height: PAINTING_SM.height,
      })
      expect(plateSrcSet(id)).toBe(
        `${PLATES[id].srcSm} ${PAINTING_SM.width}w, ${PLATES[id].src} ${PAINTING.width}w`,
      )
    }
  })

  it('picks the small plate below the desktop breakpoint up to DPR 3, the full plate above', () => {
    const [mobile, desktop] = PLATE_SIZES.split(',').map((part) => part.trim())
    expect(mobile).toMatch(/^\(max-width: 1023px\) (\d+)px$/)
    const slot = Number(/(\d+)px$/.exec(mobile)![1])
    expect(slot * 3).toBeLessThanOrEqual(PAINTING_SM.width)
    expect(Number(/^(\d+)px$/.exec(desktop)![1])).toBeGreaterThan(PAINTING_SM.width)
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

describe('responsiveCameraPose', () => {
  const SPLIT_VIEWS = [
    [1024, 768],
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
    [2560, 1080],
  ] as const
  /** The station's figure in frame px, through the same free-edged camera the stage uses. */
  const figureIn = (id: StationId, fw: number, fh: number, dir: 'ltr' | 'rtl') => {
    const pose = responsiveCameraPose(STATIONS[id], fw, fh, dir)
    const box = coverBox(PAINTING.width, PAINTING.height, fw, fh, pose.zoom, pose.fx, pose.fy, true)
    const fig = STATION_POSES[id].box
    return {
      box,
      left: box.x + fig.x * box.w,
      right: box.x + (fig.x + fig.w) * box.w,
      top: box.y + fig.y * box.h,
    }
  }

  it('split framing: Adham stands whole on the side the copy leaves free, in both directions', () => {
    for (const [fw, fh] of SPLIT_VIEWS) {
      for (const id of STATION_ORDER) {
        // The desk is the hero's shot (heroCamera, tested below); here it is only passed through.
        if (id === 'desk') continue
        const ltr = figureIn(id, fw, fh, 'ltr')
        const rtl = figureIn(id, fw, fh, 'rtl')
        const at = `${id} on ${fw}x${fh}`
        expect((ltr.left + ltr.right) / 2, `${at} ltr side`).toBeGreaterThan(fw * 0.55)
        expect(ltr.right, `${at} ltr edge`).toBeLessThanOrEqual(fw)
        expect((rtl.left + rtl.right) / 2, `${at} rtl side`).toBeLessThan(fw * 0.45)
        expect(rtl.left, `${at} rtl edge`).toBeGreaterThanOrEqual(0)
        expect(rtl.top, `${at} head`).toBeCloseTo(ltr.top, 6)
      }
    }
  })

  it('split framing: the painting always covers the full height and clears the header', () => {
    for (const [fw, fh] of SPLIT_VIEWS) {
      for (const id of STATION_ORDER) {
        const { box, top } = figureIn(id, fw, fh, 'ltr')
        const at = `${id} on ${fw}x${fh}`
        expect(box.y, at).toBeLessThanOrEqual(1e-6)
        expect(box.y + box.h, at).toBeGreaterThanOrEqual(fh - 1e-6)
        expect(top, `${at} headroom`).toBeGreaterThanOrEqual(fh * SPLIT_FRAMING.headY - 1)
      }
    }
  })

  it('farewell: his face stands in the open band at the end of a stacked page', () => {
    for (const [fw, fh, top, open] of [
      [360, 640, -200, 220],
      [390, 844, -160, 260],
      [820, 1180, 136, 650],
    ] as const) {
      const pose = farewellPose(fw, fh, top, open)!
      const cover = Math.max((fw * PAINTING.height) / PAINTING.width, fh)
      const h = cover * pose.zoom
      const y = fh / 2 - pose.fy * h
      const head = y + STATION_POSES.door.box.y * h
      // Clear of the header, and of the paper above when the band starts lower.
      expect(head).toBeGreaterThanOrEqual(Math.max(88, top + 60))
      // Hair to chin (about 0.09 of the painting) inside the band.
      expect(head + 0.09 * h).toBeLessThanOrEqual(open)
      // No gap above or below the painting.
      expect(y).toBeLessThanOrEqual(0)
      expect(y + h).toBeGreaterThanOrEqual(fh - 0.5)
    }
  })

  it('farewell: none beside the copy, nor in a band too short for a face', () => {
    expect(farewellPose(1280, 800, 0, 400)).toBeNull()
    expect(farewellPose(390, 844, 0, 120)).toBeNull()
  })

  it('split framing starts exactly at 1024 px', () => {
    const below = responsiveCameraPose(STATIONS.board, 1023, 768)
    expect(below).toEqual(responsiveCameraPose(STATIONS.board, 1023, 768, 'rtl'))
    const from = responsiveCameraPose(STATIONS.board, 1024, 768)
    expect(from.fx).not.toBeCloseTo(responsiveCameraPose(STATIONS.board, 1024, 768, 'rtl').fx, 2)
  })

  it('tempers zoom and keeps non-desk painted figures framed inside portrait and medium viewports', () => {
    for (const [fw, fh] of [
      [390, 844],
      [360, 740],
      [768, 500],
      [900, 560],
      [1020, 600],
    ] as const) {
      const monitorPose = responsiveCameraPose(STATIONS.monitor, fw, fh)
      expect(monitorPose.zoom).toBeGreaterThanOrEqual(1)
      expect(monitorPose.zoom).toBeLessThan(STATIONS.monitor.zoom)

      for (const id of STATION_ORDER) {
        if (id === 'desk') continue
        const pose = responsiveCameraPose(STATIONS[id], fw, fh)
        const box = coverBox(PAINTING.width, PAINTING.height, fw, fh, pose.zoom, pose.fx, pose.fy)
        const fig = STATION_POSES[id].box
        const left = box.x + fig.x * box.w
        const right = box.x + (fig.x + fig.w) * box.w
        const top = box.y + fig.y * box.h
        expect(left, `${id} left on ${fw}x${fh}`).toBeGreaterThanOrEqual(-1)
        expect(right, `${id} right on ${fw}x${fh}`).toBeLessThanOrEqual(fw + 1)
        expect(top, `${id} headroom on ${fw}x${fh}`).toBeGreaterThanOrEqual(
          Math.max(88, fh * 0.25) - 1,
        )
      }
    }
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
    expect(cameraAt(1, route)).toMatchObject({ fx: 0.24, zoom: 2.6 })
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
    expect(plateMix(1, DAY_SEQUENCE, available)).toEqual({
      weights: { golden: 1 },
      overlay: PLATES.night.approxOverlay,
    })
    // A real night plate replaces the overlay.
    expect(plateMix(1, DAY_SEQUENCE, [...available, 'night'])).toEqual({
      weights: { night: 1 },
      overlay: 0,
    })
    expect(() => resolvePlate('noon', [])).toThrow()
  })

  it('keeps the whole night shift at night under the Lamp-on theme', () => {
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      expect(plateMix(p, NIGHT_SHIFT_SEQUENCE, all)).toEqual({ weights: { night: 1 }, overlay: 0 })
      const spike = plateMix(p, NIGHT_SHIFT_SEQUENCE, SPIKE)
      expect(spike.weights).toEqual({ golden: 1 })
      expect(spike.overlay).toBeCloseTo(PLATES.night.approxOverlay)
    }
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
    for (const look of looks) expect(look.overlay).toBeCloseTo(PLATES.night.approxOverlay)
  })

  it('uses the real plates with no overlay once every plate ships', () => {
    const day = route.map((_, i) => stationLook(i, route.length, route, false))
    expect(['morning', 'noon']).toContain(day[0].plate)
    expect(day[3]).toEqual({ plate: 'night', overlay: 0, lamp: 1 })
    for (const look of day) expect(look.overlay).toBe(0)
    const shift = route.map((_, i) => stationLook(i, route.length, route, true))
    for (const look of shift) {
      expect(look.plate).toBe('night')
      expect(look.overlay).toBe(0)
    }
  })
})

describe('hero framing ("the studio wakes up")', () => {
  const FRAMES = [
    [1440, 900],
    [1920, 1080],
    [1280, 720],
    [1024, 768],
    [2560, 1080],
  ] as const
  const figureOnScreen = (box: { x: number; w: number }) => ({
    left: box.x + HERO_FIGURE.box.x * box.w,
    right: box.x + (HERO_FIGURE.box.x + HERO_FIGURE.box.w) * box.w,
  })

  it('keeps the measured props inside the painting', () => {
    for (const rect of [HERO_FIGURE.box, MONITOR_SCREEN]) {
      expect(rect.x).toBeGreaterThan(0)
      expect(rect.y).toBeGreaterThan(0)
      expect(rect.x + rect.w).toBeLessThan(1)
      expect(rect.y + rect.h).toBeLessThan(1)
    }
    expect(MUG_FOCAL.fx).toBeGreaterThan(MONITOR_SCREEN.x + MONITOR_SCREEN.w)
    expect(webpSize(join(ROOT, 'public', HERO_FIGURE.src))).toEqual({
      width: HERO_FIGURE.width,
      height: HERO_FIGURE.height,
    })
  })

  it('stands Adham at a believable scale, feet on the floor', () => {
    // Head-to-feet ≈ 0.54 of the painting (door ≈ 0.57 at the wall).
    const feet = HERO_FIGURE.box.y + (1136 / HERO_FIGURE.height) * HERO_FIGURE.box.h
    const head = HERO_FIGURE.box.y + (7 / HERO_FIGURE.height) * HERO_FIGURE.box.h
    expect(feet - head).toBeGreaterThan(0.5)
    expect(feet - head).toBeLessThan(0.56)
    expect(feet).toBeGreaterThan(0.88) // below the shelf foot / skirting
    expect(feet).toBeLessThan(0.96)
  })

  it('desktop: covers the frame vertically and on the art side, Adham clear of the text column', () => {
    for (const [fw, fh] of FRAMES) {
      for (const dir of ['ltr', 'rtl'] as const) {
        const box = heroCamera(fw, fh, dir, 'desktop')
        expect(box.y).toBeLessThanOrEqual(0)
        expect(box.y + box.h).toBeGreaterThanOrEqual(fh - 1e-6)
        expect(box.x + box.w).toBeGreaterThanOrEqual(fw - 1e-6)
        if (dir === 'rtl') expect(box.x).toBeLessThanOrEqual(0)
        const fig = figureOnScreen(box)
        expect(fig.left).toBeGreaterThanOrEqual(0)
        expect(fig.right).toBeLessThanOrEqual(fw)
        // The text column takes ~45 % of the frame on the inline-start side.
        if (dir === 'ltr') expect(fig.left).toBeGreaterThan(fw * 0.46)
        else expect(fig.right).toBeLessThan(fw * 0.54)
      }
    }
  })

  it('desktop: the same painting in both directions — only the camera moves, never a flip', () => {
    const ltr = heroCamera(1440, 900, 'ltr', 'desktop')
    const rtl = heroCamera(1440, 900, 'rtl', 'desktop')
    expect(rtl.w).toBeCloseTo(ltr.w)
    expect(rtl.h).toBeCloseTo(ltr.h)
    expect(rtl.w).toBeGreaterThan(0)
    // Mirrored placement: the scene centre sits at anchor and 1 − anchor.
    const centre = (box: { x: number; w: number }) => box.x + HERO_FRAMING.desktop.sceneFx * box.w
    expect(centre(ltr) / 1440 + centre(rtl) / 1440).toBeCloseTo(1, 2)
  })

  it('the push-in never shows an edge of the painting', () => {
    const { from, fy } = HERO_FRAMING.push
    for (const [fw, fh] of FRAMES) {
      const box = heroCamera(fw, fh, 'rtl', 'desktop')
      const oy = box.y + fy * box.h
      expect(oy + (box.y - oy) * from).toBeLessThanOrEqual(0)
      expect(oy + (box.y + box.h - oy) * from).toBeGreaterThanOrEqual(fh)
    }
  })

  it('mobile: covers the frame and keeps desk and figure in shot', () => {
    for (const [fw, fh] of [
      [390, 380],
      [360, 320],
      [768, 460],
      [900, 416],
      [1020, 416],
    ] as const) {
      const box = heroCamera(fw, fh, 'ltr', 'mobile')
      expect(box.x).toBeLessThanOrEqual(0)
      expect(box.y).toBeLessThanOrEqual(0)
      expect(box.x + box.w).toBeGreaterThanOrEqual(fw - 1e-6)
      expect(box.y + box.h).toBeGreaterThanOrEqual(fh - 1e-6)
      const fig = figureOnScreen(box)
      expect(fig.left).toBeGreaterThan(0)
      expect(fig.right).toBeLessThanOrEqual(fw)
      expect(box.y + HERO_FIGURE.box.y * box.h, `hero figure top on ${fw}x${fh}`).toBeGreaterThanOrEqual(0)
      expect(box.x + MONITOR_SCREEN.x * box.w).toBeGreaterThan(0)
      expect(heroCamera(fw, fh, 'rtl', 'mobile')).toEqual(box)
    }
  })

  it('hands off calmly from the hero to the stage', () => {
    expect(heroHandoff(0, 400)).toBe(0)
    expect(heroHandoff(200, 400)).toBeCloseTo(0.5)
    expect(heroHandoff(400, 400)).toBe(1)
    expect(heroHandoff(900, 400)).toBe(1)
  })
})

describe('edgeFeather (T043: no hard painting edge during the hand-off)', () => {
  it('is off when the painting covers the view (the stage framing)', () => {
    expect(edgeFeather({ x: -40, w: 2000 }, 1440)).toEqual({ left: 0, right: 0 })
    expect(edgeFeather({ x: 0, w: 1440 }, 1440)).toEqual({ left: 0, right: 0 })
  })

  it('grows with how far an edge sits inside the view, capped at full', () => {
    expect(edgeFeather({ x: EDGE_FEATHER / 2, w: 2000 }, 1440).left).toBeCloseTo(0.5)
    expect(edgeFeather({ x: 313, w: 2000 }, 1440).left).toBe(1)
  })

  it('handles the far edge too (the painting sits left in RTL)', () => {
    const f = edgeFeather({ x: -700, w: 1800 }, 1440)
    expect(f.left).toBe(0)
    expect(f.right).toBe(1)
  })

  it('is continuous at the border, so the stage take-over never pops', () => {
    expect(edgeFeather({ x: 1, w: 2000 }, 1440).left).toBeLessThan(0.01)
  })
})

describe('painted companion poses (006)', () => {
  const ALL = availablePoses()
  const ROUTE = ['desk', 'monitor', 'shelf', 'board', 'frames', 'door'] as const

  it('every pose stands on the floor line at the hero body scale', () => {
    const hero = STATION_POSES.desk
    const heroScale = hero.box.h / hero.height
    for (const id of STATION_ORDER) {
      const pose = STATION_POSES[id]
      expect(pose.box.y + pose.box.h).toBeCloseTo(POSE_FLOOR, 2)
      expect(Math.abs(pose.box.h / pose.height / heroScale - 1)).toBeLessThan(0.05)
      // width follows the image aspect on the 16:9 painting
      expect(pose.box.w).toBeCloseTo((pose.width / pose.height) * pose.box.h * (1800 / 3200), 3)
    }
  })

  it('shows exactly one pose at each settled station', () => {
    for (let q = 0; q < ROUTE.length; q++) {
      const w = poseWeights(q, ROUTE, ALL, false)
      const full = Object.entries(w).filter(([, v]) => (v ?? 0) >= 0.999)
      expect(full.map(([id]) => id)).toEqual([ROUTE[q]])
      expect(Object.values(w).reduce((a, v) => a + (v ?? 0), 0)).toBeCloseTo(1, 3)
    }
  })

  it('shows one whole figure at every point of a move: never a see-through double', () => {
    for (let q = 0; q <= ROUTE.length - 1; q += 0.01) {
      const values = Object.values(poseWeights(q, ROUTE, ALL, false))
      expect(values.filter((v) => v === 1), `q=${q.toFixed(2)}`).toHaveLength(1)
      expect(values.every((v) => v === 0 || v === 1), `q=${q.toFixed(2)}`).toBe(true)
    }
    // He changes place half-way, while the camera travels.
    expect(poseWeights(1.49, ROUTE, ALL, false).monitor).toBe(1)
    expect(poseWeights(1.5, ROUTE, ALL, false).shelf).toBe(1)
  })

  it('is a pure function of q (reverses with the scroll)', () => {
    expect(poseWeights(2.37, ROUTE, ALL, false)).toEqual(poseWeights(2.37, ROUTE, ALL, false))
  })

  it('leaves a station empty when its pose is missing', () => {
    const noShelf = ALL.filter((id) => id !== 'shelf')
    expect(poseWeights(2, ROUTE, noShelf, false).shelf).toBe(0)
  })

  it('leaves the desk half-way even when the next pose is missing', () => {
    const noMonitor = ALL.filter((id) => id !== 'monitor')
    expect(poseWeights(0.4, ROUTE, noMonitor, false).desk).toBe(1)
    expect(poseWeights(0.7, ROUTE, noMonitor, false).desk).toBe(0)
  })

  it('resting (or with no other pose) he only stands at the desk', () => {
    for (const [q, desk] of [[0, 1], [0.4, 1], [0.6, 0], [3.4, 0], [5, 0]] as const) {
      expect(poseWeights(q, ROUTE, ALL, true)).toEqual({ desk })
      expect(poseWeights(q, ROUTE, ['desk'], false)).toEqual({ desk })
    }
  })

  it('survives a scroll value that is not a number', () => {
    expect(poseWeights(Number.NaN, ROUTE, ALL, false).desk).toBe(1)
  })

  it('works on short routes (no featured work or skills)', () => {
    const short = ['desk', 'board', 'frames', 'door'] as const
    expect(poseWeights(1, short, ALL, false).board).toBe(1)
    expect(poseWeights(3, short, ALL, false).door).toBe(1)
    expect(poseWeights(9, short, ALL, false).door).toBe(1)
  })
})
