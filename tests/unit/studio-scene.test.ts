import { describe, expect, it } from 'vitest'

import {
  SPLIT_FRAMING,
  STATIONS,
  STATION_POSES,
  farewellPose,
  responsiveCameraPose,
  type StationId,
} from '@/lib/studio-day'
import {
  AT_WINDOW,
  BRANCH,
  FIGURE_Z,
  FLOOR_Y,
  FURNITURE,
  HOUSE,
  LENS,
  ROOM_OBJECTS,
  STREET_Z,
  SWING,
  WELCOME_X,
  WINDOW,
  WINDOW_SIZE,
  betweenCameras,
  branchLevel,
  chairLevel,
  dawnLevel,
  entryCamera,
  figurePlate,
  figureShadow,
  figureX,
  lampShadow,
  objectCamera,
  objectMiddle,
  objectShift,
  project,
  sashOpening,
  sceneCameraAt,
  stationCamera,
  sunShadow,
  wallTransform,
  welcomeCamera,
  type Point3,
} from '@/lib/studio-scene'

const VIEWS = [
  [390, 844],
  [768, 1024],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
  [2560, 1080],
] as const
const DIRS = ['ltr', 'rtl'] as const
const lensOf = (fw: number, fh: number) => LENS * Math.max(fh / 900, fw / 1600)
const START: Point3 = { x: 2050, y: 1010, z: 5200 }
const STATION_IDS: StationId[] = ['monitor', 'shelf', 'board', 'frames', 'door']

describe('the room', () => {
  it('puts the window inside the house wall, and the furniture inside the room', () => {
    expect(HOUSE.left).toBeLessThan(WINDOW.x - WINDOW_SIZE.w / 2)
    expect(HOUSE.left + HOUSE.w).toBeGreaterThan(WINDOW.x + WINDOW_SIZE.w / 2)
    expect(HOUSE.top).toBeLessThan(WINDOW.y - WINDOW_SIZE.h / 2)
    for (const thing of Object.values(FURNITURE)) {
      expect(thing.z).toBeGreaterThan(0)
      expect(thing.z).toBeLessThan(STREET_Z)
    }
  })

  it.each(['desk', ...STATION_IDS] as StationId[])('%s: his soles are on the floor', (id) => {
    const { h, top } = figurePlate(id)
    expect(top + h).toBeGreaterThanOrEqual(FLOOR_Y)
    expect(top + h - FLOOR_Y).toBeLessThan(h * 0.05)
  })
})

describe('station cameras', () => {
  for (const [fw, fh] of VIEWS) {
    for (const dir of DIRS) {
      it(`${fw}x${fh} ${dir}: every station shows him whole, on the free side`, () => {
        const lens = lensOf(fw, fh)
        for (const id of STATION_IDS) {
          const camera = stationCamera(id, responsiveCameraPose(STATIONS[id], fw, fh, dir), fw, fh, lens)
          expect(camera.z).toBeGreaterThan(FIGURE_Z)
          expect(camera.z).toBeLessThan(STREET_Z)
          const plate = figurePlate(id)
          const head = project({ x: figureX(id, camera, fw >= 1024), y: plate.top, z: FIGURE_Z }, camera, lens)
          const centre = fw / 2 + head.x
          expect(fh / 2 + head.y, `${id} head`).toBeGreaterThan(48)
          expect(centre, id).toBeGreaterThan(0)
          expect(centre, id).toBeLessThan(fw)
          if (fw >= 1024 && fw / fh > 1.4) {
            if (dir === 'ltr') expect(centre / fw, id).toBeGreaterThan(0.55)
            else expect(centre / fw, id).toBeLessThan(0.45)
          }
        }
      })
    }
  }

  it('the flat framing carries over: his size, column and head height', () => {
    const [fw, fh] = [1440, 900]
    const lens = lensOf(fw, fh)
    const pose = responsiveCameraPose(STATIONS.board, fw, fh, 'ltr')
    const camera = stationCamera('board', pose, fw, fh, lens)
    const scale = Math.max(fw / 3200, fh / 1800) * pose.zoom
    const { box } = STATION_POSES.board
    const plate = figurePlate('board')
    const head = project({ x: figureX('board', camera, true), y: plate.top, z: FIGURE_Z }, camera, lens)
    expect(plate.h * head.scale).toBeCloseTo(box.h * 1800 * scale, 4)
    expect(head.x).toBeCloseTo((box.x + box.w / 2 - pose.fx) * 3200 * scale, 4)
    expect(head.y).toBeCloseTo((box.y - pose.fy) * 1800 * scale, 4)
    // His feet are in the frame too.
    expect(fh / 2 + head.y + plate.h * head.scale).toBeLessThan(fh)
  })

  it('he stands beside the bookcase, never in front of the books', () => {
    for (const dir of DIRS) {
      const camera = stationCamera('shelf', responsiveCameraPose(STATIONS.shelf, 1440, 900, dir), 1440, 900, lensOf(1440, 900))
      const lens = lensOf(1440, 900)
      const left = project({ x: figureX('shelf', camera, true) - figurePlate('shelf').w / 2, y: 0, z: FIGURE_Z }, camera, lens)
      const { bookcase } = FURNITURE
      const edge = project({ x: bookcase.x + bookcase.w * 0.4, y: 0, z: bookcase.z }, camera, lens)
      expect(left.x, dir).toBeGreaterThan(edge.x)
    }
  })

  it('the welcome puts him at the split anchor', () => {
    const [fw, fh] = [1440, 900]
    const lens = lensOf(fw, fh)
    const pose = responsiveCameraPose(STATIONS.desk, fw, fh, 'ltr')
    const camera = welcomeCamera(pose, SPLIT_FRAMING.anchorLtr, fw, fh, lens)
    const him = project({ x: WELCOME_X, y: 0, z: FIGURE_Z }, camera, lens)
    expect((fw / 2 + him.x) / fw).toBeCloseTo(SPLIT_FRAMING.anchorLtr, 5)
    expect(figureX('desk', camera)).toBe(WELCOME_X)
  })

  it('the farewell on phones brings him closer', () => {
    const lens = lensOf(390, 844)
    const farewell = farewellPose(390, 844, 0, 330)!
    const door = stationCamera('door', responsiveCameraPose(STATIONS.door, 390, 844), 390, 844, lens)
    expect(stationCamera('door', farewell, 390, 844, lens).z).toBeLessThanOrEqual(door.z)
  })
})

describe('camera moves', () => {
  const a: Point3 = { x: 900, y: 1000, z: 2200 }
  const b: Point3 = { x: 2500, y: 1050, z: 2000 }

  it('starts and ends exactly on the stations, and steps back on the way', () => {
    expect(betweenCameras(a, b, 0)).toEqual(a)
    expect(betweenCameras(a, b, 1)).toEqual(b)
    expect(betweenCameras(a, b, 0.5).z).toBeGreaterThan(Math.max(a.z, b.z))
    expect(betweenCameras(a, a, 0.5).z).toBeCloseTo(a.z, 6)
  })

  it('clamps progress to the route', () => {
    expect(sceneCameraAt(-1, [a, b])).toEqual(a)
    expect(sceneCameraAt(9, [a, b])).toEqual(b)
    expect(sceneCameraAt(3, [a])).toEqual(a)
  })
})

describe('the entry', () => {
  const welcome: Point3 = { x: 1500, y: 1080, z: 2250 }
  const path = Array.from({ length: 101 }, (_, i) => entryCamera(i / 100, START, welcome))

  it('goes from the street to the welcome, always forward', () => {
    expect(path[0]).toEqual(START)
    expect(path[100].x).toBeCloseTo(welcome.x, 6)
    expect(path[100].z).toBeCloseTo(welcome.z, 6)
    for (let i = 1; i < path.length; i++) expect(path[i].z).toBeLessThanOrEqual(path[i - 1].z + 1e-6)
  })

  it('passes through the opening, not through the frame or the sashes', () => {
    const crossing = path.find((camera) => camera.z <= STREET_Z)!
    expect(Math.abs(crossing.x - WINDOW.x)).toBeLessThan(WINDOW_SIZE.w * 0.3)
    expect(Math.abs(crossing.y - WINDOW.y)).toBeLessThan(WINDOW_SIZE.h * 0.3)
    expect(sashOpening(0)).toBe(0)
    const atSashes = path.findIndex((camera) => camera.z <= STREET_Z + WINDOW_SIZE.w / 2)
    expect(sashOpening(atSashes / 100)).toBeGreaterThan(0.95)
    expect(sashOpening(AT_WINDOW)).toBe(1)
  })

  it('dawn is full outside and gone at the welcome', () => {
    expect(dawnLevel(0)).toBe(1)
    expect(dawnLevel(1)).toBeCloseTo(0, 6)
  })

  it('the copy lies on the wall: still at the start, projected like the wall, gone at the window', () => {
    const lens = 1500
    expect(wallTransform(START, START, lens)).toEqual({ scale: 1, x: 0, y: 0 })
    const camera = path[30]
    const copy = wallTransform(camera, START, lens)!
    // A point of the wall 200 units right of the opening view's centre.
    const before = project({ x: START.x + 200, y: START.y, z: STREET_Z }, START, lens)
    const after = project({ x: START.x + 200, y: START.y, z: STREET_Z }, camera, lens)
    expect(before.x * copy.scale + copy.x).toBeCloseTo(after.x, 4)
    expect(copy.y).toBeCloseTo(after.y, 4)
    expect(wallTransform({ ...START, z: STREET_Z }, START, lens)).toBeNull()
  })
})

describe('objects that carry content', () => {
  const [fw, fh, lens] = [1440, 900, 1500]
  const box = { cx: 700, cy: 520, w: 1100 }

  it.each(Object.entries(ROOM_OBJECTS))('%s: at its own camera the element needs no shift at all', (_id, object) => {
    const camera = objectCamera(object, box, fw, fh, lens)
    const shift = objectShift(object, box, camera, fw, fh, lens)!
    expect(shift.x).toBeCloseTo(0, 6)
    expect(shift.y).toBeCloseTo(0, 6)
    expect(shift.scale).toBeCloseTo(1, 6)
    expect(camera.z).toBeGreaterThan(object.z)
  })

  it('the shelves lie on the bookcase by their top edge, however short the window makes them', () => {
    const { shelves, board } = ROOM_OBJECTS
    expect(objectMiddle(board, 1100, 600)).toBe(300)
    for (const height of [380, 554, 700]) {
      const middle = objectMiddle(shelves, 1000, height)
      const camera = objectCamera(shelves, { cx: 700, cy: 180 + middle, w: 1000 }, fw, fh, lens)
      const top = project({ x: shelves.x, y: shelves.y - shelves.h / 2, z: shelves.z }, camera, lens)
      expect(fh / 2 + top.y).toBeCloseTo(180, 6)
    }
  })

  it('scrolling the page pans the camera along the wall, without zooming', () => {
    const a = objectCamera(ROOM_OBJECTS.board, box, fw, fh, lens)
    const b = objectCamera(ROOM_OBJECTS.board, { ...box, cy: box.cy - 200 }, fw, fh, lens)
    expect(b.z).toBe(a.z)
    expect(b.x).toBe(a.x)
    expect(b.y).toBeGreaterThan(a.y)
  })

  it('from afar the element sits small on the wall, exactly where the object is', () => {
    const far = { x: 1700, y: 900, z: 2200 }
    const shift = objectShift(ROOM_OBJECTS.frames, box, far, fw, fh, lens)!
    const at = project(ROOM_OBJECTS.frames, far, lens)
    expect(box.cx + shift.x).toBeCloseTo(fw / 2 + at.x, 6)
    expect(box.w * shift.scale).toBeCloseTo(ROOM_OBJECTS.frames.w * at.scale, 6)
    expect(shift.scale).toBeLessThan(0.4)
    expect(objectShift(ROOM_OBJECTS.frames, box, { ...far, z: 20 }, fw, fh, lens)).toBeNull()
  })

  it('hang on free wall: beside the bookcase, before the door, never over each other', () => {
    const { bookcase } = FURNITURE
    const { board, frames } = ROOM_OBJECTS
    expect(board.x - board.w / 2).toBeGreaterThan(bookcase.x + bookcase.w / 2)
    expect(frames.x - frames.w / 2).toBeGreaterThan(board.x + board.w / 2)
    expect(frames.x + frames.w / 2).toBeLessThan(2430)
  })
})

describe('his shadow', () => {
  it('the sun crosses over: one side in the morning, the other at the end, shortest at noon', () => {
    expect(sunShadow(0).lean).toBeGreaterThan(0.3)
    expect(sunShadow(1).lean).toBeLessThan(-0.3)
    expect(sunShadow(0.5).drop).toBeGreaterThan(sunShadow(0).drop)
    expect(sunShadow(0.5).drop).toBeGreaterThan(sunShadow(1).drop)
  })

  it('always falls downwards, wherever the pointer pushes the light', () => {
    for (const day of [0, 0.25, 0.5, 0.8, 0.9, 1])
      for (const pointer of [-1, 0, 1]) {
        const { lean, drop } = sunShadow(day, pointer)
        expect(drop).toBeGreaterThan(0.2)
        expect(Math.abs(lean)).toBeLessThan(0.65)
      }
    expect(sunShadow(0.2, 1).lean).toBeLessThan(sunShadow(0.2, -1).lean)
  })

  it('the lamp throws it away from the desk, longer with distance and never absurd', () => {
    const near = lampShadow(1900)
    const far = lampShadow(4200)
    expect(far.length).toBeGreaterThan(near.length)
    for (const x of [0, 900, 1900, 3000, 9000]) {
      expect(lampShadow(x).length).toBeGreaterThanOrEqual(0.9)
      expect(lampShadow(x).length).toBeLessThanOrEqual(1.7)
    }
  })

  it.each(['desk', ...STATION_IDS] as StationId[])('%s: its own outline is wider and shorter than the pose, cut at the soles', (id) => {
    const pose = figurePlate(id)
    const shadow = figureShadow(id)
    expect(shadow.w).toBeGreaterThan(pose.w)
    expect(shadow.h).toBeGreaterThan(pose.h)
    expect(shadow.h).toBeLessThan(pose.h * 1.1)
  })
})

describe('what must never show', () => {
  it('the chair is gone before the camera reaches it, and whole from the room', () => {
    expect(chairLevel(FURNITURE.chair.z + 100)).toBe(0)
    expect(chairLevel(2200)).toBe(1)
    expect(chairLevel(FURNITURE.chair.z + 630)).toBeCloseTo(0.5, 6)
  })

  it('the snowy branch is whole at the start and gone before the camera touches it', () => {
    expect(branchLevel(START.z)).toBe(1)
    expect(branchLevel(BRANCH.z + 140)).toBe(0)
    expect(branchLevel(STREET_Z)).toBe(0)
  })

  it('the street wall covers the opening view at every size and pointer position', () => {
    // `--cam-x` / `--cam-z` of `.studio-stage-view` in globals.css.
    const eyes = (fw: number) => (fw < 1024 ? [{ x: 1620, z: 7200 }] : [1190, 2050].map((x) => ({ x, z: 5200 })))
    for (const [fw, fh] of [...VIEWS, [1024, 768], [1366, 768], [1737, 876]] as const) {
      const lens = lensOf(fw, fh)
      for (const { x, z } of eyes(fw))
        for (const swing of [-1, 1]) {
          const eye = { x: x + swing * SWING.x, y: 1010, z }
          const edge = (at: number) => project({ x: at, y: 1010, z: STREET_Z }, eye, lens).x
          expect(edge(HOUSE.left), `${fw} at ${x}: left`).toBeLessThanOrEqual(-fw / 2)
          expect(edge(HOUSE.left + HOUSE.w), `${fw} at ${x}: right`).toBeGreaterThanOrEqual(fw / 2)
        }
    }
  })
})
