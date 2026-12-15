'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { getAppearance } from '@/lib/appearance'
import {
  readStoredMascotResting,
  resolveMascotRuntimeMode,
  subscribeMascotResting,
  writeStoredMascotResting,
} from '@/lib/mascot/mascot-store'
import type { MascotMood, MascotSeason } from '@/lib/mascot/rig'
import { motionEnvironment, resolveMotionGate, type MotionGate } from '@/lib/motion-gating'

import MascotStaticPortrait from './MascotStaticPortrait'
import MascotToggle from './MascotToggle'

const MascotCanvasIsland = dynamic(() => import('./MascotCanvasIsland'), { ssr: false })

type MascotRuntimeLoaderProps = {
  initialSeason: MascotSeason
  restLabel: string
  callLabel: string
}

function subscribeMotionGate(onChange: () => void) {
  let initialized = false
  const unsub = motionEnvironment().subscribe(() => {
    if (initialized) onChange()
  })
  initialized = true
  return unsub
}

function getMotionGateSnapshot(): MotionGate {
  return resolveMotionGate(motionEnvironment().read())
}

function subscribeMood(onChange: () => void) {
  document.addEventListener('appearancechange', onChange)
  return () => document.removeEventListener('appearancechange', onChange)
}

function getMoodSnapshot(): MascotMood {
  return getAppearance() === 'night' ? 'night' : 'day'
}

function subscribeCompact(onChange: () => void) {
  window.addEventListener('resize', onChange, { passive: true })
  return () => window.removeEventListener('resize', onChange)
}

function getCompactSnapshot(): boolean {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  return window.innerWidth < 1024 || coarse
}

/**
 * Progressive-enhancement client controller for Feature 006:
 * - Defers heavy canvas/rig dynamic import strictly past window `load` + idle.
 * - Obeys `MotionGate` (`prefers-reduced-motion`, `saveData`, ambient pause, hidden)
 *   plus persisted `localStorage['mascot:v1'].resting`.
 */
export default function MascotRuntimeLoader({
  initialSeason,
  restLabel,
  callLabel,
}: MascotRuntimeLoaderProps) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const resting = useSyncExternalStore(
    subscribeMascotResting,
    readStoredMascotResting,
    () => false,
  )
  const gate = useSyncExternalStore<MotionGate>(
    subscribeMotionGate,
    getMotionGateSnapshot,
    () => 'static',
  )
  const mood = useSyncExternalStore<MascotMood>(subscribeMood, getMoodSnapshot, () => 'day')
  const compact = useSyncExternalStore(subscribeCompact, getCompactSnapshot, () => false)
  const [readyAfterIdle, setReadyAfterIdle] = useState(false)

  useEffect(() => {
    let idleHandle: number | null = null
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null
    const boot = () => setReadyAfterIdle(true)

    const scheduleIdle = () => {
      if (typeof window.requestIdleCallback === 'function') {
        idleHandle = window.requestIdleCallback(boot, { timeout: 600 })
      } else {
        fallbackTimer = setTimeout(boot, 80)
      }
    }

    if (document.readyState === 'complete') {
      scheduleIdle()
    } else {
      window.addEventListener('load', scheduleIdle, { once: true })
    }

    return () => {
      window.removeEventListener('load', scheduleIdle)
      if (idleHandle !== null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleHandle)
      }
      if (fallbackTimer !== null) clearTimeout(fallbackTimer)
    }
  }, [])

  if (!readyAfterIdle) return null

  const mode = resolveMascotRuntimeMode(resting, gate)

  return (
    <>
      <div
        id="mascot-stage"
        ref={stageRef}
        data-mascot-stage
        data-mascot-mode={mode}
        data-mascot-mood={mood}
        data-mascot-season={initialSeason}
        data-mascot-sunglasses={mood === 'night' ? 'clipped' : 'worn'}
        data-mascot-perch={mode === 'static' ? 'dock' : undefined}
        data-mascot-frame-ms={mode === 'static' ? '0' : undefined}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20"
      >
        {mode === 'active' ? (
          <MascotCanvasIsland stageRef={stageRef} initialSeason={initialSeason} />
        ) : null}
        {mode === 'static' ? (
          <div className="fixed bottom-4 end-4">
            <MascotStaticPortrait mood={mood} season={initialSeason} compact={compact} />
          </div>
        ) : null}
      </div>

      <MascotToggle
        resting={resting}
        onToggle={() => writeStoredMascotResting(!readStoredMascotResting())}
        restLabel={restLabel}
        callLabel={callLabel}
      />
    </>
  )
}
