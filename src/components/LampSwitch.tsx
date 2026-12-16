'use client'

import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'

import { getAppearance, initAppearance, setAppearance } from '@/lib/appearance'

function subscribeToAppearance(onChange: () => void) {
  document.addEventListener('appearancechange', onChange)
  return () => document.removeEventListener('appearancechange', onChange)
}

/**
 * In-bar illustrated studio lamp toggle (`44×44` touch target inside the
 * floating navbar, never dangling below the bar). Pulls subtly on toggle and
 * glows warm amber in Lamp-on night mode while keeping its accessible name
 * constant (`Lamp` / `اللمبة`, `aria-pressed={night}`). Always `dir="ltr"`
 * inside the icon wrapper so the lamp never mirrors in Arabic RTL.
 */
export default function LampSwitch({ label }: { label: string }) {
  const night = useSyncExternalStore(
    subscribeToAppearance,
    () => getAppearance() === 'night',
    () => false,
  )

  const shadeRef = useRef<SVGGElement | null>(null)

  useEffect(() => {
    initAppearance()
  }, [])

  const handleToggle = useCallback(() => {
    const shade = shadeRef.current
    if (shade) {
      shade.classList.remove('lamp-tug')
      void shade.getBoundingClientRect()
      shade.classList.add('lamp-tug')
    }
    setAppearance(getAppearance() === 'night' ? 'day' : 'night', 'user')
  }, [])

  return (
    <button
      type="button"
      aria-pressed={night}
      onClick={handleToggle}
      title={label}
      className="lamp-switch studio-nav-icon-btn group relative inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full"
    >
      <span dir="ltr" aria-hidden="true" className="relative inline-flex items-center justify-center">
        {/* Soft amber glow halo inside the bar when lit */}
        <span
          className="lamp-bulb-halo pointer-events-none absolute -inset-1.5 rounded-full transition-opacity duration-300"
          style={{
            opacity: night ? 0.68 : 0,
            background:
              'radial-gradient(circle, color-mix(in srgb, var(--lamp) 55%, transparent) 0%, transparent 72%)',
          }}
        />
        <svg
          focusable="false"
          width="24"
          height="24"
          viewBox="0 0 28 28"
          shapeRendering="geometricPrecision"
          className="relative block select-none overflow-visible"
        >
          {/* Cord / stem */}
          <line x1="14" y1="2" x2="14" y2="7" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
          <g
            ref={shadeRef}
            className="lamp-string-line"
            onAnimationEnd={(event) => {
              if (event.animationName === 'lamp-tug') event.currentTarget.classList.remove('lamp-tug')
            }}
          >
            {/* Warm glow ray wedge visible at night */}
            <path
              d="M8.5 16.5 L4.5 25.5 H23.5 L19.5 16.5 Z"
              fill="var(--lamp)"
              style={{ opacity: night ? 0.28 : 0, transition: 'opacity 280ms ease' }}
            />
            {/* Hand-inked lamp shade */}
            <path
              d="M6.5 16.5 H21.5 L18.5 7.5 H9.5 Z"
              fill={night ? 'var(--lamp)' : 'var(--khaki)'}
              stroke="var(--ink)"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Bulb bead */}
            <circle
              cx="14"
              cy="19"
              r="3.2"
              className="lamp-bulb"
              fill={night ? '#ffe59e' : 'var(--surface)'}
              stroke="var(--ink)"
              strokeWidth="1.5"
            />
            {/* Short tiny pull bead right beside shade */}
            <line x1="20.5" y1="16" x2="20.5" y2="21.5" stroke="var(--ink)" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="20.5" cy="23" r="1.8" fill="var(--khaki)" stroke="var(--ink)" strokeWidth="1.3" />
          </g>
        </svg>
      </span>
      <span className="sr-only">{label}</span>
    </button>
  )
}
