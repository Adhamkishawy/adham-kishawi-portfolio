import { describe, expect, it } from 'vitest'

import {
  isOverlap,
  resolveFocusClearance,
  resolveMascotPlacement,
  selectActivePerch,
  type FocusClearanceRect,
  type PerchAnchor,
} from '@/lib/mascot/perches'

const samplePerches: PerchAnchor[] = [
  { id: 'hero-stage', x1: 720, x2: 1280, y: 520, width: 560, height: 380, priority: 90 },
  { id: 'featured-monitor', x1: 200, x2: 520, y: 840, width: 320, height: 220, priority: 95 },
  { id: 'skills-shelf', x1: 240, x2: 1040, y: 1480, width: 800, height: 240, priority: 70 },
  { id: 'coffee-anchor', x1: 240, x2: 520, y: 2120, width: 280, height: 36, priority: 60 },
]

describe('Mascot DOM perch solver & WCAG 2.4.11 focus avoidance (data-model.md §2 & Spike S2)', () => {
  it('routes viewports below 1024px or coarse pointers to the mobile dock without platforming', () => {
    const mobile = resolveMascotPlacement({
      perches: samplePerches,
      scrollY: 0,
      viewportW: 360,
      viewportH: 740,
      isCoarsePointer: false,
      dir: 'ltr',
      focusedRect: null,
    })
    expect(mobile.mode).toBe('dock')
    expect(mobile.x).toBeGreaterThan(200)
    expect(mobile.y).toBeGreaterThan(500)

    const mobileRtl = resolveMascotPlacement({
      perches: samplePerches,
      scrollY: 0,
      viewportW: 360,
      viewportH: 740,
      isCoarsePointer: true,
      dir: 'rtl',
      focusedRect: null,
    })
    expect(mobileRtl.mode).toBe('dock')
    // In RTL, inline-end is on the physical left edge.
    expect(mobileRtl.x).toBeLessThan(40)
  })

  it('selects the highest-priority visible perch intersecting the viewport band', () => {
    const topTarget = selectActivePerch(samplePerches, 0, 900)
    expect(topTarget?.id).toBe('featured-monitor')

    const lowerTarget = selectActivePerch(samplePerches, 1300, 900)
    expect(lowerTarget?.id).toBe('skills-shelf')
  })

  it('shifts desktop placement clear of any focused element (WCAG 2.4.11)', () => {
    const initial = resolveMascotPlacement({
      perches: samplePerches,
      scrollY: 0,
      viewportW: 1440,
      viewportH: 900,
      isCoarsePointer: false,
      dir: 'ltr',
      focusedRect: null,
    })
    expect(initial.mode).toBe('perch')
    expect(initial.shiftedFromFocus).toBe(false)

    const overlappingFocus: FocusClearanceRect = {
      left: initial.x + 20,
      top: initial.y + 40,
      right: initial.x + 140,
      bottom: initial.y + 84,
    }
    const shifted = resolveFocusClearance(
      { x: initial.x, y: initial.y, width: 160, height: 210 },
      overlappingFocus,
      1440,
      900,
    )
    expect(shifted.shifted).toBe(true)
    expect(
      isOverlap(
        { left: shifted.x, top: shifted.y, right: shifted.x + 160, bottom: shifted.y + 210 },
        overlappingFocus,
      ),
    ).toBe(false)
  })

  it('recomputes horizontal anchors cleanly when locale flips EN ↔ AR (RTL recalculation)', () => {
    const rtlPerches: PerchAnchor[] = [
      { id: 'hero-stage', x1: 160, x2: 720, y: 520, width: 560, height: 380, priority: 90 },
    ]
    const enPlace = resolveMascotPlacement({
      perches: [samplePerches[0]],
      scrollY: 0,
      viewportW: 1440,
      viewportH: 900,
      isCoarsePointer: false,
      dir: 'ltr',
      focusedRect: null,
    })
    const arPlace = resolveMascotPlacement({
      perches: rtlPerches,
      scrollY: 0,
      viewportW: 1440,
      viewportH: 900,
      isCoarsePointer: false,
      dir: 'rtl',
      focusedRect: null,
    })
    expect(enPlace.x).not.toBe(arPlace.x)
    expect(arPlace.x).toBeGreaterThanOrEqual(16)
    expect(arPlace.x).toBeLessThan(1440)
  })
})
