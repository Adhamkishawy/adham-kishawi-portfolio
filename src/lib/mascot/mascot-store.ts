import type { MotionGate } from '@/lib/motion-gating'

export const MASCOT_STORAGE_KEY = 'mascot:v1'
export const MASCOT_YAWN_SESSION_KEY = 'mascot:yawned'
const MASCOT_CHANGE_EVENT = 'mascotchange'

export type MascotRuntimeMode = 'active' | 'static' | 'resting'

const listeners = new Set<() => void>()

function emitChange(): void {
  listeners.forEach((cb) => cb())
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(MASCOT_CHANGE_EVENT))
  }
}

function readRawRecord(): Record<string, unknown> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(MASCOT_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

/** Read persisted visitor resting preference (`data-model.md` §3). */
export function readStoredMascotResting(): boolean {
  return readRawRecord().resting === true
}

/** Persist resting preference into `localStorage['mascot:v1']` while preserving future keys (`007`/`008`). */
export function writeStoredMascotResting(resting: boolean): void {
  if (typeof window === 'undefined') return
  try {
    const next = { ...readRawRecord(), resting: Boolean(resting) }
    window.localStorage.setItem(MASCOT_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Storage blocked: notify listeners cleanly without throwing.
  }
  emitChange()
}

export function subscribeMascotResting(listener: () => void): () => void {
  listeners.add(listener)
  if (typeof window === 'undefined') {
    return () => {
      listeners.delete(listener)
    }
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === MASCOT_STORAGE_KEY) {
      listener()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function hasYawnedThisSession(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.sessionStorage.getItem(MASCOT_YAWN_SESSION_KEY) === '1'
  } catch {
    return false
  }
}

export function markYawnedThisSession(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(MASCOT_YAWN_SESSION_KEY, '1')
  } catch {
    // Storage blocked: no-op.
  }
}

export function resolveMascotRuntimeMode(resting: boolean, gate: MotionGate): MascotRuntimeMode {
  if (resting) return 'resting'
  return gate === 'static' ? 'static' : 'active'
}
