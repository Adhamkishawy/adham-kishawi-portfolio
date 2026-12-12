'use client'

/**
 * Client visitor preference store for seasonal ambient motion
 * (Feature 003, data-model.md §4 & contracts/season-tokens.md §2).
 *
 * Persisted in `localStorage['ambient-effects']` as `'paused' | 'active'`,
 * mirrored onto `<html data-ambient-paused>` and broadcast via `'ambienteffectschange'.
 *
 * Also owns the runtime environment snapshot (`readAmbientEnvironment`) shared
 * by the toggle, the loader and the canvas (data-model.md §5): one place
 * decides what "constrained" means — reduced motion, saveData, low cores.
 */

import type { AmbientEffectsLevel, AmbientEnvironmentInput } from './seasons'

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

/* ------------------------------------------------------------------ *
 * Runtime environment signals (data-model.md §5 suppression matrix).  *
 * ------------------------------------------------------------------ */

/** The slice of NetworkInformation this module needs (not in every TS lib). */
type NetworkInformationLike = EventTarget & { saveData?: boolean }

function readNavigatorConnection(): NetworkInformationLike | undefined {
  const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection
  return typeof connection?.addEventListener === 'function' ? connection : undefined
}

/**
 * Snapshot of the live suppression signals for a dashboard level. Only call
 * in the browser (client components / effects); every reader then feeds
 * `isAmbientSuppressedByEnvironment` from `src/lib/seasons.ts`.
 */
export function readAmbientEnvironment(level: AmbientEffectsLevel): AmbientEnvironmentInput {
  return {
    ambientEffects: level,
    prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    saveData: readNavigatorConnection()?.saveData === true,
    hardwareConcurrency: navigator.hardwareConcurrency,
  }
}

/**
 * Notifies when a suppression signal can flip: OS reduced-motion changes and
 * NetworkInformation `change` events (saveData toggling). The useSyncExternalStore
 * re-reads the snapshot after each call.
 */
export function subscribeAmbientEnvironment(listener: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {}
  }

  const query = window.matchMedia('(prefers-reduced-motion: reduce)')
  const connection = readNavigatorConnection()
  query.addEventListener('change', listener)
  connection?.addEventListener('change', listener)

  return () => {
    query.removeEventListener('change', listener)
    connection?.removeEventListener('change', listener)
  }
}
