import { clamp01, lerp } from './studio-day'

/** How long a picture stands alone before the next one soaks in, of one step. */
const HOLD = 0.42

export type FilmShot = {
  /** How far this picture has soaked in over the one before (0…1). */
  soak: number
  /** A very slow step closer while it is on. */
  scale: number
}

/** Film position (in steps, 0…count-1) from how far its track has been scrolled (0…1). */
export function filmPosition(scrolled: number, count: number): number {
  return clamp01(scrolled) * (count - 1)
}

export function filmShot(position: number, index: number): FilmShot {
  const soak = index === 0 ? 1 : clamp01((position - (index - 1) - HOLD) / (1 - HOLD))
  const near = clamp01((position - index + 1) / 2)
  return { soak, scale: lerp(1.09, 1, near) }
}

/** The line being read: it changes when the next picture covers most of the view. */
export function filmLine(position: number, count: number): number {
  return Math.min(count - 1, Math.floor(position + 0.36))
}
