/**
 * "Into the Painting" — the pure half of the Home scene
 * (specs/010-into-the-painting, docs/rnd/06-into-the-painting.md).
 *
 * The studio painting is cut into plates that stand at real depths. World
 * units are the painting's pixels (3200 × 1800): x runs right, y down, and z
 * from the back wall (0) towards the visitor. The street is beyond the window
 * wall at STREET_Z. Coordinates are PHYSICAL: nothing is mirrored for Arabic,
 * only the camera stands on the other side.
 *
 * Deterministic math over plain numbers: no DOM in this file.
 */
import {
  PAINTING,
  SPLIT_MIN_WIDTH,
  STATION_POSES,
  calmEase,
  clamp,
  clamp01,
  lerp,
  type CameraPose,
  type StationId,
} from './studio-day'

/** Camera distance (world units) at which one world unit is `--u` px on screen. */
export const LENS = 1500
/** Where wall and floor meet. */
export const FLOOR_Y = 1546
/** The house wall that holds the window the visitor comes in through. */
export const STREET_Z = 2900
export const ROOM_DEPTH = 2850
/** The snowy branch in front of the house: the visitor passes it on the way to the window. */
export const BRANCH = { z: STREET_Z + 1400, w: 385, h: 385 * (438 / 791) } as const

/** It melts away just before the camera reaches it. */
export function branchLevel(cameraZ: number): number {
  return clamp01((cameraZ - BRANCH.z - 140) / 420)
}

export type Point3 = { x: number; y: number; z: number }

/** A plate standing upright: bottom-centre at (x, FLOOR_Y), depth z. */
export type StandingPlate = { x: number; w: number; h: number; z: number }

export const FURNITURE = {
  bookcase: { x: 1385, w: 520, h: 1130, z: 120 },
  desk: { x: 640, w: 1040, h: 780, z: 420 },
  chair: { x: 640, w: 300, h: 560, z: 760 },
} as const satisfies Record<string, StandingPlate>

/** The wall picture, carried past the painting on three sides (scripts/prepare-scene.py). */
export const WALL_PLATE = { x: PAINTING.width / 2, w: 5600, h: FLOOR_Y + 500 } as const
/** Late sun from the window, across the wall where the board and the frames hang (scripts/prepare-window-light.py). */
export const SUN_PATCH = { x: 1500, y: 560, w: 1000, h: 570, z: 1 } as const
/**
 * The wall beside him at the welcome without its door, mailbox and coat
 * (scripts/prepare-bare-wall.py): the page's first words stand on it. The door
 * is there again by the time the camera has turned to the desk.
 */
export const BARE_WALL = { x: 2130, y: 440, w: 1250, h: 1106, z: 1 } as const
export function bareWallLevel(q: number): number {
  return 1 - clamp01((q - 0.5) / 0.3)
}
export const RUG = { x: 700, w: 1500, z: 230, depth: 900 } as const

/** The monitor's glass, in fractions of the desk plate (printed by prepare-scene.py). */
export const DESK_SCREEN = { x: 0.3353, y: 0.0339, w: 0.336, h: 0.2301 } as const
/** The whole monitor head, bezel and chin, in the same fractions (outer ink line). */
export const DESK_MONITOR = { x: 0.3187, y: 0.0116, w: 0.3693, h: 0.3171 } as const
/** The desk lamp's bulb. */
export const LAMP: Point3 = { x: 936, y: 826, z: 420 }

/** The window: its centre, and the house picture around it (WINDOW_BOX of prepare-scene.py). */
export const WINDOW = { x: 1620, y: 1010 } as const
const HOUSE_WIDTH = 3400
const HOUSE_PAINTING_HEIGHT = (HOUSE_WIDTH * 756) / 1344
/** The same wall carried on past both sides of the painting (72 px of 1344), for the pointer's swing. */
const HOUSE_SIDE = (HOUSE_WIDTH * 72) / 1344
const OPENING = { x: 0.3661, y: 0.205, w: 0.2641, h: 0.5635 } as const
export const WINDOW_SIZE = {
  w: OPENING.w * HOUSE_WIDTH,
  h: OPENING.h * HOUSE_PAINTING_HEIGHT,
} as const
/** The house picture with the extra wall added above it for tall screens (460 px of 1344). */
export const HOUSE = {
  left: WINDOW.x - (OPENING.x + OPENING.w / 2) * HOUSE_WIDTH - HOUSE_SIDE,
  top:
    WINDOW.y -
    (OPENING.y + OPENING.h / 2) * HOUSE_PAINTING_HEIGHT -
    (HOUSE_WIDTH * 460) / 1344,
  w: HOUSE_WIDTH + 2 * HOUSE_SIDE,
  h: HOUSE_PAINTING_HEIGHT + (HOUSE_WIDTH * 460) / 1344,
} as const

// ---------------------------------------------------------------------------
// Adham
// ---------------------------------------------------------------------------

/** The pointer swings the camera this far (world units), so near things pass in front of far ones. */
export const SWING = { x: 95, y: 42 } as const

/** How far in front of the wall he stands. */
export const FIGURE_Z = 560
/** World units per pixel of a pose picture (every pose is painted at one body scale). */
export const FIGURE_SCALE = 0.76
/** Empty picture under his soles, as a fraction of the picture's height. */
const SOLE_MARGIN: Readonly<Record<StationId, number>> = {
  desk: 0.037,
  monitor: 0.0375,
  shelf: 0.0356,
  board: 0.0434,
  frames: 0.0468,
  door: 0.0408,
}
/** Where he waits for the visitor: seen through the window, clear of the bookcase. */
export const WELCOME_X = 1900

export type FigurePlate = { w: number; h: number; top: number }

/** Size and top edge of a pose, standing on the floor. */
export function figurePlate(id: StationId): FigurePlate {
  const { width, height } = STATION_POSES[id]
  const h = height * FIGURE_SCALE
  return { w: width * FIGURE_SCALE, h, top: FLOOR_Y - h * (1 - SOLE_MARGIN[id]) }
}

/** Where he stands on the wall's own scale (the painting's column), per station. */
function wallColumn(id: StationId): number {
  const { box } = STATION_POSES[id]
  return (box.x + box.w / 2) * PAINTING.width
}

/**
 * His world x at a station: standing in front of the same piece of wall in
 * both languages, although the camera looks from the other side in Arabic.
 * With room beside the copy (`split`) he stands next to the bookcase, not in
 * front of the books.
 */
export function figureX(id: StationId, camera: Point3, split = false): number {
  if (id === 'desk') return WELCOME_X
  if (id === 'shelf' && split) {
    const { bookcase } = FURNITURE
    const edge = bookcase.x + bookcase.w / 2 - 30
    const onHisPlane = ((edge - camera.x) * (camera.z - FIGURE_Z)) / (camera.z - bookcase.z)
    return camera.x + onHisPlane + figurePlate(id).w / 2
  }
  return camera.x + ((wallColumn(id) - camera.x) * (camera.z - FIGURE_Z)) / camera.z
}

// ---------------------------------------------------------------------------
// His shadow
// ---------------------------------------------------------------------------

/** Soft margin around his outline in a shadow picture (scripts/prepare-figures.py). */
const SHADOW_PAD = { x: 0.14, top: 0.1 } as const

/** A pose's shadow picture in world units. Its bottom edge is the line of his soles. */
export function figureShadow(id: StationId): { w: number; h: number } {
  const { w, h } = figurePlate(id)
  return { w: w * (1 + 2 * SHADOW_PAD.x), h: h * (1 - SOLE_MARGIN[id] + SHADOW_PAD.top) }
}

/**
 * Where the light sends a shadow, per unit of depth behind the thing that
 * throws it: `lean` sideways and `drop` down.
 */
export type ShadowLight = { lean: number; drop: number }

/** The sun over the day (0 morning … 1 the end): low, high at noon, then from the other side. */
export function sunShadow(day: number, pointer = 0): ShadowLight {
  const other = calmEase(clamp01((day - 0.8) / 0.18))
  return {
    lean: lerp(0.46, -0.44, other) - 0.14 * pointer,
    drop: 0.24 + 0.12 * Math.sin(Math.PI * clamp01(day)),
  }
}

/**
 * The lamp on his desk throws his shadow along the floor, away from it.
 * `angle` turns the picture (degrees, seen from above), `length` stretches it.
 */
export function lampShadow(x: number): { angle: number; length: number } {
  const dx = x - LAMP.x
  const dz = FIGURE_Z - LAMP.z
  return {
    angle: 90 + (Math.atan2(dz, dx) * 180) / Math.PI,
    length: clamp(Math.hypot(dx, dz) / 620, 0.9, 1.7),
  }
}

/**
 * The chair stands between the visitor and the desk: it goes as the camera
 * passes over it, so its back never rises in front of the screen being read.
 */
export function chairLevel(cameraZ: number): number {
  return clamp01((cameraZ - FURNITURE.chair.z - 420) / 420)
}

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------

/** Inside the room, with the window wall well behind the camera. */
const FARTHEST_Z = 2500
/** Beside the copy, the bookcase and Adham next to it share the frame. */
const BOOKCASE_PAN = 150

/**
 * A station's 3D camera from its flat framing (responsiveCameraPose and
 * farewellPose of studio-day.ts): Adham keeps that framing's size, column and
 * head height on screen, so the page's copy and header stay clear of him, and
 * the room falls into place behind him.
 *
 * `lens` is LENS in px (LENS × `--u`).
 */
export function stationCamera(
  id: StationId,
  pose: CameraPose,
  fw: number,
  fh: number,
  lens: number,
): Point3 {
  const flat = Math.max(fw / PAINTING.width, fh / PAINTING.height) * Math.max(1, pose.zoom)
  const { box } = STATION_POSES[id]
  const plate = figurePlate(id)
  const wanted = (box.h * PAINTING.height * flat) / plate.h
  const z = clamp(FIGURE_Z + lens / wanted, FIGURE_Z + 200, FARTHEST_Z)
  const headOnScreen = (box.y - pose.fy) * PAINTING.height * flat
  const y = plate.top - (headOnScreen * (z - FIGURE_Z)) / lens
  const column = wallColumn(id)
  const x = column - ((column - pose.fx * PAINTING.width) * flat * z) / lens
  const pan = id === 'shelf' && fw >= SPLIT_MIN_WIDTH ? BOOKCASE_PAN : 0
  return { x: x + pan, y, z }
}

/** The welcome: he stands at `anchor` (fraction of the frame width) after the entry. */
export function welcomeCamera(
  pose: CameraPose,
  anchor: number,
  fw: number,
  fh: number,
  lens: number,
): Point3 {
  const camera = stationCamera('desk', pose, fw, fh, lens)
  const scale = lens / (camera.z - FIGURE_Z)
  return { ...camera, x: WELCOME_X - ((anchor - 0.5) * fw) / scale }
}

const PULL_BACK = 0.24

/** Between two stations: calm, constant perceived speed, stepping back a little on long moves. */
export function betweenCameras(a: Point3, b: Point3, t: number): Point3 {
  if (t <= 0) return { ...a }
  if (t >= 1) return { ...b }
  const e = calmEase(t)
  const far = Math.min(PULL_BACK, (Math.abs(b.x - a.x) / PAINTING.width) * 0.7)
  const z = Math.exp(lerp(Math.log(a.z), Math.log(b.z), e)) * (1 + far * Math.sin(Math.PI * e))
  return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), z }
}

/** Camera at station progress `q` along `route` (route[0] is the welcome). */
export function sceneCameraAt(q: number, route: readonly Point3[]): Point3 {
  const last = route.length - 1
  const at = clamp(q, 0, last)
  const i = Math.min(Math.floor(at), Math.max(0, last - 1))
  return last <= 0 ? { ...route[0] } : betweenCameras(route[i], route[i + 1], at - i)
}

/** Entry progress at which the camera is in the window's opening. */
export const AT_WINDOW = 0.56

type Key = { t: number } & Point3

/** The stops of the entry: outside, a held breath, the window, the welcome. */
function entryKeys(start: Point3, welcome: Point3): Key[] {
  return [
    { t: 0, ...start },
    { t: 0.12, x: lerp(start.x, WINDOW.x, 0.04), y: start.y, z: start.z - (start.z - STREET_Z) * 0.05 },
    { t: AT_WINDOW, x: lerp(WINDOW.x, welcome.x, 0.12), y: WINDOW.y, z: STREET_Z + 330 },
    { t: 1, ...welcome },
  ]
}

/** Monotone cubic through the stops: never overshoots, never stops mid-way. */
function monotone(xs: readonly number[], ys: readonly number[], t: number): number {
  const n = xs.length
  const slope = (i: number) => (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i])
  const tangent = (i: number) => {
    if (i === 0 || i === n - 1) return 0
    const before = slope(i - 1)
    const after = slope(i)
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after)
  }
  let i = 0
  while (i < n - 2 && t > xs[i + 1]) i++
  const h = xs[i + 1] - xs[i]
  const u = clamp01((t - xs[i]) / h)
  const u2 = u * u
  const u3 = u2 * u
  return (
    (2 * u3 - 3 * u2 + 1) * ys[i] +
    (u3 - 2 * u2 + u) * h * tangent(i) +
    (-2 * u3 + 3 * u2) * ys[i + 1] +
    (u3 - u2) * h * tangent(i + 1)
  )
}

/** Camera at entry progress `e`: 0 = the street, 1 = the welcome. */
export function entryCamera(e: number, start: Point3, welcome: Point3): Point3 {
  const keys = entryKeys(start, welcome)
  const xs = keys.map((key) => key.t)
  const at = (axis: 'x' | 'y' | 'z') =>
    monotone(
      xs,
      keys.map((key) => key[axis]),
      clamp01(e),
    )
  return { x: at('x'), y: at('y'), z: at('z') }
}

/** How far the sashes stand open (0…1): fully open before the camera reaches them. */
export function sashOpening(e: number): number {
  return calmEase(clamp01((e - 0.1) / 0.32))
}

/** How warm the room still is with the lamp-lit dawn (1 outside … 0 at the welcome). */
export function dawnLevel(e: number): number {
  return 1 - calmEase(clamp01((e - 0.46) / 0.5))
}

/**
 * The hero copy lies on the house wall, a plane parallel to the screen, so
 * its projection is a scale about the frame's centre and a shift. Null once
 * the camera is at the wall (the copy has left the frame).
 */
export function wallTransform(
  camera: Point3,
  start: Point3,
  lens: number,
): { scale: number; x: number; y: number } | null {
  const distance = camera.z - STREET_Z
  if (distance < 80) return null
  const perUnit = lens / distance
  return {
    scale: (start.z - STREET_Z) / distance,
    x: (start.x - camera.x) * perUnit,
    y: (start.y - camera.y) * perUnit,
  }
}

/** A world point on screen, in px from the frame's centre. */
export function project(point: Point3, camera: Point3, lens: number) {
  const scale = lens / Math.max(1, camera.z - point.z)
  return { x: (point.x - camera.x) * scale, y: (point.y - camera.y) * scale, scale }
}

// ---------------------------------------------------------------------------
// Objects that carry the page's content (specs/012-room-objects)
// ---------------------------------------------------------------------------

export type RoomObjectId = 'screen' | 'shelves' | 'board' | 'frames'

/** Where an object hangs or stands: centre, width and depth, in world units. */
export type RoomObject = Point3 & {
  w: number
  h: number
  /** The page's element is laid on the object by its top edge: below it the painting goes on. */
  byTop?: true
}

/** The height within an element, `width` × `height` px, that lies on the object's middle. */
export function objectMiddle(object: RoomObject, width: number, height: number): number {
  return (object.byTop ? (width * object.h) / object.w : height) / 2
}

export const ROOM_OBJECTS: Readonly<Record<RoomObjectId, RoomObject>> = {
  /** The monitor on his desk, a hair wider than painted so the page's own one covers it. */
  screen: {
    x: FURNITURE.desk.x + (DESK_MONITOR.x + DESK_MONITOR.w / 2 - 0.5) * FURNITURE.desk.w,
    y: FLOOR_Y - FURNITURE.desk.h * (1 - DESK_MONITOR.y - DESK_MONITOR.h / 2),
    z: FURNITURE.desk.z,
    w: DESK_MONITOR.w * FURNITURE.desk.w * 1.006,
    h: DESK_MONITOR.h * FURNITURE.desk.h * 1.006,
  },
  /** The top two shelves of the bookcase, its whole width: his books stand in it, not beside it. */
  shelves: {
    x: FURNITURE.bookcase.x,
    y: FLOOR_Y - FURNITURE.bookcase.h + 145,
    z: FURNITURE.bookcase.z,
    w: FURNITURE.bookcase.w * 1.004,
    h: 290,
    byTop: true,
  },
  /** The cork board and the frames on the wall, between the bookcase and the door. */
  board: { x: 1846, y: 836, z: 3, w: 340, h: 250 },
  frames: { x: 2222, y: 836, z: 3, w: 306, h: 250 },
}

/** An element's box on screen: centre in px from the frame's top left, and width. */
export type ScreenBox = { cx: number; cy: number; w: number }

/** The one camera from which `object` covers `box` exactly. */
export function objectCamera(object: RoomObject, box: ScreenBox, fw: number, fh: number, lens: number): Point3 {
  const scale = Math.max(1e-3, box.w / object.w)
  return {
    x: object.x - (box.cx - fw / 2) / scale,
    y: object.y - (box.cy - fh / 2) / scale,
    z: object.z + lens / scale,
  }
}

/**
 * What keeps an element on its object while the camera is elsewhere: move its
 * centre by (x, y) px and scale it about that centre. Null when the object is
 * behind the camera.
 */
export function objectShift(
  object: RoomObject,
  box: ScreenBox,
  camera: Point3,
  fw: number,
  fh: number,
  lens: number,
): { x: number; y: number; scale: number } | null {
  if (camera.z - object.z < 40) return null
  const at = project(object, camera, lens)
  return {
    x: fw / 2 + at.x - box.cx,
    y: fh / 2 + at.y - box.cy,
    scale: (object.w * at.scale) / Math.max(1, box.w),
  }
}
