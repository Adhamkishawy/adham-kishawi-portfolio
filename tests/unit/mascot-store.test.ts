// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  MASCOT_STORAGE_KEY,
  hasYawnedThisSession,
  markYawnedThisSession,
  readStoredMascotResting,
  resolveMascotRuntimeMode,
  writeStoredMascotResting,
} from '@/lib/mascot/mascot-store'

describe('Mascot preferences store & runtime mode (data-model.md §3)', () => {
  afterEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    vi.restoreAllMocks()
  })

  it('defaults to not resting when storage is empty or corrupted', () => {
    expect(readStoredMascotResting()).toBe(false)
    window.localStorage.setItem(MASCOT_STORAGE_KEY, '{bad json')
    expect(readStoredMascotResting()).toBe(false)
  })

  it('persists resting boolean while preserving forward-compatible keys in mascot:v1', () => {
    window.localStorage.setItem(
      MASCOT_STORAGE_KEY,
      JSON.stringify({ muted: true, tourStep: 'welcome', resting: false }),
    )
    writeStoredMascotResting(true)
    const raw = JSON.parse(window.localStorage.getItem(MASCOT_STORAGE_KEY) || '{}')
    expect(raw.resting).toBe(true)
    expect(raw.muted).toBe(true)
    expect(raw.tourStep).toBe('welcome')
    expect(readStoredMascotResting()).toBe(true)
  })

  it('degrades gracefully when localStorage or sessionStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readStoredMascotResting()).toBe(false)
    expect(() => writeStoredMascotResting(true)).not.toThrow()
    expect(hasYawnedThisSession()).toBe(false)
    expect(() => markYawnedThisSession()).not.toThrow()
  })

  it('tracks one-per-visit Night yawn in sessionStorage', () => {
    expect(hasYawnedThisSession()).toBe(false)
    markYawnedThisSession()
    expect(hasYawnedThisSession()).toBe(true)
  })

  it('resolves MascotRuntimeMode prioritizing resting before MotionGate', () => {
    expect(resolveMascotRuntimeMode(true, 'full')).toBe('resting')
    expect(resolveMascotRuntimeMode(true, 'static')).toBe('resting')
    expect(resolveMascotRuntimeMode(false, 'static')).toBe('static')
    expect(resolveMascotRuntimeMode(false, 'full')).toBe('active')
  })
})
