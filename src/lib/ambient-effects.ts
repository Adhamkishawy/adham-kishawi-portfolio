'use client'

/**
 * Client visitor preference store for seasonal ambient motion
 * (Feature 003, data-model.md §4 & contracts/season-tokens.md §2).
 *
 * Persisted in `localStorage['ambient-effects']` as `'paused' | 'active'`,
 * mirrored onto `<html data-ambient-paused>` and broadcast via `'ambienteffectschange'`.
 */

export const AMBIENT_STORAGE_KEY = 'ambient-effects'
export const AMBIENT_CHANGE_EVENT = 'ambienteffectschange'

export type AmbientChangeSource = 'initial' | 'user' | 'system' | 'off'

export interface AmbientEffectsChangeDetail {
  paused: boolean
  source: AmbientChangeSource
  effectiveActive: boolean
}

export function readStoredAmbientPaused(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(AMBIENT_STORAGE_KEY) === 'paused'
  } catch {
    return false
  }
}

export function applyAmbientPausedToDom(paused: boolean): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.ambientPaused = paused ? 'true' : 'false'
}

export function writeStoredAmbientPaused(
  paused: boolean,
  source: AmbientChangeSource = 'user',
  effectiveActive = !paused,
): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(AMBIENT_STORAGE_KEY, paused ? 'paused' : 'active')
    } catch {
      // Storage blocked (private mode / sandbox) — still update the DOM & notify listeners.
    }
  }

  applyAmbientPausedToDom(paused)

  if (typeof document !== 'undefined') {
    document.dispatchEvent(
      new CustomEvent<AmbientEffectsChangeDetail>(AMBIENT_CHANGE_EVENT, {
        detail: { paused, source, effectiveActive },
      }),
    )
  }
}

export function subscribeAmbientPaused(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {}
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === AMBIENT_STORAGE_KEY) {
      listener()
    }
  }

  document.addEventListener(AMBIENT_CHANGE_EVENT, listener)
  window.addEventListener('storage', onStorage)

  return () => {
    document.removeEventListener(AMBIENT_CHANGE_EVENT, listener)
    window.removeEventListener('storage', onStorage)
  }
}
