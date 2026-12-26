import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  CINEMATIC_QUERY,
  DAY_SEQUENCE,
  HERO_FIGURE,
  LAMP_FOCAL,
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
  dominantPlate,
  poseWeights,
  farewellPose,
  responsiveCameraPose,
  availablePoses,
  STATION_POSES,
  lampLevel,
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

/** The still pictures' cover-and-focus crop, as globals.css does it (`.station-vignette`). */
function coverBox(iw: number, ih: number, fw: number, fh: number, zoom: number, fx: number, fy: number, freeX = false) {
  const s = Math.max(fw / iw, fh / ih) * Math.max(1, zoom)
  const w = iw * s
  const h = ih * s
  const x = fw / 2 - fx * w
  return {
    x: freeX ? x : Math.min(0, Math.max(fw - w, x)),
    y: Math.min(0, Math.max(fh - h, fh / 2 - fy * h)),
    w,
    h,
  }
}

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

describe('painted companion poses (006)', () => {
  const ALL = availablePoses()
  const ROUTE = ['desk', 'monitor', 'shelf', 'board', 'frames', 'door'] as const

  it('every pose stands on the floor line at the hero body scale', () => {
    const hero = STATION_POSES.desk
    const heroScale = hero.box.h / hero.height
    for (const id of STATION_ORDER) {
      const pose = STATION_POSES[id]
      expect(pose.box.y + pose.box.h).toBeCloseTo((HERO_FIGURE.box.y + HERO_FIGURE.box.h), 2)
      expect(Math.abs(pose.box.h / pose.height / heroScale - 1)).toBeLessThan(0.05)
      // width follows the image aspect on the 16:9 painting
      expect(pose.box.w).toBeCloseTo((pose.width / pose.height) * pose.box.h * (1800 / 3200), 3)
    }
  })

  it('shows exactly one pose at each settled station', () => {
    for (let q = 0; q < ROUTE.length; q++) {
      const w = poseWeights(q, ROUTE, ALL)
      const full = Object.entries(w).filter(([, v]) => (v ?? 0) >= 0.999)
      expect(full.map(([id]) => id)).toEqual([ROUTE[q]])
      expect(Object.values(w).reduce((a, v) => a + (v ?? 0), 0)).toBeCloseTo(1, 3)
    }
  })

  it('shows one whole figure at every point of a move: never a see-through double', () => {
    for (let q = 0; q <= ROUTE.length - 1; q += 0.01) {
      const values = Object.values(poseWeights(q, ROUTE, ALL))
      expect(values.filter((v) => v === 1), `q=${q.toFixed(2)}`).toHaveLength(1)
      expect(values.every((v) => v === 0 || v === 1), `q=${q.toFixed(2)}`).toBe(true)
    }
    // He changes place half-way, while the camera travels.
    expect(poseWeights(1.49, ROUTE, ALL).monitor).toBe(1)
    expect(poseWeights(1.5, ROUTE, ALL).shelf).toBe(1)
  })

  it('is a pure function of q (reverses with the scroll)', () => {
    expect(poseWeights(2.37, ROUTE, ALL)).toEqual(poseWeights(2.37, ROUTE, ALL))
  })

  it('leaves a station empty when its pose is missing', () => {
    const noShelf = ALL.filter((id) => id !== 'shelf')
    expect(poseWeights(2, ROUTE, noShelf).shelf).toBe(0)
  })

  it('leaves the desk half-way even when the next pose is missing', () => {
    const noMonitor = ALL.filter((id) => id !== 'monitor')
    expect(poseWeights(0.4, ROUTE, noMonitor).desk).toBe(1)
    expect(poseWeights(0.7, ROUTE, noMonitor).desk).toBe(0)
  })

  it('with no other pose he only stands at the desk', () => {
    for (const [q, desk] of [[0, 1], [0.4, 1], [0.6, 0], [3.4, 0], [5, 0]] as const) {
      expect(poseWeights(q, ROUTE, ['desk'])).toEqual({ desk })
    }
  })

  it('survives a scroll value that is not a number', () => {
    expect(poseWeights(Number.NaN, ROUTE, ALL).desk).toBe(1)
  })

  it('works on short routes (no featured work or skills)', () => {
    const short = ['desk', 'board', 'frames', 'door'] as const
    expect(poseWeights(1, short, ALL).board).toBe(1)
    expect(poseWeights(3, short, ALL).door).toBe(1)
    expect(poseWeights(9, short, ALL).door).toBe(1)
  })
})
