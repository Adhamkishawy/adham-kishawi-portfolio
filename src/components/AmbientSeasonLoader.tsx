'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'

import { readAmbientEnvironment } from '@/lib/ambient-effects'
import { isAmbientSuppressedByEnvironment, type AmbientEffectsLevel, type SeasonId } from '@/lib/seasons'

// Zero particle code in the critical bundle (constitution VI, research.md §5):
// the canvas chunk is only fetched once the page went idle AND the runtime
// checks passed. `ssr: false` keeps even the import out of the server render.
const AmbientSeasonCanvas = dynamic(() => import('./AmbientSeasonCanvas'), {
  ssr: false,
})

type AmbientSeasonLoaderProps = {
  season: SeasonId
  ambientEffects: AmbientEffectsLevel
}

/**
 * T032 (US3): the idle-deferred wrapper around the ambient canvas.
 *
 * Dashboard `'off'`, OS reduced-motion, `saveData` or `hardwareConcurrency
 * <= 2` never even fetch the chunk (data-model.md §5). Everything else waits
 * for `requestIdleCallback` (with a timeout, so busy browsers still get the
 * particles) — `setTimeout` is the fallback where the idle API is missing.
 */
export default function AmbientSeasonLoader({ season, ambientEffects }: AmbientSeasonLoaderProps) {
  const [idle, setIdle] = useState(false)

  useEffect(() => {
    if (isAmbientSuppressedByEnvironment(readAmbientEnvironment(ambientEffects))) {
      return
    }

    let cancelIdle: () => void
    const scheduleIdle = (): void => {
      if (typeof window.requestIdleCallback === 'function') {
        const handle = window.requestIdleCallback(() => setIdle(true), { timeout: 3_000 })
        cancelIdle = () => window.cancelIdleCallback(handle)
      } else {
        const handle = window.setTimeout(() => setIdle(true), 1_500)
        cancelIdle = () => window.clearTimeout(handle)
      }
    }

    // The particles are pure decoration, so they never even FETCH while the
    // document is still loading: `requestIdleCallback` fires in any network
    // wait, which put the canvas chunk inside the page's load window (and,
    // under Lighthouse's throttled-CPU trace, merged its React commit with
    // hydration into a single long task). Scheduling only after the `load`
    // event keeps the fetch, the commit and the field boot strictly
    // post-loading — the decoration arrives once the page itself is done.
    if (document.readyState === 'complete') {
      scheduleIdle()
    } else {
      window.addEventListener('load', scheduleIdle, { once: true })
      cancelIdle = () => window.removeEventListener('load', scheduleIdle)
    }
    return () => cancelIdle()
  }, [ambientEffects])

  if (ambientEffects === 'off' || !idle) return null

  return <AmbientSeasonCanvas season={season} ambientEffects={ambientEffects} />
}
