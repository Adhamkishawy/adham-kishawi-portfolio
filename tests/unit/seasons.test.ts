// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  AMBIENT_CHANGE_EVENT,
  AMBIENT_STORAGE_KEY,
  applyAmbientPausedToDom,
  readStoredAmbientPaused,
  subscribeAmbientPaused,
  writeStoredAmbientPaused,
} from '@/lib/ambient-effects'
import {
  AMBIENT_EFFECTS_LEVELS,
  SEASON_IDS,
  SEASON_PRESETS,
  getSeasonPreset,
  isAmbientSuppressedByEnvironment,
  normalizeAmbientEffectsLevel,
  normalizeSeasonId,
  shouldRunAmbientParticles,
} from '@/lib/seasons'
import {
  PERCH_IDS,
  STUDIO_ASSET_MANIFEST,
  STUDIO_SLOT_IDS,
  isValidPerchId,
  resolveStudioSlot,
} from '@/lib/studio-assets'

afterEach(() => {
  window.localStorage.clear()
  delete document.documentElement.dataset.ambientPaused
  vi.restoreAllMocks()
})

describe('SEASON_PRESETS & normalizers (T005)', () => {
  it('defines deterministic presets and caps for all 5 seasons', () => {
    for (const season of SEASON_IDS) {
      const preset = SEASON_PRESETS[season]
      expect(preset.id).toBe(season)
      expect(preset.densityCaps.subtle.mobile).toBeGreaterThan(0)
      expect(preset.densityCaps.subtle.desktop).toBeGreaterThanOrEqual(preset.densityCaps.subtle.mobile)
      expect(preset.densityCaps.normal.mobile).toBeGreaterThanOrEqual(preset.densityCaps.subtle.mobile)
      expect(preset.densityCaps.normal.desktop).toBeGreaterThanOrEqual(preset.densityCaps.subtle.desktop)
    }
    expect(SEASON_PRESETS.default.propTheme).toBe('none')
    expect(SEASON_PRESETS.winter.particleMotif).toBe('snow')
  })

  it('normalizes unknown season and ambient values to safe defaults', () => {
    expect(normalizeSeasonId('autumn')).toBe('autumn')
    expect(normalizeSeasonId('monsoon')).toBe('default')
    expect(normalizeSeasonId(undefined)).toBe('default')
    expect(getSeasonPreset('unknown').id).toBe('default')

    for (const level of AMBIENT_EFFECTS_LEVELS) {
      expect(normalizeAmbientEffectsLevel(level)).toBe(level)
    }
    expect(normalizeAmbientEffectsLevel('extreme')).toBe('subtle')
    expect(normalizeAmbientEffectsLevel(null)).toBe('subtle')
  })
})

describe('shouldRunAmbientParticles state matrix (data-model §5)', () => {
  const activeBase = {
    ambientEffects: 'subtle' as const,
    prefersReducedMotion: false,
    saveData: false,
    hardwareConcurrency: 8,
    visitorPaused: false,
    documentHidden: false,
    offScreen: false,
  }

  it('runs only when enabled, visible, unpaused, and unconstrained', () => {
    expect(shouldRunAmbientParticles(activeBase)).toBe(true)
    expect(shouldRunAmbientParticles({ ...activeBase, ambientEffects: 'normal' })).toBe(true)
  })

  it('suppresses cleanly across off, reduced-motion, saveData, low-core, paused, hidden, off-screen', () => {
    expect(shouldRunAmbientParticles({ ...activeBase, ambientEffects: 'off' })).toBe(false)
    expect(shouldRunAmbientParticles({ ...activeBase, prefersReducedMotion: true })).toBe(false)
    expect(shouldRunAmbientParticles({ ...activeBase, saveData: true })).toBe(false)
    expect(shouldRunAmbientParticles({ ...activeBase, hardwareConcurrency: 2 })).toBe(false)
    expect(shouldRunAmbientParticles({ ...activeBase, visitorPaused: true })).toBe(false)
    expect(shouldRunAmbientParticles({ ...activeBase, documentHidden: true })).toBe(false)
    expect(shouldRunAmbientParticles({ ...activeBase, offScreen: true })).toBe(false)
  })

  it('matches isAmbientSuppressedByEnvironment', () => {
    expect(
      isAmbientSuppressedByEnvironment({
        ambientEffects: 'subtle',
        prefersReducedMotion: false,
        saveData: false,
        hardwareConcurrency: 4,
      }),
    ).toBe(false)
    expect(
      isAmbientSuppressedByEnvironment({
        ambientEffects: 'off',
        prefersReducedMotion: false,
      }),
    ).toBe(true)
    expect(
      isAmbientSuppressedByEnvironment({
        ambientEffects: 'normal',
        prefersReducedMotion: true,
      }),
    ).toBe(true)
  })
})

describe('STUDIO_ASSET_MANIFEST & perches (T006)', () => {
  it('registers every swappable slot with a valid canonical PerchId', () => {
    for (const slotId of STUDIO_SLOT_IDS) {
      const slot = resolveStudioSlot(slotId)
      expect(slot).toBe(STUDIO_ASSET_MANIFEST[slotId])
      expect(slot.altRole).toBe('decorative')
      expect(isValidPerchId(slot.perchId)).toBe(true)
    }
    expect(PERCH_IDS).toHaveLength(10)
    expect(isValidPerchId('unknown-perch')).toBe(false)
  })
})

describe('ambient-effects storage & events (T007)', () => {
  it('persists paused/active, updates dataset, notifies subscribers, and handles storage errors', () => {
    expect(readStoredAmbientPaused()).toBe(false)

    const onChange = vi.fn()
    const eventSpy = vi.fn()
    document.addEventListener(AMBIENT_CHANGE_EVENT, eventSpy)
    const unsub = subscribeAmbientPaused(onChange)

    writeStoredAmbientPaused(true, 'user', false)
    expect(window.localStorage.getItem(AMBIENT_STORAGE_KEY)).toBe('paused')
    expect(document.documentElement.dataset.ambientPaused).toBe('true')
    expect(readStoredAmbientPaused()).toBe(true)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(eventSpy).toHaveBeenCalledTimes(1)

    applyAmbientPausedToDom(false)
    expect(document.documentElement.dataset.ambientPaused).toBe('false')

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    expect(() => readStoredAmbientPaused()).not.toThrow()
    expect(readStoredAmbientPaused()).toBe(false)
    expect(() => writeStoredAmbientPaused(false, 'user', true)).not.toThrow()
    expect(document.documentElement.dataset.ambientPaused).toBe('false')

    unsub()
    document.removeEventListener(AMBIENT_CHANGE_EVENT, eventSpy)
  })
})
