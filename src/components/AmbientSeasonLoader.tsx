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

    let cancel: () => void
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(() => setIdle(true), { timeout: 3_000 })
      cancel = () => window.cancelIdleCallback(handle)
    } else {
      const handle = window.setTimeout(() => setIdle(true), 1_500)
      cancel = () => window.clearTimeout(handle)
    }
    return cancel
  }, [ambientEffects])

  if (ambientEffects === 'off' || !idle) return null

  return <AmbientSeasonCanvas season={season} ambientEffects={ambientEffects} />
}
