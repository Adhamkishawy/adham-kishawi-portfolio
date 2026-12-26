import { describe, expect, it } from 'vitest'

import type { PublicProjectCard } from '@/lib/content/projects-mapper'
import {
  ORBIT_MAX,
  orbitCruise,
  orbitFront,
  orbitPlace,
  orbitProjects,
  orbitRest,
  orbitThrow,
  orbitTurnTo,
} from '@/lib/work-orbit'

const card = (slug: string, featured = false) => ({ slug, featured }) as PublicProjectCard

describe('which projects are on the ring', () => {
  it('featured first, then the dashboard order, five at most', () => {
    const list = [card('a'), card('b', true), card('c'), card('d', true), card('e'), card('f')]
    expect(orbitProjects(list).map((p) => p.slug)).toEqual(['b', 'd', 'a', 'c', 'e'])
    expect(orbitProjects(list)).toHaveLength(ORBIT_MAX)
  })

  it('needs three projects to be a ring', () => {
    expect(orbitProjects([card('a'), card('b')])).toEqual([])
    expect(orbitProjects([card('a'), card('b'), card('c')])).toHaveLength(3)
  })
})

describe('the ring', () => {
  it('the front card is centred, largest, brightest and before Adham; far ones are behind him', () => {
    const front = orbitPlace(0, 5, 0)
    expect(front).toMatchObject({ x: 0, y: 1, depth: 1, scale: 1, tilt: 0, light: 1 })
    expect(front.layer).toBeGreaterThan(10)
    for (const i of [2, 3]) {
      const far = orbitPlace(i, 5, 0)
      expect(far.layer).toBeLessThan(10)
      expect(far.scale).toBeLessThan(0.7)
    }
    // Nobody shares his place, at any turn.
    for (let t = 0; t < 7; t += 0.05) for (let i = 0; i < 5; i++) expect(orbitPlace(i, 5, t).layer).not.toBe(10)
  })

  it('cards at the sides turn outwards, and stay readable', () => {
    const right = orbitPlace(1, 4, 0)
    expect(right.x).toBeCloseTo(1, 2)
    expect(right.tilt).toBeGreaterThan(30)
    expect(orbitPlace(3, 4, 0).tilt).toBeCloseTo(-right.tilt, 3)
    for (let t = 0; t < 7; t += 0.05) expect(Math.abs(orbitPlace(0, 5, t).tilt)).toBeLessThan(60)
  })

  it('never stops by itself, but lingers while a project faces the visitor', () => {
    const facing = orbitCruise(0, 5)
    const between = orbitCruise(Math.PI / 5, 5)
    expect(facing).toBeGreaterThan(0)
    expect(between).toBeGreaterThan(facing * 3)
    // One project to the next takes 3 to 6 seconds.
    let turn = 0
    let ms = 0
    for (; turn < (Math.PI * 2) / 5; ms += 16) turn += orbitCruise(turn, 5) * 16
    expect(ms).toBeGreaterThan(3000)
    expect(ms).toBeLessThan(6000)
  })

  it('a hard throw is kept within what the eye can follow', () => {
    expect(orbitThrow(1)).toBe(orbitThrow(9))
    expect(orbitThrow(-1)).toBe(-orbitThrow(1))
    expect(orbitThrow(0.001)).toBe(0.001)
  })

  it('turning to a project brings it to the front the short way round', () => {
    for (const from of [0, 1.7, -9, 14]) {
      for (let i = 0; i < 5; i++) {
        const turn = orbitTurnTo(i, 5, from)
        expect(orbitFront(turn, 5)).toBe(i)
        expect(Math.abs(turn - from)).toBeLessThanOrEqual(Math.PI + 1e-9)
        expect(orbitPlace(i, 5, turn).depth).toBeCloseTo(1, 3)
      }
    }
  })

  it('let go, it always rests with one project in front; a flick carries it on', () => {
    for (const turn of [0.1, 0.7, -3.3]) {
      const rest = orbitRest(turn, 0, 5)
      expect(orbitPlace(orbitFront(rest, 5), 5, rest).depth).toBeCloseTo(1, 3)
      expect(Math.abs(rest - turn)).toBeLessThanOrEqual(Math.PI / 5 + 1e-9)
    }
    expect(orbitRest(0, 0.006, 5)).toBeGreaterThan(0)
    expect(orbitRest(0, -0.006, 5)).toBeLessThan(0)
    expect(Math.abs(orbitRest(0, 9, 5))).toBeLessThan(Math.PI)
  })
})
