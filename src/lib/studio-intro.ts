/**
 * IntroState (specs/005-studio-immersion/data-model.md §2, contracts/motion-layer.md §3):
 * the once-flag logic for the first-visit studio intro, PURE so it can be
 * exhaustively unit-tested (tests/unit/intro-flag.test.ts).
 *
 * - `seen`: sessionStorage `studio-intro-seen` — set immediately when the
 *   intro STARTS (a skipped intro still counts as seen: no replay this tab).
 * - `neverAgain`: localStorage `studio-intro-never` — set only on an
 *   EXPLICIT visitor skip (button or Escape). Auto-completing and
 *   navigating away do not set it.
 * - The gate is the shared MotionGate: under 'static' the intro never
 *   starts, and once suppressed it stays skipped for the session even if
 *   the gate recovers to 'full' (contract §2).
 */

import type { MotionGate } from './motion-gating'

export const INTRO_SEEN_KEY = 'studio-intro-seen'
export const INTRO_NEVER_KEY = 'studio-intro-never'

export function shouldPlayIntro(input: { seen: boolean; neverAgain: boolean; gate: MotionGate }): boolean {
  return !input.seen && !input.neverAgain && input.gate === 'full'
}

/** Call the moment the intro starts (never when it is skipped pre-start). */
export function markIntroSeen(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(INTRO_SEEN_KEY, '1')
  } catch {
    // Storage blocked (private mode): the intro plays at most once per mount.
  }
}

/** Call only on an explicit visitor skip (skip button / Escape). */
export function markIntroNever(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(INTRO_NEVER_KEY, '1')
  } catch {
    // Storage blocked: the seen flag still covers this tab session.
  }
}

export function readIntroSeen(): boolean {
  if (typeof window === 'undefined') return true // server: never play
  try {
    return window.sessionStorage.getItem(INTRO_SEEN_KEY) === '1'
  } catch {
    return true // unreadable storage: err on the side of not interrupting
  }
}

export function readIntroNever(): boolean {
  if (typeof window === 'undefined') return true
  try {
    return window.localStorage.getItem(INTRO_NEVER_KEY) === '1'
  } catch {
    return true
  }
}
