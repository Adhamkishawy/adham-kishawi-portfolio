import { describe, expect, it } from 'vitest'

import { ACT_IDS, actFrameUrls } from '@/lib/companion-acts'
import { MASCOT_POSES } from '@/lib/companion-dock'
import { changeMs, frameName, headOf, isFlipped, leanTo, mirrored, sampleChange } from '@/lib/companion-ease'
import { ACTION_SEQUENCES } from '@/lib/companion-sequences'

const apply = ([a, b, c, d, e, f]: number[], x: number, y: number) => [a * x + c * y + e, b * x + d * y + f]

describe('easing between painted frames', () => {
  it('knows where the head is in every frame he can show', () => {
    const urls = [
      ...Object.values(MASCOT_POSES).map(({ src }) => src),
      ...Object.values(ACTION_SEQUENCES).flatMap(({ frameUrls }) => frameUrls),
      ...ACT_IDS.flatMap((id) => actFrameUrls(id)),
    ]
    const unknown = [...new Set(urls)].filter((url) => !headOf(url))
    expect(unknown, 'run python scripts/measure-companion-heads.py').toEqual([])
  })

  it('reads a name from any form of address', () => {
    expect(frameName('/studio/mascot/acts/teaUp.webp')).toBe('teaUp')
    expect(frameName('http://localhost:3100/studio/mascot/idle.webp?v=2')).toBe('idle')
    expect(headOf('/studio/mascot/nobody.webp')).toBeNull()
  })

  it('keeps the feet where they are and puts the head where it is asked', () => {
    const matrix = leanTo({ x: 114, y: 33 }, { x: 118, y: 25 })
    const [hx, hy] = apply(matrix, 114, 33)
    expect(hx).toBeCloseTo(118)
    expect(hy).toBeCloseTo(25)
    const [fx, fy] = apply(matrix, 90, 308)
    expect(fx).toBeCloseTo(90)
    expect(fy).toBeCloseTo(308)
  })

  it('starts where the old frame was and ends in the new one', () => {
    const from = { x: 114, y: 33 }
    const to = { x: 118, y: 25 }
    expect(sampleChange(from, to, 0, true)).toEqual({ mix: 0, head: from })
    expect(sampleChange(from, to, 1, true)).toEqual({ mix: 1, head: to })
    expect(sampleChange(from, to, 0.5, true).head).toEqual({ x: 116, y: 29 })
    expect(sampleChange(from, to, 7, false).mix).toBe(1)
  })

  it('only fades between pictures too far apart, or without a known head', () => {
    expect(sampleChange({ x: 70, y: 128 }, { x: 119, y: 28 }, 0.5, false).head).toBeNull()
    expect(sampleChange(null, { x: 119, y: 28 }, 0.5, false).head).toBeNull()
  })

  it('is quicker in a step than in a gesture, and never slow', () => {
    expect(changeMs('walk', 'walk01.webp')).toBeLessThan(changeMs('act', 'phoneH.webp'))
    expect(changeMs('idle', '/studio/mascot/idleBlink.webp')).toBeLessThan(100)
    expect(changeMs('act', 'phone.webp')).toBeLessThanOrEqual(160)
  })

  it('knows when he is turned, and mirrors a head with him', () => {
    expect(isFlipped('left', 'walk')).toBe(true)
    expect(isFlipped('left', 'sitBook')).toBe(false)
    expect(isFlipped('right', 'act')).toBe(false)
    expect(mirrored({ x: 100, y: 30 })).toEqual({ x: 140, y: 30 })
    expect(mirrored(null)).toBeNull()
  })
})
