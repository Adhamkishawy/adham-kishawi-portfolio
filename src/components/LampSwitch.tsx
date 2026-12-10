'use client'

import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'

import { getAppearance, initAppearance, setAppearance } from '@/lib/appearance'

/** The store is the `appearancechange` event on document (contract T069). */
function subscribeToAppearance(onChange: () => void) {
  document.addEventListener('appearancechange', onChange)
  return () => document.removeEventListener('appearancechange', onChange)
}

/**
 * T071 (US5): the lamp pull-string — WAI-ARIA toggle-button pattern.
 *
 * - The accessible name is the CONSTANT visible label ("Lamp" / "اللمبة"),
 *   passed from the server (SiteHeader reads it from messages) so this island
 *   needs no next-intl on the client. Only `aria-pressed` changes, so screen
 *   readers announce "Lamp, pressed / not pressed" instead of conflicting names
 *   (WCAG 2.5.3 Label in Name, contract US5-3).
 * - The pressed state comes from <html data-appearance> — an external store —
 *   via useSyncExternalStore: the server snapshot is the neutral `false`, and
 *   after hydration React re-reads the value set by the inline head script
 *   (T068) with no hydration mismatch.
 * - The SVG is decoration (aria-hidden) inside a `dir="ltr"` wrapper: a
 *   pull-string hangs the same way in every locale and must NOT mirror in
 *   RTL. Everything else around it uses logical CSS.
 * - Hit area ≥ 44×44 px (min-h/min-w-11); the ≥ 2 px focus ring at 3:1
 *   comes from the global :focus-visible in globals.css (checked by
 *   tests/unit/contrast.test.ts).
 */
export default function LampSwitch({ label }: { label: string }) {

  const night = useSyncExternalStore(
    subscribeToAppearance,
    () => getAppearance() === 'night',
    () => false, // neutral server render; corrected right after hydration
  )

  const stringLineRef = useRef<SVGLineElement | null>(null)

  useEffect(() => {
    // The header — and so this switch — is on every page: this mount effect
    // is the hydration anchor for the one-time `initial` appearancechange
    // event (contracts/appearance-events.md). It only touches the external
    // system; React re-reads the snapshot through the subscription above.
    initAppearance()
  }, [])

  const handleClick = useCallback(() => {
    // The tug: restart the transform-only CSS animation on every pull.
    const line = stringLineRef.current
    if (line) {
      line.classList.remove('lamp-tug')
      void line.getBoundingClientRect() // reflow so the animation restarts
      line.classList.add('lamp-tug')
    }
    setAppearance(getAppearance() === 'night' ? 'day' : 'night', 'user')
  }, [])

  return (
    <button
      type="button"
      aria-pressed={night}
      onClick={handleClick}
      className="lamp-switch inline-flex min-h-11 min-w-11 flex-col items-center justify-center gap-1 rounded-md px-2 py-1 transition-colors hover:bg-surface"
    >
      {/* direction is forced to ltr: the string must never mirror in RTL */}
      <span dir="ltr" className="inline-flex">
        <svg
          aria-hidden="true"
          focusable="false"
          width="14"
          height="62"
          viewBox="0 0 14 62"
          shapeRendering="geometricPrecision"
        >
          {/* the string — tug animation target (globals.css) */}
          <line
            ref={stringLineRef}
            x1="7"
            y1="0"
            x2="7"
            y2="46"
            strokeWidth="2"
            className="lamp-string-line stroke-muted"
            onAnimationEnd={(event) => {
              // Clean up so the next pull restarts the animation.
              if (event.animationName === 'lamp-tug') event.currentTarget.classList.remove('lamp-tug')
            }}
          />
          {/* the knob */}
          <circle cx="7" cy="54" r="6" strokeWidth="2" className="fill-khaki stroke-brown" />
        </svg>
      </span>
      <span className="text-xs text-muted">{label}</span>
    </button>
  )
}
