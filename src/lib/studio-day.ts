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

/** Measured on the spike painting (art/005-spike, 1344 × 756). */
export const STATIONS: Readonly<Record<StationId, Station>> = {
  desk: { id: 'desk', fx: 0.2, fy: 0.58, zoom: 1, bandZoom: 1 },
  monitor: { id: 'monitor', fx: 0.2, fy: 0.57, zoom: 2.6, bandZoom: 1.9 },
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
  /** Served path under public/. */
  src: string
  /** Whether the file ships today. Flip to true when the final plate lands. */
  available: boolean
  /**
   * How dark this time of day is, as the strength of the CSS night overlay
   * that fakes it on top of a daylight plate while the real file is missing
   * (0…1). A darker stand-in only adds the difference.
   */
  approxOverlay: number
}

export const PLATES: Readonly<Record<PlateId, Plate>> = {
  morning: {
    id: 'morning',
    src: '/studio/day/wide-morning.webp',
    available: true,
    approxOverlay: 0,
  },
  noon: { id: 'noon', src: '/studio/day/wide-noon.webp', available: false, approxOverlay: 0 },
  golden: { id: 'golden', src: '/studio/day/wide-golden.webp', available: true, approxOverlay: 0 },
  dusk: { id: 'dusk', src: '/studio/day/wide-dusk.webp', available: false, approxOverlay: 0.5 },
  night: { id: 'night', src: '/studio/day/wide-night.webp', available: false, approxOverlay: 0.88 },
}

/** Pixel size shared by every plate (they are the same composition). */
export const PAINTING = { width: 1344, height: 756 } as const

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

/** Lamp-on theme: the night shift, dusk → deep night, lamp always on. */
export const NIGHT_SHIFT_SEQUENCE: readonly PlateStop[] = [
  { plate: 'dusk', at: 0 },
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
): CameraBox {
  const s = Math.max(fw / iw, fh / ih) * Math.max(1, z)
  const w = iw * s
  const h = ih * s
  return {
    x: clamp(fw / 2 - fx * w, fw - w, 0),
    y: clamp(fh / 2 - fy * h, fh - h, 0),
    w,
    h,
  }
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
 * Desktop "cinematic" layout query: the stage runs here, the vistas are tall
 * windows onto it. MUST match the media query in globals.css (unit-tested).
 */
export const CINEMATIC_QUERY = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)'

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
