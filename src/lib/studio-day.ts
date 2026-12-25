/**
 * "A Day in the Studio" station engine — the pure half
 * (specs/005-studio-immersion/studio-day.md §2–§4, docs/rnd/05-studio-day-direction.md).
 *
 * Everything here is deterministic math over plain numbers so it can be unit
 * tested without a browser: the station table (§3), the light-plate table
 * (§4) with which plates exist, the cover-and-focus camera, the calm
 * interpolation between two stations, scroll → station progress, and the
 * plate cross-fade weights for a global progress `p`.
 *
 * The art contract lives in the two tables below. When the final painting
 * arrives, only these constants change (re-measured focal points, the
 * painting size and the `available` flags) — no code.
 *
 * Coordinates are fractions of the wide painting (0 = left/top edge,
 * 1 = right/bottom edge). They are PHYSICAL: the painting is never mirrored
 * in Arabic (constitution II), so no value here depends on the locale.
 */

// ---------------------------------------------------------------------------
// Stations (§3)
// ---------------------------------------------------------------------------

export type StationId = 'desk' | 'monitor' | 'shelf' | 'board' | 'frames' | 'door'

export type FocalPoint = {
  /** Horizontal focal point, fraction of the painting width. */
  fx: number
  /** Vertical focal point, fraction of the painting height. */
  fy: number
}

export type Station = FocalPoint & {
  id: StationId
  /** Camera zoom on the desktop stage (1 = the whole painting covers the frame). */
  zoom: number
  /**
   * Zoom of the small static vignette band (mobile, reduced motion). Bands are
   * much wider than the painting, so they need a gentler crop than the stage.
   */
  bandZoom: number
}

/** Measured on the spike painting (art/005-spike, 1344 × 756); fractions, so valid at any plate size. */
export const STATIONS: Readonly<Record<StationId, Station>> = {
  desk: { id: 'desk', fx: 0.2, fy: 0.58, zoom: 1, bandZoom: 1 },
  monitor: { id: 'monitor', fx: 0.24, fy: 0.54, zoom: 2.6, bandZoom: 1.9 },
  shelf: { id: 'shelf', fx: 0.43, fy: 0.58, zoom: 1.9, bandZoom: 1.7 },
  board: { id: 'board', fx: 0.57, fy: 0.47, zoom: 2.1, bandZoom: 1.8 },
  frames: { id: 'frames', fx: 0.68, fy: 0.45, zoom: 2.1, bandZoom: 1.8 },
  door: { id: 'door', fx: 0.84, fy: 0.58, zoom: 1.7, bandZoom: 1.6 },
}

/** The desk lamp head: origin of the lamp flood at the door station. */
export const LAMP_FOCAL: FocalPoint = { fx: 0.29, fy: 0.53 }

/** The mailbox beside the door (reserved for the door station's detail). */
export const MAILBOX_FOCAL: FocalPoint = { fx: 0.72, fy: 0.63 }

/** Stations in the order they stand in the room, left to right. */
export const STATION_ORDER: readonly StationId[] = [
  'desk',
  'monitor',
  'shelf',
  'board',
  'frames',
  'door',
]

export function isStationId(value: unknown): value is StationId {
  return typeof value === 'string' && (STATION_ORDER as readonly string[]).includes(value)
}

// ---------------------------------------------------------------------------
// Light plates (§4)
// ---------------------------------------------------------------------------

export type PlateId = 'morning' | 'noon' | 'golden' | 'dusk' | 'night'

/** Times of day in order. */
export const PLATE_ORDER: readonly PlateId[] = ['morning', 'noon', 'golden', 'dusk', 'night']

export type Plate = {
  id: PlateId
  /** Served path under public/ — the full-size plate (PAINTING). */
  src: string
  /** The small variant (PAINTING_SM) for narrow screens and small crops. */
  srcSm: string
  /** Whether the file ships today. Flip to true when the final plate lands. */
  available: boolean
  /**
   * How dark this time of day is, as the strength of the CSS night overlay
   * that fakes it on top of a daylight plate while the real file is missing
   * (0…1). A darker stand-in only adds the difference.
   */
  approxOverlay: number
}

const plate = (id: PlateId, approxOverlay: number): Plate => ({
  id,
  src: `/studio/day/wide-${id}.webp`,
  srcSm: `/studio/day/wide-${id}-sm.webp`,
  available: true,
  approxOverlay,
})

export const PLATES: Readonly<Record<PlateId, Plate>> = {
  morning: plate('morning', 0),
  noon: plate('noon', 0),
  golden: plate('golden', 0),
  dusk: plate('dusk', 0.5),
  night: plate('night', 0.88),
}

/**
 * Pixel size shared by every full-size plate (they are the same composition).
 * Real-ESRGAN x4 upscale of the 1344 × 756 generator output (2026-12-17).
 * Every coordinate in this file is a fraction, so it is size-independent.
 */
export const PAINTING = { width: 3200, height: 1800 } as const

/** Pixel size of the small plate variants (`srcSm`, the original generator output). */
export const PAINTING_SM = { width: 1344, height: 756 } as const

/**
 * `sizes` for every plate `<img srcset>` (and the matching hero preload):
 * below the desktop breakpoint the browser takes the small plate up to DPR 3
 * (420 × 3 ≤ 1344); from 1024 px up the camera crops into the painting, so it
 * always takes the full-size plate. Deterministic by design, so the hero's
 * preload and its `<img>` always pick the same file.
 */
export const PLATE_SIZES = '(max-width: 1023px) 420px, 1600px'

/** `srcset` of a plate: small and full-size variants. */
export function plateSrcSet(id: PlateId, table: Readonly<Record<PlateId, Plate>> = PLATES): string {
  return `${table[id].srcSm} ${PAINTING_SM.width}w, ${table[id].src} ${PAINTING.width}w`
}

/** Plates whose files exist, in time order. Never empty in a valid table. */
export function availablePlates(table: Readonly<Record<PlateId, Plate>> = PLATES): PlateId[] {
  return PLATE_ORDER.filter((id) => table[id].available)
}

export type ResolvedPlate = {
  /** The existing plate that stands in for the requested one. */
  plate: PlateId
  /** Night-overlay strength approximating the missing light (0 when the real plate exists). */
  overlay: number
}

/**
 * Maps a requested time of day onto the files that exist: the plate itself if
 * it ships, else the nearest existing plate in time (ties go to the earlier,
 * so the warm golden plate keeps its own moment) plus the night overlay that
 * fakes the missing light. Missing plates are therefore skipped gracefully.
 */
export function resolvePlate(
  id: PlateId,
  available: readonly PlateId[],
  table: Readonly<Record<PlateId, Plate>> = PLATES,
): ResolvedPlate {
  if (available.length === 0) {
    throw new Error('studio-day: no light plate is available')
  }
  if (available.includes(id)) return { plate: id, overlay: 0 }
  const at = PLATE_ORDER.indexOf(id)
  let best = available[0]
  let bestDistance = Number.POSITIVE_INFINITY
  for (const candidate of available) {
    const distance = Math.abs(PLATE_ORDER.indexOf(candidate) - at)
    if (distance < bestDistance) {
      best = candidate
      bestDistance = distance
    }
  }
  // A darker stand-in (e.g. a real night plate standing in for dusk) needs less overlay.
  return { plate: best, overlay: Math.max(0, table[id].approxOverlay - table[best].approxOverlay) }
}

export type PlateStop = { plate: PlateId; at: number }

/** Daylight theme: scroll is the clock, morning → night (the lamp floods at the door). */
export const DAY_SEQUENCE: readonly PlateStop[] = [
  { plate: 'morning', at: 0 },
  { plate: 'noon', at: 0.25 },
  { plate: 'golden', at: 0.5 },
  { plate: 'dusk', at: 0.75 },
  { plate: 'night', at: 1 },
]

/**
 * Lamp-on theme: the night shift — the room stays at night from the hero to
 * the door, lamp always on (owner, 2026-12-17: night mode must look like
 * night everywhere; the earlier dusk → night ramp brightened the first stations).
 */
export const NIGHT_SHIFT_SEQUENCE: readonly PlateStop[] = [
  { plate: 'night', at: 0 },
  { plate: 'night', at: 1 },
]

export type PlateMix = {
  /** Weight of every existing plate in play; the values sum to 1. */
  weights: Partial<Record<PlateId, number>>
  /** Strength of the CSS night overlay (0…1) standing in for missing dark plates. */
  overlay: number
}

/**
 * Cross-fade weights of the light plates at global progress `p` (0…1) along
 * a sequence. Between two stops the light blends with the calm ease; stops
 * whose plate is missing resolve to their stand-in (see `resolvePlate`), so
 * the weights always cover existing files only and sum to exactly 1.
 */
export function plateMix(
  p: number,
  sequence: readonly PlateStop[],
  available: readonly PlateId[] = availablePlates(),
  table: Readonly<Record<PlateId, Plate>> = PLATES,
): PlateMix {
  if (sequence.length === 0) throw new Error('studio-day: empty plate sequence')
  const progress = clamp01(p)
  let index = sequence.length - 1
  for (let i = 0; i < sequence.length - 1; i++) {
    if (progress < sequence[i + 1].at) {
      index = i
      break
    }
  }
  const a = sequence[index]
  const b = sequence[Math.min(index + 1, sequence.length - 1)]
  const span = b.at - a.at
  const t = span > 0 ? calmEase(clamp01((progress - a.at) / span)) : 0
  const ra = resolvePlate(a.plate, available, table)
  const rb = resolvePlate(b.plate, available, table)
  const weights: Partial<Record<PlateId, number>> = {}
  weights[ra.plate] = (weights[ra.plate] ?? 0) + (1 - t)
  weights[rb.plate] = (weights[rb.plate] ?? 0) + t
  for (const key of Object.keys(weights) as PlateId[]) {
    if ((weights[key] ?? 0) <= 0) delete weights[key]
  }
  return { weights, overlay: lerp(ra.overlay, rb.overlay, t) }
}

/** The plate with the largest weight (the single image a static vignette shows). */
export function dominantPlate(mix: PlateMix): PlateId {
  let best: PlateId | null = null
  for (const id of PLATE_ORDER) {
    const weight = mix.weights[id] ?? 0
    if (best === null || weight > (mix.weights[best] ?? 0)) best = id
  }
  return best ?? 'morning'
}

/**
 * Opacities for stacked plate layers (bottom → top in `order`) so that their
 * composite equals the weighted mix: the lowest layer in play is opaque and
 * each layer above it covers its share of what lies below.
 */
export function layerOpacities(
  order: readonly PlateId[],
  weights: Partial<Record<PlateId, number>>,
): Record<string, number> {
  const out: Record<string, number> = {}
  let below = 0
  for (const id of order) {
    const weight = weights[id] ?? 0
    const total = below + weight
    out[id] = total > 0 ? weight / total : 0
    below = total
  }
  return out
}

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------

export type CameraBox = {
  /** Offset of the painting's top-left corner inside the frame, px. */
  x: number
  y: number
  /** Rendered painting size, px. */
  w: number
  h: number
}

/**
 * Cover-and-focus (same contract as `iscCover` in inkwell-scroll-comic.tsx):
 * scale an `iw × ih` image to cover an `fw × fh` frame, zoom by `z` (≥ 1),
 * and put the focal point (fx, fy) at the frame centre — clamped so the
 * painting's edges never come inside the frame.
 */
export function coverBox(
  iw: number,
  ih: number,
  fw: number,
  fh: number,
  z: number,
  fx: number,
  fy: number,
  freeX = false,
): CameraBox {
  const s = Math.max(fw / iw, fh / ih) * Math.max(1, z)
  const w = iw * s
  const h = ih * s
  const x = fw / 2 - fx * w
  return {
    // `freeX`: the painting may end inside the frame (the runtime feathers
    // that edge into paper), so a station near the room's end can still stand
    // on the side the content leaves free.
    x: freeX ? x : clamp(x, fw - w, 0),
    y: clamp(fh / 2 - fy * h, fh - h, 0),
    w,
    h,
  }
}

/** From this width up the page is split: copy on paper, the room beside it. */
export const SPLIT_MIN_WIDTH = 1024

/**
 * The split framing (≥ SPLIT_MIN_WIDTH), the hero's composition carried
 * through every station: the copy holds the inline-start side and Adham
 * stands, whole, on the other one.
 *
 * - `anchorLtr`: where the station's subject stands, as a fraction of the
 *   frame width (flipped in RTL — the camera moves, the art never mirrors);
 * - `headY`: his head's height in the frame, clear of the floating header;
 * - `stations`: painting height ÷ frame height (how close the camera is) and
 *   the painting column (`fx`) centred on the anchor. The monitor station
 *   centres him AND his screen, which shows the project being read.
 */
export const SPLIT_FRAMING = {
  anchorLtr: 0.765,
  headY: 0.165,
  /** Px he keeps from the window's side edges (narrow 4:3 windows). */
  sideGap: 16,
  /** The painting is never wider than this many frames (tall, narrow windows). */
  maxWidth: 1.8,
  stations: {
    desk: { height: 1.3, fx: 0.29 },
    monitor: { height: 1.32, fx: 0.283 },
    shelf: { height: 1.46, fx: 0.445 },
    board: { height: 1.4, fx: 0.535 },
    frames: { height: 1.46, fx: 0.645 },
    door: { height: 1.38, fx: 0.795 },
  } satisfies Record<StationId, { height: number; fx: number }>,
} as const

function splitCameraPose(id: StationId, fw: number, fh: number, dir: 'ltr' | 'rtl'): CameraPose {
  const { anchorLtr, headY, maxWidth, sideGap, stations } = SPLIT_FRAMING
  const ar = PAINTING.width / PAINTING.height
  const cover = Math.max(fw, fh * ar)
  const zoom = Math.max(1, Math.min(stations[id].height * fh * ar, maxWidth * fw) / cover)
  const w = cover * zoom
  const h = w / ar
  const anchor = dir === 'rtl' ? 1 - anchorLtr : anchorLtr
  const y = clamp(headY * fh - STATION_POSES[id].box.y * h, fh - h, 0)
  let x = anchor * fw - stations[id].fx * w
  if (id !== 'desk') {
    const { box } = STATION_POSES[id]
    x = clamp(x, sideGap - box.x * w, fw - sideGap - (box.x + box.w) * w)
  }
  return {
    fx: (fw / 2 - x) / w,
    fy: (fh / 2 - y) / h,
    zoom,
  }
}

/**
 * Station camera pose adapted to the current viewport size (`fw × fh`).
 * From SPLIT_MIN_WIDTH up: the split framing above. Below it, extreme
 * aspect-ratio crops soften `zoom` (capped at 1.9) and blend `fx` toward
 * Adham's painted pose box so his full figure stays inside `[0, fw]`, and
 * `fy` keeps his head below `minHeadY`, clear of the floating header.
 */
export function responsiveCameraPose(
  station: Station,
  fw: number,
  fh: number,
  dir: 'ltr' | 'rtl' = 'ltr',
): CameraPose {
  const height = Math.max(1, fh)
  let fx = station.fx
  let fy = station.fy
  let zoom = station.zoom

  if (fw >= SPLIT_MIN_WIDTH) {
    return splitCameraPose(station.id, fw, height, dir)
  } else {
    const paintAr = PAINTING.width / PAINTING.height
    const frameAr = fw / height
    const cropFactor = Math.max(1, paintAr / frameAr)
    zoom = Math.min(1.9, Math.max(1, station.zoom / Math.max(1, cropFactor / 1.25)))
    if (station.id !== 'desk' && STATION_POSES[station.id]?.available) {
      const { box } = STATION_POSES[station.id]
      const poseCx = box.x + box.w / 2
      const blend = clamp01((cropFactor - 1.25) / 1.5) * 0.65
      fx = lerp(station.fx, poseCx, blend)
    }
    fy = station.id === 'desk' ? station.fy : Math.min(station.fy, 0.5)
  }

  if (station.id !== 'desk' && STATION_POSES[station.id]?.available) {
    const s = Math.max(fw / PAINTING.width, height / PAINTING.height) * Math.max(1, zoom)
    const h = PAINTING.height * s
    const minHeadY = Math.max(88, height * (station.id === 'door' ? 0.14 : 0.2))
    const headFrac = STATION_POSES[station.id].box.y
    const maxFy = headFrac + (height / 2 - minHeadY) / h
    fy = Math.min(fy, maxFy)
  }

  return { fx, fy, zoom }
}

/** The painting's largest height at the farewell, in frame heights. */
export const FAREWELL_MAX_HEIGHT = 1.5
/** Clear of the floating header (px): his hair starts here at the farewell. */
const FAREWELL_HEAD_Y = 92
/** The section above fades into the band over about this many px. */
const FAREWELL_FADE = 72
/** His hair to his shoulders, as a fraction of the painting's height. */
const HEAD_AND_SHOULDERS = 0.14

/**
 * Where the camera ends on the stacked layout (below SPLIT_MIN_WIDTH). There
 * the last section's paper covers the middle of the screen and only the band
 * from `openTop` to `openBottom` (viewport px) stays open above it — bare
 * wall, at the door's framing. The
 * camera steps closer instead, until his face and shoulders stand in that
 * band. Null when the band is too short for a face, or on the split framing
 * (he already stands beside the copy).
 */
export function farewellPose(
  fw: number,
  fh: number,
  openTop: number,
  openBottom: number,
): CameraPose | null {
  const headY = Math.max(FAREWELL_HEAD_Y, openTop + FAREWELL_FADE)
  const band = openBottom - headY
  if (fw >= SPLIT_MIN_WIDTH || fh <= 0 || band < 72 || !STATION_POSES.door.available) return null
  const { box } = STATION_POSES.door
  const ar = PAINTING.width / PAINTING.height
  const cover = Math.max(fw / ar, fh)
  // Tall enough that the floor still reaches the bottom of the frame.
  const reach = (fh - headY) / (1 - box.y)
  const h = clamp(Math.max(band / HEAD_AND_SHOULDERS, reach), cover, Math.max(cover, FAREWELL_MAX_HEIGHT * fh))
  const y = clamp(headY - box.y * h, fh - h, 0)
  return { fx: box.x + box.w / 2, fy: (fh / 2 - y) / h, zoom: h / cover }
}

/** The calm ease every camera move and light change uses (sine in-out: long, soft, no overshoot). */
export function calmEase(t: number): number {
  const x = clamp01(t)
  return (1 - Math.cos(Math.PI * x)) / 2
}

export type CameraPose = FocalPoint & { zoom: number }

/** Longest pull-back of a far move, as a fraction of the zoom (keeps the room legible mid-move). */
export const MAX_PULL_BACK = 0.3

/**
 * Camera pose between stations `a` and `b` at progress `t` (0…1): eased with
 * `calmEase`, zoom interpolated geometrically (constant perceived speed), and
 * a gentle pull-back in the middle of far moves — the camera eases out to
 * show where it is going, then settles in. Never below zoom 1, no overshoot:
 * t = 0 is exactly `a`, t = 1 exactly `b`.
 */
export function interpolateStation(a: CameraPose, b: CameraPose, t: number): CameraPose {
  if (t <= 0) return { fx: a.fx, fy: a.fy, zoom: a.zoom }
  if (t >= 1) return { fx: b.fx, fy: b.fy, zoom: b.zoom }
  const e = calmEase(t)
  const distance = Math.hypot(b.fx - a.fx, b.fy - a.fy)
  const pull = Math.min(MAX_PULL_BACK, distance * 0.6) * Math.sin(Math.PI * e)
  const zoom = Math.exp(lerp(Math.log(a.zoom), Math.log(b.zoom), e)) * (1 - pull)
  return { fx: lerp(a.fx, b.fx, e), fy: lerp(a.fy, b.fy, e), zoom: Math.max(1, zoom) }
}

/**
 * Layout zoom of the camera wrapper. The wrapper is laid out once per resize
 * at this zoom and only `transform: scale()` changes while scrolling (no
 * layout per frame). It never exceeds the painting's own pixel width, so a
 * large final plate is rasterised sharply without wasting GPU memory.
 */
export function baseZoom(iw: number, ih: number, fw: number, fh: number, maxZoom: number): number {
  const coverWidth = iw * Math.max(fw / iw, fh / ih)
  return clamp(iw / coverWidth, 1, Math.max(1, maxZoom))
}

// ---------------------------------------------------------------------------
// Scroll → station progress
// ---------------------------------------------------------------------------

export type MoveWindow = {
  /** Scroll offset where the move towards the station starts. */
  start: number
  /** Scroll offset where the camera has arrived. */
  end: number
}

/**
 * The move window of a station, from its vista's geometry: the move starts
 * when the vista's top edge enters at the bottom of the viewport and ends
 * when the vista sits centred in it (the station framed in the window).
 */
export function moveWindowFor(
  vistaTop: number,
  vistaHeight: number,
  viewportHeight: number,
): MoveWindow {
  return {
    start: vistaTop - viewportHeight,
    end: vistaTop + vistaHeight / 2 - viewportHeight / 2,
  }
}

/**
 * Station-space progress Q for a scroll offset: 0 = the opening wide shot
 * (desk), i = resting on the i-th station on stage, fractional while moving.
 * Windows are sanitised to be ordered and non-overlapping, so Q is monotonic
 * in scroll even when sections are very short.
 */
export function stationProgress(scroll: number, windows: readonly MoveWindow[]): number {
  let floor = Number.NEGATIVE_INFINITY
  let q = 0
  for (let i = 0; i < windows.length; i++) {
    const start = Math.max(windows[i].start, floor)
    const end = Math.max(windows[i].end, start)
    floor = end
    if (scroll >= end) {
      q = i + 1
      continue
    }
    if (scroll > start) q = i + (scroll - start) / (end - start)
    break
  }
  return q
}

/**
 * The camera pose at station progress `q` along a route (route[0] is the
 * opening shot, route[i] the i-th station on stage).
 */
export function cameraAt(q: number, route: readonly CameraPose[]): CameraPose {
  if (route.length === 0) return { ...STATIONS.desk }
  const last = route.length - 1
  const clamped = clamp(q, 0, last)
  const i = Math.min(Math.floor(clamped), Math.max(0, last - 1))
  if (last === 0) return { fx: route[0].fx, fy: route[0].fy, zoom: route[0].zoom }
  return interpolateStation(route[i], route[i + 1], clamped - i)
}

/** Global day progress 0…1 for station progress `q` on a route of `stops` stations after the opening shot. */
export function dayProgress(q: number, stops: number): number {
  return stops > 0 ? clamp01(q / stops) : 1
}

/**
 * Lamp brightness 0…1. Night shift: always on. Daylight: off all day, then
 * the lamp switches on and floods while the camera travels to the door
 * (only when the door is the last station on the route).
 */
export function lampLevel(q: number, route: readonly StationId[], nightShift: boolean): number {
  if (nightShift) return 1
  const last = route.length - 1
  if (last < 1 || route[last] !== 'door') return 0
  return calmEase(clamp01(q - (last - 1)))
}

// ---------------------------------------------------------------------------
// Static vignettes (mobile, reduced motion, JS off)
// ---------------------------------------------------------------------------

export type StationLook = {
  plate: PlateId
  overlay: number
  lamp: number
}

/**
 * The fixed time of day of the `index`-th station on a page with `count`
 * stations — the same moment the desktop camera reaches it, so the static
 * page tells the same day.
 */
export function stationLook(
  index: number,
  count: number,
  route: readonly StationId[],
  nightShift: boolean,
  available: readonly PlateId[] = availablePlates(),
): StationLook {
  const q = index + 1
  const mix = plateMix(
    dayProgress(q, count),
    nightShift ? NIGHT_SHIFT_SEQUENCE : DAY_SEQUENCE,
    available,
  )
  return {
    plate: dominantPlate(mix),
    overlay: round3(mix.overlay),
    lamp: round3(lampLevel(q, ['desk', ...route], nightShift)),
  }
}

/**
 * "Cinematic" layout query: the live stage runs on all screen sizes when motion
 * is allowed; static vignette bands remain the fallback for reduced-motion,
 * save-data, and JS-off visitors. MUST match the media query in globals.css (unit-tested).
 */
export const CINEMATIC_QUERY = '(prefers-reduced-motion: no-preference)'

// ---------------------------------------------------------------------------
// The hero: "the studio wakes up" — the opening shot of the film
// ---------------------------------------------------------------------------

/** A rectangle in fractions of the wide painting (physical, never mirrored). */
export type PlateRect = { x: number; y: number; w: number; h: number }

/**
 * Adham's painted figure (art/005-hero-figure, cut out), standing in the room
 * beside the desk, in front of the bookshelf. Scale: his head-to-feet height
 * is 410 px of the 756 px painting (0.54) — a little taller than the door
 * (430 px tall, at the wall) makes a 1.8 m person who stands nearer the
 * camera. Feet on the floor at fy 0.926 (just in front of the shelf foot).
 */
export const HERO_FIGURE = {
  src: '/studio/adham-hero-figure.webp',
  width: 468,
  height: 1183,
  box: { x: 0.3415, y: 0.3802, w: 0.12645, h: 0.5683 } satisfies PlateRect,
} as const

/** The monitor's dark screen (measured on the wide plates): the code overlay sits here. */
export const MONITOR_SCREEN: PlateRect = { x: 0.1496, y: 0.504, w: 0.1057, h: 0.107 }

/** The rim of the coffee mug on the desk: where the steam starts. */
export const MUG_FOCAL: FocalPoint = { fx: 0.2805, fy: 0.627 }

/**
 * The hero framing ("desk wide" pose), as numbers the CSS reads (custom
 * properties on the hero) and `heroCamera` reproduces for the tests.
 *
 * Desktop (≥ 1024 px): the painting is sized from the frame HEIGHT
 * (`height` × frame, never narrower than the frame) with the row `floorRow`
 * on the frame's bottom edge, and
 * the scene (window → shelf, with Adham) is centred on `sceneFx`, placed at
 * `anchor` × frame width. The anchor flips with the reading direction so the
 * text column always sits on calm paper on the inline-start side — the ART is
 * never mirrored, only where the camera stands. In RTL the painting's left
 * edge never comes inside the frame.
 *
 * Mobile (< 1024 px): cover-and-focus (same contract as `coverBox`) on desk +
 * figure: the painting is `1 / widthShare` frames wide, focal (fx, fy) centred.
 *
 * `push`: the intro opens the camera this much wider and settles at 1,
 * scaling about (sceneFx, pushFy) — a slow push-in towards the desk.
 */
export const HERO_FRAMING = {
  desktop: { height: 1.06, floorRow: 0.99, sceneFx: 0.29, anchorLtr: 0.7125 },
  mobile: { fx: 0.28, fy: 0.54, widthShare: 0.54 },
  push: { from: 0.955, fy: 0.9 },
} as const

export type HeroLayout = 'desktop' | 'mobile'

/**
 * The hero's camera box inside an `fw × fh` frame (the CSS in globals.css →
 * "The studio wakes up" computes the same box in container-query units).
 */
export function heroCamera(
  fw: number,
  fh: number,
  dir: 'ltr' | 'rtl',
  layout: HeroLayout,
): CameraBox {
  const ar = PAINTING.width / PAINTING.height
  if (layout === 'mobile') {
    const { fx, fy, widthShare } = HERO_FRAMING.mobile
    const w = Math.max(fw / widthShare, fh * ar)
    const h = w / ar
    return {
      x: clamp(fw / 2 - fx * w, fw - w, 0),
      y: clamp(fh / 2 - fy * h, fh - h, 0),
      w,
      h,
    }
  }
  const { height, floorRow, sceneFx, anchorLtr } = HERO_FRAMING.desktop
  // Never narrower than the frame (very wide screens crop a little more height).
  const w = Math.max(fh * height * ar, fw)
  const h = w / ar
  const anchor = dir === 'rtl' ? 1 - anchorLtr : anchorLtr
  const xMax = dir === 'rtl' ? 0 : fw
  return {
    x: Math.max(fw - w, Math.min(anchor * fw - sceneFx * w, xMax)),
    y: clamp(fh - floorRow * h, fh - h, 0),
    w,
    h,
  }
}

// ---------------------------------------------------------------------------
// The painted companion (feature 006): one pose of Adham per station
// ---------------------------------------------------------------------------

/** One painted pose of Adham, placed in painting fractions (specs/006 data-model.md). */
export type StationPose = {
  station: StationId
  /** Served path under public/ (WebP with alpha). */
  src: string
  width: number
  height: number
  /** Where he stands, in painting fractions; feet on the floor line. */
  box: PlateRect
  /** Whether the art ships. The desk pose (the hero figure) always does. */
  available: boolean
}

/** The floor line the poses stand on (the hero figure's feet). */
export const POSE_FLOOR = HERO_FIGURE.box.y + HERO_FIGURE.box.h

/**
 * The day's poses, station by station (art: art/006-poses/, cut-outs in
 * public/studio/poses/). Boxes were measured on the plates at the hero's body
 * scale; never mirrored (physical painting coordinates).
 */
export const STATION_POSES: Readonly<Record<StationId, StationPose>> = {
  desk: {
    station: 'desk',
    src: HERO_FIGURE.src,
    width: HERO_FIGURE.width,
    height: HERO_FIGURE.height,
    box: HERO_FIGURE.box,
    available: true,
  },
  monitor: {
    station: 'monitor',
    src: '/studio/poses/monitor.webp',
    width: 480,
    height: 1174,
    box: { x: 0.2951, y: 0.3845, w: 0.1297, h: 0.564 },
    available: true,
  },
  shelf: {
    station: 'shelf',
    src: '/studio/poses/shelf.webp',
    width: 545,
    height: 1179,
    box: { x: 0.3714, y: 0.3821, w: 0.14727, h: 0.5664 },
    available: true,
  },
  board: {
    station: 'board',
    src: '/studio/poses/board.webp',
    width: 537,
    height: 1174,
    box: { x: 0.4324, y: 0.3845, w: 0.14511, h: 0.564 },
    available: true,
  },
  frames: {
    station: 'frames',
    src: '/studio/poses/frames.webp',
    width: 452,
    height: 1174,
    box: { x: 0.5739, y: 0.3845, w: 0.12214, h: 0.564 },
    available: true,
  },
  door: {
    station: 'door',
    src: '/studio/poses/door.webp',
    width: 518,
    height: 1178,
    box: { x: 0.725, y: 0.3826, w: 0.13997, h: 0.5659 },
    available: true,
  },
}

/** Stations whose pose ships (room order). */
export function availablePoses(
  table: Readonly<Record<StationId, StationPose>> = STATION_POSES,
): StationId[] {
  return STATION_ORDER.filter((id) => table[id].available)
}

/** Move progress at which Adham's pose changes: mid-travel, while the camera is moving. */
const POSE_SWAP = 0.5

/**
 * Which pose stands in the room at station progress `q` on `fullRoute`
 * (`['desk', ...route]`): 1 for that station, 0 for every other. The change is
 * a state, not a scrub — CSS plays a short, timed dissolve when it flips
 * (globals.css → `.studio-figure[data-shown]`), so wherever the visitor stops
 * scrolling he is either fully there or not there, never a half-transparent
 * double. A station without its pose shows nobody. With no pose beyond the
 * desk, the desk pose stands alone and is gone once the camera has left it.
 * The "Ambient motion" switch never changes who stands here (owner,
 * 2026-12-25): it stills decoration only.
 * Pure function of `q`, so it reverses with the scroll.
 */
export function poseWeights(
  q: number,
  fullRoute: readonly StationId[],
  available: readonly StationId[],
): Partial<Record<StationId, number>> {
  const has = (id: StationId | undefined): id is StationId =>
    id !== undefined && (id === 'desk' || available.includes(id))
  const at = clamp(Number.isFinite(q) ? q : 0, 0, Math.max(0, fullRoute.length - 1))
  const beyondDesk = fullRoute.slice(1).some((id) => has(id))
  if (fullRoute.length === 0 || !beyondDesk) {
    return { desk: at < POSE_SWAP ? 1 : 0 }
  }
  const here = fullRoute[Math.floor(at + 1 - POSE_SWAP)]
  const weights: Partial<Record<StationId, number>> = {}
  for (const id of fullRoute) weights[id] = id === here && has(id) ? 1 : 0
  return weights
}

/**
 * Hand-off weight 0…1 of the hero camera towards the stage camera after
 * `scroll` px, over the first `distance` px of scroll (calm ease).
 */
export function heroHandoff(scroll: number, distance: number): number {
  return distance > 0 ? calmEase(clamp01(scroll / distance)) : 1
}

/** Width in px of the paper feather laid over a painting edge inside the view. */
export const EDGE_FEATHER = 280

/**
 * Strength 0…1 of the paper feather on each side edge of the painting `box`
 * (viewport px) in a `viewWidth`-wide view. While the hero hands off, the
 * painting's edge can sit inside the view and would read as a hard cut;
 * the feather softens it, and it fades to nothing as the edge reaches the
 * view's border, so the cover-framed stage (edges always outside) never
 * shows it and nothing pops when the hand-off ends. Left/right are physical:
 * the painting is never mirrored.
 */
export function edgeFeather(
  box: { x: number; w: number },
  viewWidth: number,
  feather: number = EDGE_FEATHER,
): { left: number; right: number } {
  if (feather <= 0) return { left: 0, right: 0 }
  return {
    left: clamp01(box.x / feather),
    right: clamp01((viewWidth - (box.x + box.w)) / feather),
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function clamp01(value: number): number {
  return clamp(Number.isFinite(value) ? value : 0, 0, 1)
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000
}
