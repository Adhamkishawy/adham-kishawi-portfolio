/**
 * The ring of projects around Adham on the Work page (specs/011-work-orbit
 * US1). Pure math: a card's place on a tilted ellipse, and where the ring
 * comes to rest. `turn` is in radians; a card at angle 0 is in front.
 */
import type { PublicProjectCard } from './content/projects-mapper'

export const ORBIT_MAX = 5
export const ORBIT_MIN = 3

/** The projects on the ring: featured first, then the dashboard's own order. */
export function orbitProjects(projects: readonly PublicProjectCard[]): PublicProjectCard[] {
  const picked = [...projects.filter((p) => p.featured), ...projects.filter((p) => !p.featured)]
  return picked.length < ORBIT_MIN ? [] : picked.slice(0, ORBIT_MAX)
}

export type OrbitPlace = {
  /** -1 … 1 across the ring (times its half width). */
  x: number
  /** -1 (far) … 1 (near); near cards also hang lower. */
  depth: number
  scale: number
  /** How lit the card is: far ones step back into the room. */
  light: number
  /** Behind Adham (1–9) or in front of him (11–20); he stands at 10. */
  layer: number
}

const round = (value: number) => Math.round(value * 10_000) / 10_000

export function orbitPlace(index: number, count: number, turn: number): OrbitPlace {
  const angle = (index / count) * Math.PI * 2 + turn
  const depth = Math.cos(angle)
  const near = (depth + 1) / 2
  return {
    x: round(Math.sin(angle)),
    depth: round(depth),
    scale: round(0.5 + 0.5 * near ** 1.35),
    light: round(0.72 + 0.28 * near),
    layer: depth < -0.02 ? 1 + Math.round(near * 16) : 11 + Math.round(near * 9),
  }
}

/** Which project is in front for a given turn. */
export function orbitFront(turn: number, count: number): number {
  const step = (Math.PI * 2) / count
  return ((Math.round(-turn / step) % count) + count) % count
}

/** The nearest turn that brings `index` to the front, the short way round. */
export function orbitTurnTo(index: number, count: number, from: number): number {
  const full = Math.PI * 2
  const target = -(index / count) * full
  return target + Math.round((from - target) / full) * full
}

/** Where a ring let go at `turn` with `speed` (radians per ms) comes to rest. */
export function orbitRest(turn: number, speed: number, count: number): number {
  const thrown = turn + Math.max(-2.2, Math.min(2.2, speed * 260))
  return orbitTurnTo(orbitFront(thrown, count), count, thrown)
}
