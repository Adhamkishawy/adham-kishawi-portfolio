// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  AMBIENT_CHANGE_EVENT,
  AMBIENT_STORAGE_KEY,
  applyAmbientPausedToDom,
  readAmbientEnvironment,
  readStoredAmbientPaused,
  subscribeAmbientEnvironment,
  subscribeAmbientPaused,
  writeStoredAmbientPaused,
} from '@/lib/ambient-effects'

const media = (matches: boolean) => ({
  matches,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.localStorage.clear()
  delete document.documentElement.dataset.ambientPaused
  Reflect.deleteProperty(navigator, 'connection')
})

describe('ambient pause preference', () => {
  it('reads only the exact value "paused" as paused', () => {
    expect(readStoredAmbientPaused()).toBe(false)
    window.localStorage.setItem(AMBIENT_STORAGE_KEY, 'active')
    expect(readStoredAmbientPaused()).toBe(false)
    window.localStorage.setItem(AMBIENT_STORAGE_KEY, 'paused')
    expect(readStoredAmbientPaused()).toBe(true)
  })

  it('reads blocked storage as not paused', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readStoredAmbientPaused()).toBe(false)
  })

  it('writes storage, the <html> attribute and an event detail', () => {
    const listener = vi.fn()
    document.addEventListener(AMBIENT_CHANGE_EVENT, listener)
    writeStoredAmbientPaused(true)
    expect(window.localStorage.getItem(AMBIENT_STORAGE_KEY)).toBe('paused')
    expect(document.documentElement.dataset.ambientPaused).toBe('true')
    expect(listener.mock.calls[0]![0].detail).toEqual({
      paused: true,
      source: 'user',
      effectiveActive: false,
    })
    writeStoredAmbientPaused(false, 'system', false)
    expect(listener.mock.calls[1]![0].detail).toEqual({
      paused: false,
      source: 'system',
      effectiveActive: false,
    })
    document.removeEventListener(AMBIENT_CHANGE_EVENT, listener)
  })

  it('still updates the DOM when storage refuses the write', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    expect(() => writeStoredAmbientPaused(true)).not.toThrow()
    expect(document.documentElement.dataset.ambientPaused).toBe('true')
  })

  it('applies false to the DOM', () => {
    applyAmbientPausedToDom(false)
    expect(document.documentElement.dataset.ambientPaused).toBe('false')
  })

  it('notifies on change events and on storage events for its key only', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeAmbientPaused(listener)
    writeStoredAmbientPaused(true)
    window.dispatchEvent(new StorageEvent('storage', { key: AMBIENT_STORAGE_KEY }))
    window.dispatchEvent(new StorageEvent('storage', { key: null }))
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }))
    expect(listener).toHaveBeenCalledTimes(3)
    unsubscribe()
    writeStoredAmbientPaused(false)
    expect(listener).toHaveBeenCalledTimes(3)
  })

  it('is inert on the server', () => {
    vi.stubGlobal('window', undefined)
    vi.stubGlobal('document', undefined)
    expect(readStoredAmbientPaused()).toBe(false)
    expect(() => writeStoredAmbientPaused(true)).not.toThrow()
    expect(() => subscribeAmbientPaused(() => {})()).not.toThrow()
    expect(() => subscribeAmbientEnvironment(() => {})()).not.toThrow()
  })
})

describe('ambient runtime environment', () => {
  it('snapshots reduced motion, saveData and cores', () => {
    vi.stubGlobal('matchMedia', () => media(true))
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: { saveData: true, addEventListener: vi.fn(), removeEventListener: vi.fn() },
    })
    expect(readAmbientEnvironment('subtle')).toEqual({
      ambientEffects: 'subtle',
      prefersReducedMotion: true,
      saveData: true,
      hardwareConcurrency: navigator.hardwareConcurrency,
    })
  })

  it('treats a missing or partial connection API as no saveData', () => {
    vi.stubGlobal('matchMedia', () => media(false))
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: { saveData: true },
    })
    expect(readAmbientEnvironment('off').saveData).toBe(false)
  })

  it('subscribes to motion and connection changes and unsubscribes both', () => {
    const query = media(false)
    const connection = { addEventListener: vi.fn(), removeEventListener: vi.fn() }
    vi.stubGlobal('matchMedia', () => query)
    Object.defineProperty(navigator, 'connection', { configurable: true, value: connection })
    const listener = () => {}
    const unsubscribe = subscribeAmbientEnvironment(listener)
    expect(query.addEventListener).toHaveBeenCalledWith('change', listener)
    expect(connection.addEventListener).toHaveBeenCalledWith('change', listener)
    unsubscribe()
    expect(query.removeEventListener).toHaveBeenCalledWith('change', listener)
    expect(connection.removeEventListener).toHaveBeenCalledWith('change', listener)
  })
})
