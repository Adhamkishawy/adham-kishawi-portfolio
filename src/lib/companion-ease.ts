import heads from './companion-heads.json'

/**
 * From one painted frame to the next without a cut. The frames differ in where
 * his head is, so the picture is leaned and stretched from the feet until the
 * new head stands where the old one was, and eases into its own place while
 * the old frame fades: only an arm or a leg is ever seen twice, for a moment.
 */
const HEADS = heads as unknown as Readonly<Record<string, readonly [x: number, y: number]>>

/** The pictures are 240x320 with his soles on this row, his middle on this column. */
const FEET_Y = 308
const MIDDLE_X = 120
/** Further apart than this (lying to standing) the frames only fade. */
const REACH = 44

export interface Point {
  x: number
  y: number
}

export function frameName(url: string): string {
  return url.slice(url.lastIndexOf('/') + 1).replace(/\.\w+(\?.*)?$/, '')
}

export function headOf(url: string): Point | null {
  const at = HEADS[frameName(url)]
  return at ? { x: at[0], y: at[1] } : null
}

/** How long one frame takes to become the next: a step is quicker than a gesture. */
export function changeMs(activity: string, url: string): number {
  if (/idleBlink|idle\.\w+$/.test(url) && activity === 'idle') return 70
  if (activity === 'walk') return 60
  if (activity === 'jump' || activity === 'thrown' || activity === 'fallOnFloor') return 60
  return 150
}

const smooth = (t: number) => t * t * (3 - 2 * t)

export interface Change {
  /** Opacity of the new frame; the old one has the rest. */
  mix: number
  /** Where the head is drawn now, or null when the two only fade. */
  head: Point | null
}

/** `progress` 0..1 of the change from a head at `from` to a frame whose head is at `to`. */
export function sampleChange(from: Point | null, to: Point | null, progress: number, even: boolean): Change {
  const t = Math.min(1, Math.max(0, progress))
  const near = from && to && Math.abs(from.x - to.x) <= REACH && Math.abs(from.y - to.y) <= REACH
  // A walk moves on evenly from frame to frame; a pose starts and ends softly.
  const move = even ? t : smooth(t)
  return {
    mix: smooth(t),
    head: near ? { x: from.x + (to.x - from.x) * move, y: from.y + (to.y - from.y) * move } : null,
  }
}

/** Canvas matrix (a, b, c, d, e, f) in picture pixels: feet stay, the head goes from `own` to `at`. */
export function leanTo(own: Point, at: Point): [number, number, number, number, number, number] {
  const tall = FEET_Y - own.y
  if (tall < 40) return [1, 0, 0, 1, at.x - own.x, at.y - own.y]
  const stretch = (FEET_Y - at.y) / tall
  const lean = (own.x - at.x) / tall
  return [1, 0, lean, stretch, -lean * FEET_Y, FEET_Y * (1 - stretch)]
}

/** Only on his feet or in the air is he turned; the sitting pictures always face the same way. */
export function isFlipped(facing: string, activity: string): boolean {
  return facing === 'left' && (activity === 'walk' || activity === 'jump' || activity === 'thrown' || activity === 'act')
}

/** The same head, seen when the figure is turned the other way. */
export const mirrored = (head: Point | null): Point | null => head && { x: MIDDLE_X * 2 - head.x, y: head.y }
