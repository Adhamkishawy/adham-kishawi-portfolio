/**
 * The ring of projects around Adham on the Work page (specs/011-work-orbit
 * US1). Pure math: a card's place on a ring seen in perspective, how fast the
 * ring turns by itself, and where it comes to rest. `turn` is in radians; a
 * card at angle 0 is in front.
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
  /** About -1 … 1 across the ring (times its half width). */
  x: number
  /** 1 (nearest, lowest) … below 0 (far, higher up): the ring lies flat, we look down on it a little. */
  y: number
  /** -1 (far) … 1 (near). */
  depth: number
  scale: number
  /** Degrees a card is turned away: each one faces outwards, the far ones face us again so they can be seen. */
  tilt: number
  /** How lit the card is: far ones step back into the room. */
  light: number
  /** Behind Adham (1–9) or in front of him (11–20); he stands at 10. */
  layer: number
}

/** Distance of the eye from the ring's centre, in ring radii. */
const EYE = 2.5
/** How large a card looks at the sides of the ring. */
const SIDE = (EYE - 1) / EYE
const MAX_TILT = 52

const round = (value: number) => Math.round(value * 10_000) / 10_000

export function orbitPlace(index: number, count: number, turn: number): OrbitPlace {
  const angle = (index / count) * Math.PI * 2 + turn
  const depth = Math.cos(angle)
  const near = (depth + 1) / 2
  const scale = (EYE - 1) / (EYE - depth)
  return {
    x: round((Math.sin(angle) * scale) / SIDE),
    y: round((scale - SIDE) / (1 - SIDE)),
    depth: round(depth),
    scale: round(scale),
    tilt: round(Math.sin(angle) * MAX_TILT),
    light: round(0.74 + 0.26 * near),
    layer: depth < -0.02 ? 1 + Math.round(near * 16) : 11 + Math.round(near * 9),
  }
}

/** Radians per ms when no project is near the front: a full round takes about 25 s. */
const CRUISE = 0.00052

/**
 * How fast the ring turns by itself: it never stops, but lingers while a
 * project faces the visitor, long enough to read its name.
 */
export function orbitCruise(turn: number, count: number): number {
  const facing = (1 + Math.cos(count * turn)) / 2
  return CRUISE * (1 - 0.78 * facing ** 2)
}

/** The throw of a hand, kept within what the eye can follow (radians per ms). */
export function orbitThrow(speed: number): number {
  return Math.max(-0.009, Math.min(0.009, speed))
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
