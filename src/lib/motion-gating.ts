/**
 * MotionGate (specs/005-studio-immersion/data-model.md §2, contracts/motion-layer.md §2):
 * the single source of truth deciding whether ANY motion runs.
 *
 * `'full'`  → the motion runtime may register reveals, parallax, room life, intro.
 * `'static'` → every registered animation is killed, none new created, reveals
 *              render end-state, the intro is skipped, transitions are instant.
 *
 * Rule (FR-013, constitution V/VI): ANY suppressor active ⇒ `'static'`.
 * The resolution itself is PURE so it can be exhaustively unit-tested; the
 * browser-side reader below only collects the four inputs.
 */

// T024 (FR-013): the ambient-pause store is the SAME strictly-necessary
// preference the seasonal particles use (src/lib/ambient-effects.ts). One
// control, one meaning — pausing ambient effects also freezes room life.
import { readStoredAmbientPaused, subscribeAmbientPaused } from './ambient-effects'

export type MotionGateInput = {
  prefersReducedMotion: boolean
  saveData: boolean
  /** The visitor's ambient pause choice (same strictly-necessary store as the seasonal particles). */
  ambientPaused: boolean
  /** Tab hidden — loops must pause (constitution VI: one loop, paused when hidden). */
  hidden: boolean
}

export type MotionGate = 'full' | 'static'

export function resolveMotionGate(input: MotionGateInput): MotionGate {
  return input.prefersReducedMotion || input.saveData || input.ambientPaused || input.hidden
    ? 'static'
    : 'full'
}

/**
 * The STORY gate (2026-12-17, owner's call — supersedes "one control, one
 * meaning" for everything that is not decoration): scroll-driven storytelling
 * (section reveals, the About comic's 3D camera, the studio-day stage, Lenis,
 * page transitions, header strokes) obeys only the visitor's system motion
 * preferences. The header's ambient toggle pauses DECORATION (snow, frost,
 * room-life loops) — `resolveMotionGate` above — never the story itself.
 * A hidden tab needs no gate here: rAF-driven work stops by itself.
 */
export function resolveStoryGate(input: MotionGateInput): MotionGate {
  return input.prefersReducedMotion || input.saveData ? 'static' : 'full'
}

type MotionEnvironment = {
  /** Snapshot of the four gate inputs. */
  read(): MotionGateInput
  /** Re-reads and calls `listener` whenever any input can change. Unsubscribes itself. */
  subscribe(listener: (gate: MotionGate, input: MotionGateInput) => void): () => void
}

const reducedMotionQuery = '(prefers-reduced-motion: reduce)'

/**
 * Browser-only reader. Kept defensive: `navigator.connection` is not universal,
 * and every accessor is optional-chained so the function also works in worker
 * contexts where some APIs are absent.
 */
export function motionEnvironment(): MotionEnvironment {
  const read = (): MotionGateInput => ({
    prefersReducedMotion:
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia(reducedMotionQuery).matches
        : false,
    saveData: Boolean(
      typeof navigator !== 'undefined' &&
        (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,
    ),
    // T024: the real visitor choice, read from the shared store (guarded —
    // storage can be blocked, and the module must also work outside windows).
    ambientPaused: readStoredAmbientPaused(),
    hidden: typeof document !== 'undefined' ? document.hidden : false,
  })

  return {
    read,
    subscribe(listener) {
      if (typeof window === 'undefined') {
        listener('static', read())
        return () => {}
      }
      const emit = () => {
        const input = read()
        listener(resolveMotionGate(input), input)
      }
      const media = window.matchMedia(reducedMotionQuery)
      media.addEventListener('change', emit)
      document.addEventListener('visibilitychange', emit)
      // T024: the ambient-pause choice flips the gate live (same tab + other
      // tabs via the store's storage listener). saveData flips ride the
      // NetworkInformation change event where the API exists.
      const unsubscribeAmbient = subscribeAmbientPaused(emit)
      const connection = (
        navigator as Navigator & { connection?: EventTarget & { addEventListener?: unknown } }
      ).connection
      const connectionMutable = connection as EventTarget | undefined
      if (connectionMutable && typeof connectionMutable.addEventListener === 'function') {
        connectionMutable.addEventListener('change', emit)
      }
      emit()
      return () => {
        media.removeEventListener('change', emit)
        document.removeEventListener('visibilitychange', emit)
        unsubscribeAmbient()
        if (connectionMutable && typeof connectionMutable.removeEventListener === 'function') {
          connectionMutable.removeEventListener('change', emit)
        }
      }
    },
  }
}
