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
    // The ambient pause store is owned by the existing ambient island; the
    // runtime passes its CURRENT value in via `ambientPausedAtSubscribe` style
    // wiring instead of this module reaching into another module's storage.
    ambientPaused: false,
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
      emit()
      return () => {
        media.removeEventListener('change', emit)
        document.removeEventListener('visibilitychange', emit)
      }
    },
  }
}
