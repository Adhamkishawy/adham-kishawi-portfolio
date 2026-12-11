'use client'

import { useCallback, useEffect, useSyncExternalStore } from 'react'

import {
  applyAmbientPausedToDom,
  readAmbientEnvironment,
  readStoredAmbientPaused,
  subscribeAmbientEnvironment,
  subscribeAmbientPaused,
  writeStoredAmbientPaused,
} from '@/lib/ambient-effects'
import { isAmbientSuppressedByEnvironment, type AmbientEffectsLevel } from '@/lib/seasons'

type AmbientEffectsToggleProps = {
  /**
   * Constant localized accessible name ("Ambient motion" / "حركة الجو"),
   * passed from the server (SiteHeader reads it from messages) so this island
   * needs no next-intl on the client — `CLIENT_NAMESPACES` stays untouched.
   */
  label: string
  /** Dashboard ambient level; `'off'` never renders any markup at all. */
  ambientEffects: AmbientEffectsLevel
}

/**
 * T036 (US4): the visitor's pause control for ambient seasonal motion —
 * WAI-ARIA toggle-button pattern, mirroring LampSwitch:
 *
 * - The accessible name is the CONSTANT visible label; only `aria-pressed`
 *   changes (WCAG 2.5.3 Label in Name, contracts/season-tokens.md §2).
 * - The pressed state is the external `localStorage['ambient-effects']` store
 *   via `useSyncExternalStore`: neutral `false` on the server, corrected right
 *   after hydration — no hydration mismatch, no next-intl on the client.
 * - Hit area ≥ 44×44 px (`min-h-11 min-w-11`); the global `:focus-visible`
 *   ring in globals.css covers focus indication.
 * - Hidden entirely when the dashboard says `'off'` (server-side, zero
 *   markup) or the environment suppresses particles (reduced-motion is also
 *   instant via the `.ambient-toggle` CSS rule in globals.css — zero CLS).
 * - The icon is cel-shaded decoration (aria-hidden) inside a `dir="ltr"`
 *   wrapper: drifting motes hang the same way in every locale and must NOT
 *   mirror in RTL.
 */
export default function AmbientEffectsToggle({ label, ambientEffects }: AmbientEffectsToggleProps) {
  const paused = useSyncExternalStore(
    subscribeAmbientPaused,
    readStoredAmbientPaused,
    () => false, // neutral server render; corrected right after hydration
  )
  // Live suppression snapshot (saveData / low cores / reduced-motion) as an
  // external store, so hiding after mount needs no effect-time setState.
  const suppressed = useSyncExternalStore(
    subscribeAmbientEnvironment,
    () => isAmbientSuppressedByEnvironment(readAmbientEnvironment(ambientEffects)),
    () => false,
  )

  // Hydration anchor (mirrors LampSwitch's initAppearance effect): reflect the
  // stored preference onto <html data-ambient-paused> so a returning paused
  // visitor is marked from the first mounted view, before any new toggle.
  // Only touches the external DOM system — React re-reads snapshots above.
  useEffect(() => {
    applyAmbientPausedToDom(readStoredAmbientPaused())
  }, [])

  const handleClick = useCallback(() => {
    writeStoredAmbientPaused(!readStoredAmbientPaused(), 'user')
  }, [])

  // After all hooks: 'off' ships no markup; a constrained environment hides
  // the control post-mount (data-model.md §5 rows 1–3).
  if (ambientEffects === 'off' || suppressed) return null

  return (
    <button
      type="button"
      aria-pressed={paused}
      onClick={handleClick}
      className="ambient-toggle inline-flex min-h-11 min-w-11 flex-col items-center justify-center gap-1 rounded-md px-2 py-1 transition-colors hover:bg-surface"
    >
      {/* direction is forced to ltr: the drifting motes never mirror in RTL */}
      <span dir="ltr" aria-hidden="true" className="inline-flex">
        {paused ? <SettledMotesIcon /> : <DriftingMotesIcon />}
      </span>
      <span className="text-xs text-muted">{label}</span>
    </button>
  )
}

/** Active: three motes wandering along a drift arc (season-tinted cel fills). */
function DriftingMotesIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 22 22"
      focusable="false"
      shapeRendering="geometricPrecision"
    >
      {/* the drift arc the motes travel along */}
      <path
        d="M3 16 Q 11 8 19 13"
        fill="none"
        strokeWidth="1.5"
        strokeLinecap="round"
        className="stroke-muted"
      />
      <circle cx="5" cy="14.5" r="2" strokeWidth="1" className="fill-season stroke-ink-line" />
      <circle cx="11" cy="11.5" r="2.6" strokeWidth="1" className="fill-season stroke-ink-line" />
      <circle cx="17" cy="12.5" r="1.8" strokeWidth="1" className="fill-season-soft stroke-ink-line" />
    </svg>
  )
}

/** Paused: the motes settle, and a calm bar holds them still. */
function SettledMotesIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 22 22"
      focusable="false"
      shapeRendering="geometricPrecision"
    >
      <circle cx="7.5" cy="8" r="2" strokeWidth="1" className="fill-season stroke-ink-line" />
      <circle cx="14.5" cy="6.5" r="2.6" strokeWidth="1" className="fill-season stroke-ink-line" />
      {/* the stillness bar — nothing drifts while paused */}
      <line
        x1="4"
        y1="17"
        x2="18"
        y2="17"
        strokeWidth="2.5"
        strokeLinecap="round"
        className="stroke-muted"
      />
    </svg>
  )
}
