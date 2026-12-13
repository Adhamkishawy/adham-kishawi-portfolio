import { describe, expect, it } from 'vitest'

import {
  MAX_DPR,
  MAX_STEP_MS,
  MOBILE_BREAKPOINT_PX,
  MOTIF_INKS,
  MOTIF_SPRITE_SIZES,
  MOTION_PROFILES,
  clampDpr,
  createOffscreenMotifSprites,
  createParticleState,
  resolveDensityTarget,
  resizeParticleState,
  stepParticles,
  type AmbientParticle,
  type AmbientParticleState,
} from '@/lib/particles-engine'
import { SEASON_IDS, SEASON_PRESETS } from '@/lib/seasons'

/**
 * T028 (US3): the pure particle engine — deterministic creation, density caps
 * from SEASON_PRESETS, all 5 seasonal motifs, smooth edge wrapping and delta
 * clamping. Node environment on purpose: the module must stay DOM-free except
 * for the off-screen sprite painter, which degrades to [] without a 2D canvas.
 */

const clone = (particles: AmbientParticle[]): AmbientParticle[] =>
  particles.map((particle) => ({ ...particle }))

const stateSummary = (state: AmbientParticleState) => ({
  particles: clone(state.particles),
  target: state.target,
  rngState: state.rngState,
})

describe('deterministic particle creation (T028)', () => {
  it('produces identical fields for identical inputs (same seed)', () => {
    const a = createParticleState({
      season: 'winter',
      level: 'normal',
      width: 1280,
      height: 800,
      appearance: 'night',
      seed: 42,
    })
    const b = createParticleState({
      season: 'winter',
      level: 'normal',
      width: 1280,
      height: 800,
      appearance: 'night',
      seed: 42,
    })
    expect(stateSummary(a)).toEqual(stateSummary(b))
  })

  it('produces a different field for a different seed', () => {
    const a = createParticleState({ season: 'spring', level: 'subtle', width: 1280, height: 800, seed: 1 })
    const b = createParticleState({ season: 'spring', level: 'subtle', width: 1280, height: 800, seed: 2 })
    expect(a.particles).not.toEqual(b.particles)
  })

  it('spawns every particle inside the viewport and with a valid sprite index', () => {
    const state = createParticleState({
      season: 'autumn',
      level: 'normal',
      width: 1280,
      height: 800,
      seed: 7,
    })
    const variantCount = MOTIF_SPRITE_SIZES[state.motif].length
    for (const particle of state.particles) {
      expect(particle.x).toBeGreaterThanOrEqual(0)
      expect(particle.x).toBeLessThanOrEqual(1280)
      expect(particle.y).toBeGreaterThanOrEqual(0)
      expect(particle.y).toBeLessThanOrEqual(800)
      expect(particle.spriteIndex).toBeGreaterThanOrEqual(0)
      expect(particle.spriteIndex).toBeLessThan(variantCount)
      expect(particle.radius).toBeGreaterThan(0)
    }
  })

  it('maps each season to its preset motif and motion profile', () => {
    for (const season of SEASON_IDS) {
      const state = createParticleState({
        season,
        level: 'subtle',
        width: 1280,
        height: 800,
      })
      expect(state.motif).toBe(SEASON_PRESETS[season].particleMotif)
      expect(MOTION_PROFILES[state.motif]).toBeDefined()
    }
  })
})

describe('subtle/normal density caps from SEASON_PRESETS (T028)', () => {
  it('applies the mobile cap below 768 px and the desktop cap from 768 px up', () => {
    for (const season of SEASON_IDS) {
      for (const level of ['subtle', 'normal'] as const) {
        const caps = SEASON_PRESETS[season].densityCaps[level]
        for (const width of [320, 360, 767]) {
          expect(resolveDensityTarget(season, level, width)).toBe(caps.mobile)
        }
        for (const width of [MOBILE_BREAKPOINT_PX, 768.5, 1024, 1280, 1920]) {
          expect(resolveDensityTarget(season, level, width)).toBe(caps.desktop)
        }
      }
    }
  })

  it('creates exactly cap-many particles for the viewport size', () => {
    for (const season of SEASON_IDS) {
      const mobile = createParticleState({
        season,
        level: 'subtle',
        width: 360,
        height: 640,
      })
      expect(mobile.particles).toHaveLength(SEASON_PRESETS[season].densityCaps.subtle.mobile)

      const desktop = createParticleState({
        season,
        level: 'normal',
        width: 1280,
        height: 800,
      })
      expect(desktop.particles).toHaveLength(SEASON_PRESETS[season].densityCaps.normal.desktop)
    }
  })

  it("resolves 'off' to zero particles and an empty field", () => {
    expect(resolveDensityTarget('winter', 'off', 1280)).toBe(0)
    const state = createParticleState({
      season: 'winter',
      level: 'off',
      width: 1280,
      height: 800,
    })
    expect(state.target).toBe(0)
    expect(state.particles).toHaveLength(0)
  })

  it('re-syncs the target deterministically when the viewport crosses the breakpoint', () => {
    const a = createParticleState({ season: 'winter', level: 'normal', width: 360, height: 640, seed: 9 })
    const b = createParticleState({ season: 'winter', level: 'normal', width: 360, height: 640, seed: 9 })
    resizeParticleState(a, 1280, 800)
    resizeParticleState(b, 1280, 800)
    expect(a.target).toBe(SEASON_PRESETS.winter.densityCaps.normal.desktop)
    expect(stateSummary(a)).toEqual(stateSummary(b))

    // Shrinking back trims the field to the mobile cap.
    resizeParticleState(a, 360, 640)
    expect(a.particles).toHaveLength(SEASON_PRESETS.winter.densityCaps.normal.mobile)
  })
})

describe('all 5 seasonal motifs (T028)', () => {
  const MOTIFS = ['dust', 'snow', 'petals', 'sun-motes', 'leaves'] as const

  it('defines soft translucent day & night inks drawn from the seasonal palette', () => {
    for (const motif of MOTIFS) {
      for (const appearance of ['day', 'night'] as const) {
        const inks = MOTIF_INKS[motif][appearance]
        expect(inks.fill).toMatch(/^#[0-9A-Fa-f]{6}$/)
        expect(inks.detail).toMatch(/^#[0-9A-Fa-f]{6}$/)
        expect(inks.fillAlpha).toBeGreaterThan(0)
        expect(inks.fillAlpha).toBeLessThanOrEqual(1)
        expect(inks.detailAlpha).toBeGreaterThan(0)
        expect(inks.detailAlpha).toBeLessThanOrEqual(1)
      }
    }
  })

  it('gives every motif a motion profile and pre-rendered sprite variants', () => {
    for (const motif of MOTIFS) {
      const profile = MOTION_PROFILES[motif]
      expect(profile.speedY[0]).toBeLessThan(profile.speedY[1])
      expect(profile.sway[1]).toBeGreaterThan(0)
      expect(profile.scale[0]).toBeGreaterThan(0)
      // Round motifs never rotate; the two flat motifs do (cel shapes tumbling).
      if (motif === 'petals' || motif === 'leaves') {
        expect(profile.spin[1]).toBeGreaterThan(0)
      } else {
        expect(profile.spin).toEqual([0, 0])
      }
      expect(MOTIF_SPRITE_SIZES[motif].length).toBeGreaterThanOrEqual(3)
    }
  })

  it('degrades sprite creation to an empty set outside a 2D-canvas environment', () => {
    // Node has no `document`; jsdom has no 2D context — neither may throw.
    for (const motif of MOTIFS) {
      for (const appearance of ['day', 'night'] as const) {
        expect(() => createOffscreenMotifSprites(motif, appearance, 2)).not.toThrow()
      }
    }
    expect(createOffscreenMotifSprites('snow', 'night', 2)).toEqual([])
  })
})

describe('stepParticles wrapping & delta clamping (T028)', () => {
  it('wraps a fallen particle back to the top smoothly (fully out before re-entering)', () => {
    const state = createParticleState({
      season: 'winter',
      level: 'subtle',
      width: 200,
      height: 150,
      seed: 3,
    })
    const particle = state.particles[0]!
    particle.x = 100
    particle.y = 160 // already fully below height + radius (150 + 4)
    particle.vx = 0
    particle.vy = 20
    particle.swayAmplitude = 0
    particle.radius = 4

    stepParticles(state, MAX_STEP_MS) // 50 ms → +1 px → y = 161 → wraps by 158
    expect(particle.y).toBeCloseTo(3, 6)
    expect(particle.x).toBeCloseTo(100, 6) // sway disabled: x untouched
  })

  it('wraps a risen particle back to the bottom', () => {
    const state = createParticleState({
      season: 'summer',
      level: 'subtle',
      width: 200,
      height: 150,
      seed: 3,
    })
    const particle = state.particles[0]!
    particle.x = 100
    particle.y = -10
    particle.vx = 0
    particle.vy = 20
    particle.swayAmplitude = 0
    particle.radius = 4

    stepParticles(state, MAX_STEP_MS) // y = -9 → below -4 → wraps to 149
    expect(particle.y).toBeCloseTo(149, 6)
  })

  it('wraps horizontally in both directions', () => {
    const state = createParticleState({
      season: 'autumn',
      level: 'subtle',
      width: 200,
      height: 150,
      seed: 3,
    })
    const particle = state.particles[0]!
    particle.y = 75
    particle.vy = 0
    particle.swayAmplitude = 0
    particle.radius = 4

    particle.x = 203 // fully past the right edge (200 + 4)
    particle.vx = 30
    stepParticles(state, MAX_STEP_MS) // x = 204.5 → wraps to -3.5
    expect(particle.x).toBeCloseTo(-3.5, 6)

    particle.x = -5 // fully past the left edge
    particle.vx = -30
    stepParticles(state, MAX_STEP_MS) // x = -6.5 → wraps to 201.5
    expect(particle.x).toBeCloseTo(201.5, 6)
  })

  it('keeps every particle within the wrap margin over a long simulated run', () => {
    const state = createParticleState({
      season: 'spring',
      level: 'normal',
      width: 1280,
      height: 800,
      seed: 11,
    })
    for (let i = 0; i < 2_000; i++) {
      stepParticles(state, 16.7)
    }
    for (const particle of state.particles) {
      expect(particle.x).toBeGreaterThanOrEqual(-particle.radius)
      expect(particle.x).toBeLessThanOrEqual(state.width + particle.radius)
      expect(particle.y).toBeGreaterThanOrEqual(-particle.radius)
      expect(particle.y).toBeLessThanOrEqual(state.height + particle.radius)
    }
  })

  it('clamps huge deltas to MAX_STEP_MS (no teleporting after a stall)', () => {
    const stalled = createParticleState({
      season: 'winter',
      level: 'subtle',
      width: 1280,
      height: 800,
      seed: 5,
    })
    const control = createParticleState({
      season: 'winter',
      level: 'subtle',
      width: 1280,
      height: 800,
      seed: 5,
    })

    stepParticles(stalled, 10_000)
    stepParticles(control, MAX_STEP_MS)

    expect(stalled.elapsedMs).toBe(MAX_STEP_MS)
    expect(stalled.particles).toEqual(control.particles)
  })

  it('ignores zero and negative deltas', () => {
    const state = createParticleState({
      season: 'winter',
      level: 'subtle',
      width: 1280,
      height: 800,
      seed: 5,
    })
    const before = stateSummary(state)
    stepParticles(state, 0)
    stepParticles(state, -250)
    expect(stateSummary(state)).toEqual(before)
    expect(state.elapsedMs).toBe(0)
  })

  it('is a pure function of the clamped delta (same step sequence, same positions)', () => {
    const a = createParticleState({
      season: 'autumn',
      level: 'normal',
      width: 1280,
      height: 800,
      seed: 8,
    })
    const b = createParticleState({
      season: 'autumn',
      level: 'normal',
      width: 1280,
      height: 800,
      seed: 8,
    })
    // A realistic rAF-shaped sequence with a stall in the middle: replaying it
    // must reproduce the exact same field — no wall clock, no hidden state.
    const sequence = [16.7, 16.7, 33.4, 10_000, 0, 16.7]
    for (const dtMs of sequence) {
      stepParticles(a, dtMs)
      stepParticles(b, dtMs)
    }
    expect(a.particles).toEqual(b.particles)
  })
})

describe('clampDpr (T030)', () => {
  it('caps at 2 and heals invalid values', () => {
    expect(clampDpr(1)).toBe(1)
    expect(clampDpr(1.5)).toBe(1.5)
    expect(clampDpr(2)).toBe(MAX_DPR)
    expect(clampDpr(3)).toBe(MAX_DPR)
    expect(clampDpr(8)).toBe(MAX_DPR)
    expect(clampDpr(0.75)).toBe(0.75)
    expect(clampDpr(Number.NaN)).toBe(1)
    expect(clampDpr(-1)).toBe(1)
    // Non-finite values are invalid, not "very HiDPI": heal to the safe 1.
    expect(clampDpr(Number.POSITIVE_INFINITY)).toBe(1)
  })
})
