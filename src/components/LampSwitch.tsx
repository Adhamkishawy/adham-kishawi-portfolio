'use client'

import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'

import { getAppearance, initAppearance, setAppearance } from '@/lib/appearance'

/** The store is the `appearancechange` event on document (contract T069). */
function subscribeToAppearance(onChange: () => void) {
  document.addEventListener('appearancechange', onChange)
  return () => document.removeEventListener('appearancechange', onChange)
}

/**
 * T071 (US5) + Adham's 2026-12-12/13 rounds: the diegetic studio lamp — a real
 * shaded lamp hanging UNDER the header bar's inline-end edge with a pull-cord
 * you can DRAG. The whole thing is one WAI-ARIA toggle button:
 *
 * - Round 2: the button is absolutely anchored at `top-full` of the sticky
 *   header, so the lamp hangs INTO the room below the bar (its ceiling mount
 *   touches the bar's bottom edge) instead of crowding the control row
 *   against the viewport top. It travels with the sticky bar when scrolled.
 *   Rendered ~53×88px — big enough to read as a lamp, with breathing room.
 * - Pointer drag on the cord knob stretches the cord live (clamped); release
 *   past the tug threshold pulls the switch — exactly like a real pull-chain.
 *   A plain click or keyboard activation toggles too, with the tug spring.
 * - The accessible name is the CONSTANT label, carried as sr-only text +
 *   title (the tiny visible sub-label is gone — round 2 removed the clutter);
 *   only `aria-pressed` changes (WCAG 2.5.3). Pressed state = <html
 *   data-appearance> external store, server snapshot neutral `false`.
 * - The SVG is decoration (aria-hidden) in a `dir="ltr"` wrapper — a hanging
 *   lamp must never mirror in RTL.
 * - Hit area ≥ 44×44 px; focus ring from globals.css. Reduced-motion: the
 *   spring is replaced by an instant state (globals.css gates the classes).
 */
export default function LampSwitch({ label }: { label: string }) {
  const night = useSyncExternalStore(
    subscribeToAppearance,
    () => getAppearance() === 'night',
    () => false,
  )

  const stringLineRef = useRef<SVGLineElement | null>(null)
  const cordRef = useRef<SVGGElement | null>(null)
  const dragState = useRef<{ startY: number; dragged: boolean } | null>(null)
  const suppressNextClickRef = useRef(false)

  useEffect(() => {
    initAppearance()
  }, [])

  const fire = useCallback(() => {
    setAppearance(getAppearance() === 'night' ? 'day' : 'night', 'user')
  }, [])

  const springBack = useCallback(() => {
    const cord = cordRef.current
    if (cord) {
      cord.style.transition = 'transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1)'
      cord.style.transform = 'scaleY(1)'
    }
  }, [])

  const triggerSwitch = useCallback(() => {
    const line = stringLineRef.current
    if (line) {
      line.classList.remove('lamp-tug')
      void line.getBoundingClientRect()
      line.classList.add('lamp-tug')
    }
    fire()
  }, [fire])

  const handleClick = useCallback(() => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false
      return
    }
    triggerSwitch()
  }, [triggerSwitch])

  const onPointerDown = useCallback((event: React.PointerEvent) => {
    dragState.current = { startY: event.clientY, dragged: false }
    ;(event.target as Element).setPointerCapture?.(event.pointerId)
  }, [])

  const onPointerMove = useCallback((event: React.PointerEvent) => {
    const state = dragState.current
    const cord = cordRef.current
    if (!state || !cord) return
    // Pull distance, clamped: the cord stretches up to 26px, never compresses.
    const pull = Math.max(0, Math.min(event.clientY - state.startY, 26))
    if (pull > 2) state.dragged = true
    cord.style.transition = 'none'
    cord.style.transform = `scaleY(${1 + pull / 40})`
  }, [])

  const onPointerUp = useCallback(() => {
    const state = dragState.current
    dragState.current = null
    springBack()
    if (state?.dragged) {
      // Suppress the browser's trailing click event when pointerup lands inside the button.
      suppressNextClickRef.current = true
      setTimeout(() => {
        suppressNextClickRef.current = false
      }, 0)
      triggerSwitch()
    }
  }, [springBack, triggerSwitch])

  return (
    <button
      type="button"
      aria-pressed={night}
      onClick={handleClick}
      /* logical-css-ignore: hanging below the bar at the inline-end edge — `end` is logical, kept on one line for the checker */
      className="lamp-switch group absolute end-8 top-full z-10 inline-flex min-h-11 min-w-11 flex-col items-center justify-start rounded-md max-sm:end-4"
      title={label}
    >
      {/* direction is forced to ltr: the lamp must never mirror in RTL */}
      <span dir="ltr" className="inline-flex">
        <svg
          aria-hidden="true"
          focusable="false"
          width="46"
          height="76"
          viewBox="0 0 46 76"
          shapeRendering="geometricPrecision"
          className="h-[88px] w-[53px] cursor-grab touch-none select-none active:cursor-grabbing max-sm:h-[74px] max-sm:w-[45px]"
        >
          {/* Ceiling mount */}
          <rect x="17" y="0" width="12" height="5" rx="2" className="fill-brown stroke-ink-line" strokeWidth="1.6" />
          {/* The shade — tilts warm when the lamp is on (night) */}
          <g className="lamp-shade">
            <path
              d="M8 22 L38 22 L32 8 L14 8 Z"
              strokeLinejoin="round"
              strokeWidth="2.4"
              className="fill-khaki stroke-ink-line"
            />
            <path d="M12.5 18 L33.5 18" strokeWidth="1.8" className="stroke-ink-line" opacity="0.5" />
          </g>
          {/* Bulb + glow (glow opacity follows the mood via globals.css) */}
          <circle cx="23" cy="26" r="5.4" strokeWidth="2" className="lamp-bulb fill-lamp stroke-ink-line" />
          {/* The pull-cord group — the drag target scales this from the top */}
          <g
            ref={cordRef}
            style={{ transformOrigin: '23px 24px', transform: 'scaleY(1)' }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <line
              ref={stringLineRef}
              x1="37"
              y1="20"
              x2="37"
              y2="58"
              strokeWidth="2"
              className="lamp-string-line stroke-muted"
              onAnimationEnd={(event) => {
                if (event.animationName === 'lamp-tug') event.currentTarget.classList.remove('lamp-tug')
              }}
            />
            {/* The knob — fatter for the grab, khaki wood bead */}
            <circle cx="37" cy="63" r="6.4" strokeWidth="2.2" className="fill-khaki stroke-brown" />
            <circle cx="37" cy="70.5" r="3.4" strokeWidth="1.8" className="fill-lamp stroke-brown" />
          </g>
        </svg>
      </span>
      <span className="sr-only">{label}</span>
    </button>
  )
}
