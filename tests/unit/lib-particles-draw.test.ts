// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  MOTIF_SPRITE_SIZES,
  MOTION_PROFILES,
  clampDpr,
  createOffscreenMotifSprites,
  createParticleState,
  drawParticles,
  syncParticleCount,
} from '@/lib/particles-engine'
import { SEASON_IDS } from '@/lib/seasons'

const fakeContext = () => {
  const gradient = { addColorStop: vi.fn() }
  return {
    createRadialGradient: vi.fn(() => gradient),
    gradient,
    ...Object.fromEntries(
      [
        'scale',
        'beginPath',
        'arc',
        'fill',
        'moveTo',
        'quadraticCurveTo',
        'closePath',
        'stroke',
        'clearRect',
        'save',
        'translate',
        'rotate',
        'drawImage',
        'restore',
      ].map((name) => [name, vi.fn()]),
    ),
  } as unknown as CanvasRenderingContext2D & Record<string, ReturnType<typeof vi.fn>>
}

afterEach(() => vi.restoreAllMocks())

describe('sprite painting and drawing', () => {
  it('pre-renders one canvas per size variant for every motif and appearance', () => {
    const context = fakeContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never)
    for (const motif of Object.keys(MOTION_PROFILES) as Array<keyof typeof MOTION_PROFILES>) {
      for (const appearance of ['day', 'night'] as const) {
        const sprites = createOffscreenMotifSprites(motif, appearance, 3)
        expect(sprites.map((sprite) => sprite.size)).toEqual([...MOTIF_SPRITE_SIZES[motif]])
        // DPR is capped at 2: (size + 2px padding) * 2.
        expect(sprites[0]!.canvas.width).toBe(Math.ceil((MOTIF_SPRITE_SIZES[motif][0]! + 2) * 2))
      }
    }
    expect(context.scale).toHaveBeenCalledWith(2, 2)
    expect(context.fill).toHaveBeenCalled()
  })

  it('still returns sprites when the canvas has no 2D context', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(createOffscreenMotifSprites('dust', 'day', 1)).toHaveLength(3)
  })

  it('normalises bad DPR values', () => {
    expect(clampDpr(Number.NaN)).toBe(1)
    expect(clampDpr(-2)).toBe(1)
    expect(clampDpr(1.5)).toBe(1.5)
  })

  it('clears, then blits one sprite per particle and rotates only angled ones', () => {
    for (const season of SEASON_IDS) {
      const state = createParticleState({ season, level: 'subtle', width: 1200, height: 800 })
      const context = fakeContext()
      const sprites = [{ canvas: document.createElement('canvas'), size: 4 }]
      drawParticles(context, state, sprites)
      expect(context.clearRect).toHaveBeenCalledWith(0, 0, 1200, 800)
      expect(context.drawImage).toHaveBeenCalledTimes(state.particles.length)
      expect(context.rotate).toHaveBeenCalledTimes(
        state.particles.filter((particle) => particle.angle !== 0).length,
      )
    }
  })

  it('only clears when there are no sprites', () => {
    const state = createParticleState({ season: 'winter', level: 'subtle', width: 500, height: 500 })
    const context = fakeContext()
    drawParticles(context, state, [])
    expect(context.drawImage).not.toHaveBeenCalled()
  })

  it('syncParticleCount trims and refills to the target', () => {
    const state = createParticleState({ season: 'winter', level: 'subtle', width: 1200, height: 800 })
    const target = state.target
    state.target = 2
    syncParticleCount(state)
    expect(state.particles).toHaveLength(2)
    state.target = target
    syncParticleCount(state)
    expect(state.particles).toHaveLength(target)
  })
})
