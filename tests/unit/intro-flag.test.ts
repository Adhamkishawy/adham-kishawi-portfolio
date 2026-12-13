import { describe, expect, it } from 'vitest'

import type { MotionGate } from '../../src/lib/motion-gating'
import { shouldPlayIntro } from '../../src/lib/studio-intro'

/**
 * IntroState once-flag logic (specs/005-studio-immersion/data-model.md §2–§3):
 * play only when !seen && !neverAgain && gate === 'full'.
 */
describe('shouldPlayIntro', () => {
  it('plays on a clean first visit under the full gate', () => {
    expect(shouldPlayIntro({ seen: false, neverAgain: false, gate: 'full' })).toBe(true)
  })

  it('never plays once seen is set (skipped or completed intros count the same)', () => {
    expect(shouldPlayIntro({ seen: true, neverAgain: false, gate: 'full' })).toBe(false)
  })

  it('never plays when the visitor skipped explicitly (neverAgain)', () => {
    expect(shouldPlayIntro({ seen: false, neverAgain: true, gate: 'full' })).toBe(false)
    expect(shouldPlayIntro({ seen: true, neverAgain: true, gate: 'full' })).toBe(false)
  })

  it('never plays under the static gate, whatever the flags say', () => {
    const staticGate: MotionGate = 'static'
    expect(shouldPlayIntro({ seen: false, neverAgain: false, gate: staticGate })).toBe(false)
    expect(shouldPlayIntro({ seen: false, neverAgain: true, gate: staticGate })).toBe(false)
    expect(shouldPlayIntro({ seen: true, neverAgain: false, gate: staticGate })).toBe(false)
  })
})
