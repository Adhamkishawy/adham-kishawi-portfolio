'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useState } from 'react'

import {
  isMobileViewport,
  parsePreference,
  resolveMascotPlan,
  type MascotPreference,
} from '@/lib/mascot/plan'

// Zero mascot code in the critical bundle: the runtime chunk is fetched only
// after the document finished loading, the browser went idle AND the plan gate
// said yes. `ssr: false` keeps even the import out of the server render.
const MascotRuntime = dynamic(() => import('./MascotRuntime'), { ssr: false })

export const PREFERENCE_KEY = 'mascot'
export const DEGRADED_KEY = 'mascot-degraded'

type Props = {
  /** SiteSettings.mascotEnabled */
  enabled: boolean
  /** SiteSettings.mascotOnMobile */
  mobileEnabled: boolean
  dir: 'ltr' | 'rtl'
  restLabel: string
  callLabel: string
  regionLabel: string
}

function readPreference(): MascotPreference {
  try {
    return parsePreference(window.localStorage.getItem(PREFERENCE_KEY))
  } catch {
    return 'active' // storage blocked: default behaviour, nothing persisted
  }
}

function writePreference(value: MascotPreference): void {
  try {
    window.localStorage.setItem(PREFERENCE_KEY, value)
  } catch {
    // blocked storage: the choice still applies for this page view
  }
}

function readDegraded(): boolean {
  try {
    return window.sessionStorage.getItem(DEGRADED_KEY) === '1'
  } catch {
    return false
  }
}

function writeDegraded(): void {
  try {
    window.sessionStorage.setItem(DEGRADED_KEY, '1')
  } catch {
    // storage blocked: degrade still applies for this mount
  }
}

type SaveDataConnection = { saveData?: boolean }

/**
 * Feature 006: the idle-deferred shell around the runtime, plus the always
 * available rest / call control (WCAG 2.2.2). Everything here is progressive
 * enhancement: with scripting off or the data store down nothing renders.
 */
export default function MascotLoader({
  enabled,
  mobileEnabled,
  dir,
  restLabel,
  callLabel,
  regionLabel,
}: Props) {
  const [ready, setReady] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [viewportHeight, setViewportHeight] = useState(900)
  const [preference, setPreference] = useState<MascotPreference>('active')
  const [degraded, setDegraded] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  // Once started the runtime stays mounted so rest → call needs no second load.
  const [started, setStarted] = useState(false)

  useEffect(() => {
    if (!enabled) return

    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncReduced = (): void => setReducedMotion(reducedQuery.matches)
    const syncViewport = (): void => {
      setMobile(isMobileViewport(window.innerWidth))
      setViewportHeight(window.innerHeight)
    }
    syncReduced()
    syncViewport()
    // Reading the persisted choice + session degrade flag once on mount (storage is client-only).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreference(readPreference())
    setDegraded(readDegraded())
    reducedQuery.addEventListener('change', syncReduced)
    window.addEventListener('resize', syncViewport, { passive: true })

    let cancelIdle: () => void = () => {}
    const scheduleIdle = (): void => {
      if (typeof window.requestIdleCallback === 'function') {
        const handle = window.requestIdleCallback(() => setReady(true), { timeout: 3_000 })
        cancelIdle = () => window.cancelIdleCallback(handle)
      } else {
        const handle = window.setTimeout(() => setReady(true), 1_500)
        cancelIdle = () => window.clearTimeout(handle)
      }
    }
    if (document.readyState === 'complete') {
      scheduleIdle()
    } else {
      window.addEventListener('load', scheduleIdle, { once: true })
      cancelIdle = () => window.removeEventListener('load', scheduleIdle)
    }

    return () => {
      cancelIdle()
      reducedQuery.removeEventListener('change', syncReduced)
      window.removeEventListener('resize', syncViewport)
    }
  }, [enabled])

  const planInput = ready
    ? {
        enabled,
        mobileEnabled,
        viewportWidth: mobile ? 0 : 10_000, // only the mobile/desktop split matters here
        viewportHeight,
        prefersReducedMotion: reducedMotion,
        saveData: Boolean(
          (navigator as Navigator & { connection?: SaveDataConnection }).connection?.saveData,
        ),
        hardwareConcurrency: navigator.hardwareConcurrency,
        degraded,
        preference,
      }
    : null
  const plan = planInput ? resolveMascotPlan(planInput) : 'off'
  // What he would be when on the floor, independent of resting: decides which
  // runtime to mount so rest → call never swaps modes.
  const activePlan = planInput ? resolveMascotPlan({ ...planInput, preference: 'active' }) : 'off'

  const active = preference === 'active'
  const shouldMount = activePlan === 'live' || activePlan === 'portrait'

  // Once he has been on the floor the runtime stays mounted, so rest → call
  // needs no second load (set during render: React's derived-state pattern).
  if (shouldMount && active && !started) setStarted(true)

  const onToggle = useCallback(() => {
    const next: MascotPreference = preference === 'active' ? 'rest' : 'active'
    writePreference(next)
    setPreference(next)
  }, [preference])

  const onDegrade = useCallback(() => {
    writeDegraded()
    setDegraded(true)
  }, [])

  if (plan === 'off') return null

  const runtimeMode = activePlan === 'portrait' ? 'portrait' : 'live'

  return (
    <>
      <aside aria-label={regionLabel} className="mascot-control-dock">
        <button
          type="button"
          className="mascot-control"
          data-mascot-control={active ? 'rest' : 'call'}
          onClick={onToggle}
          title={active ? restLabel : callLabel}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" className="mascot-control-icon">
            {active ? (
              <path
                d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M7 11V6a1.5 1.5 0 0 1 3 0v4m0-1V4.5a1.5 1.5 0 0 1 3 0V10m0-.5V6a1.5 1.5 0 0 1 3 0v6.5c0 4-2 6.5-5.5 6.5S6 17 5 14.5L4 12a1.4 1.4 0 0 1 2.4-1.2L7 12"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
          <span className="mascot-control-label">{active ? restLabel : callLabel}</span>
        </button>
      </aside>
      {shouldMount && (active || started) && (
        <MascotRuntime mode={runtimeMode} active={active} dir={dir} onDegrade={onDegrade} />
      )}
    </>
  )
}
