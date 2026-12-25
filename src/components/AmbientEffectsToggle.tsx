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

import { cn } from '@/lib/utils'

/**
 * The season never changes inside a loaded page (dashboard saves revalidate
 * through ISR), so the dial's season snapshot needs no real subscription —
 * a permanent no-op keeps `useSyncExternalStore` happy.
 */
function subscribeSeasonAttr() {
  return () => {}
}

type AmbientEffectsToggleProps = {
  /**
   * Constant localized accessible name ("Ambient motion" / "حركة الجو"),
   * passed from the server (SiteHeader reads it from messages) so this island
   * needs no next-intl on the client — `CLIENT_NAMESPACES` stays untouched.
   */
  label: string
  /** Dashboard ambient level; `'off'` never renders any markup at all. */
  ambientEffects: AmbientEffectsLevel
  /** Extra classes (e.g. `hidden lg:inline-flex` on desktop bar). */
  className?: string
  /** Render the accessible label visibly next to the dial (for the mobile drawer). */
  showLabel?: boolean
}

/**
 * T036 (US4): the visitor's pause control for ambient seasonal motion —
 * WAI-ARIA toggle-button pattern, mirroring LampSwitch.
 *
 * Adham's diegetic round (2026-12-12): the control is now a WEATHER DIAL —
 * a brass-rimmed disc whose face carries the active season's glyph (snow,
 * blossom, sun, leaf) and rotates a satisfying half-turn when pressed,
 * with a stillness bar while paused. All store/a11y behavior unchanged:
 *
 * - The accessible name is the CONSTANT label (sr-only text + title — round 2
 *   replaced the tiny visible sub-label with the shared studio pill); only
 *   `aria-pressed` changes (WCAG 2.5.3, contracts/season-tokens.md §2).
 * - The pressed state is the external `localStorage['ambient-effects']` store
 *   via `useSyncExternalStore`: neutral `false` on the server, corrected
 *   right after hydration — no hydration mismatch, no next-intl on the client.
 * - Hit area ≥ 44×44 px (`min-h-11 min-w-11`); the global `:focus-visible`
 *   ring in globals.css covers focus indication.
 * - Hidden entirely when the dashboard says `'off'` (server-side, zero
 *   markup) or the environment suppresses particles (reduced-motion is also
 *   instant via the `.ambient-toggle` CSS rule in globals.css — zero CLS).
 * - The dial is decoration (aria-hidden) in a `dir="ltr"` wrapper — it must
 *   NOT mirror in RTL.
 */
export default function AmbientEffectsToggle({
  label,
  ambientEffects,
  className,
  showLabel = false,
}: AmbientEffectsToggleProps) {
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

  // Reflect the effective state onto <html data-ambient-paused>, which every
  // CSS loop obeys. A returning paused visitor is marked from the first mounted
  // view; and where this control is not offered (dashboard `off`, a low-power
  // device) the loops rest too, so nothing ever moves without a way to stop it
  // (WCAG 2.2.2). Only touches the external DOM system.
  const resting = paused || suppressed || ambientEffects === 'off'
  useEffect(() => {
    applyAmbientPausedToDom(resting)
  }, [resting])

  // The dial's glyph mirrors the ACTIVE SEASON (set server-side on
  // <html data-season>), so the weather the visitor pauses is the weather
  // they see. Decorative only; read as an external store (server snapshot
  // 'default', corrected after hydration — no effect-time setState).
  const season = useSyncExternalStore(
    subscribeSeasonAttr,
    () => document.documentElement.dataset.season ?? 'default',
    () => 'default' as const,
  )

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
      className={cn(
        'ambient-toggle studio-nav-icon-btn inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full px-2',
        showLabel && 'w-full justify-between rounded-xl px-3',
        className,
      )}
      title={label}
    >
      {/* direction is forced to ltr: the dial never mirrors */}
      <span dir="ltr" aria-hidden="true" className="inline-flex">
        <SeasonDial season={season} paused={paused} />
      </span>
      <span className={showLabel ? 'text-sm font-medium text-ink' : 'sr-only'}>{label}</span>
    </button>
  )
}

/**
 * The weather dial: a brass-rimmed disc whose face carries the active
 * season's glyph; pressing (pausing) rotates the face a half-turn so the
 * change is felt, and a stillness bar holds the weather calm.
 */
function SeasonDial({ season, paused }: { season: string; paused: boolean }) {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 30 30"
      focusable="false"
      shapeRendering="geometricPrecision"
      className="season-dial-dial"
      style={{
        transform: paused ? 'rotate(180deg)' : 'rotate(0deg)',
        transition: 'transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1)',
      }}
    >
      {/* Rim */}
      <circle cx="15" cy="15" r="13" strokeWidth="2.4" className="fill-khaki stroke-ink-line" />
      {/* Face */}
      <circle cx="15" cy="15" r="9.6" strokeWidth="2" className="fill-season-soft stroke-ink-line" />
      {/* The seasonal glyph */}
      <SeasonGlyph season={season} />
      {/* The stillness bar — visible only while paused */}
      {paused ? (
        <line x1="9" y1="23.5" x2="21" y2="23.5" strokeWidth="2.4" strokeLinecap="round" className="stroke-ink-line" />
      ) : null}
    </svg>
  )
}

/** The season's own mark, cel-inked in the season accent. */
function SeasonGlyph({ season }: { season: string }) {
  switch (season) {
    case 'winter':
      return (
        <g>
          <line x1="15" y1="8.5" x2="15" y2="21.5" strokeWidth="2" strokeLinecap="round" className="stroke-season" />
          <line x1="8.5" y1="15" x2="21.5" y2="15" strokeWidth="2" strokeLinecap="round" className="stroke-season" />
          <line x1="10.4" y1="10.4" x2="19.6" y2="19.6" strokeWidth="2" strokeLinecap="round" className="stroke-season" />
          <line x1="19.6" y1="10.4" x2="10.4" y2="19.6" strokeWidth="2" strokeLinecap="round" className="stroke-season" />
        </g>
      )
    case 'spring':
      return (
        <g>
          <path d="M15 21 L15 13.5" strokeWidth="2" strokeLinecap="round" fill="none" className="stroke-season" />
          <path d="M15 14 Q10 13 9.5 9.5 Q13.5 10 15 14" strokeWidth="1.8" strokeLinecap="round" fill="none" className="stroke-season" />
          <path d="M15 14 Q20 13 20.5 9.5 Q16.5 10 15 14" strokeWidth="1.8" strokeLinecap="round" fill="none" className="stroke-season" />
        </g>
      )
    case 'summer':
      return (
        <g>
          <circle cx="15" cy="15" r="3.6" strokeWidth="2" className="fill-lamp stroke-ink-line" />
          <line x1="15" y1="7.5" x2="15" y2="10" strokeWidth="2" strokeLinecap="round" className="stroke-season" />
          <line x1="15" y1="20" x2="15" y2="22.5" strokeWidth="2" strokeLinecap="round" className="stroke-season" />
          <line x1="7.5" y1="15" x2="10" y2="15" strokeWidth="2" strokeLinecap="round" className="stroke-season" />
          <line x1="20" y1="15" x2="22.5" y2="15" strokeWidth="2" strokeLinecap="round" className="stroke-season" />
        </g>
      )
    case 'autumn':
      return (
        <g>
          <path d="M17.5 8 Q11 10 11 16 Q11 20 15 21 Q19 20 19 15 Q19 11 17.5 8 Z" strokeWidth="1.8" strokeLinejoin="round" fill="none" className="stroke-season" />
          <line x1="15" y1="16" x2="16.5" y2="21.5" strokeWidth="1.6" strokeLinecap="round" fill="none" className="stroke-brown" />
        </g>
      )
    case 'default':
    default:
      return (
        <g>
          <circle cx="15" cy="15" r="2.4" className="fill-season" />
          <path d="M15 9.5 Q17.5 12.5 15 15" strokeWidth="1.8" strokeLinecap="round" fill="none" className="stroke-season" />
          <path d="M15 15 Q12.5 17.5 15 20.5" strokeWidth="1.8" strokeLinecap="round" fill="none" className="stroke-season" />
        </g>
      )
  }
}
