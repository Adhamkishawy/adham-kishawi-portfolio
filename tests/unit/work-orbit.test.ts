import { describe, expect, it } from 'vitest'

import type { PublicProjectCard } from '@/lib/content/projects-mapper'
import { ORBIT_MAX, orbitFront, orbitPlace, orbitProjects, orbitRest, orbitTurnTo } from '@/lib/work-orbit'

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
    expect(front).toMatchObject({ x: 0, depth: 1, scale: 1, light: 1 })
    expect(front.layer).toBeGreaterThan(10)
    for (const i of [2, 3]) {
      const far = orbitPlace(i, 5, 0)
      expect(far.layer).toBeLessThan(10)
      expect(far.scale).toBeLessThan(0.7)
    }
    // Nobody shares his place, at any turn.
    for (let t = 0; t < 7; t += 0.05) for (let i = 0; i < 5; i++) expect(orbitPlace(i, 5, t).layer).not.toBe(10)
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
