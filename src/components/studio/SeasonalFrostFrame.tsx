'use client'

import { useEffect, useState, type ReactNode } from 'react'

import FrostGlass from '@/components/ui/fancy-frost-glass'
import { motionEnvironment, resolveMotionGate, type MotionGate } from '@/lib/motion-gating'
import type { AmbientEffectsLevel, SeasonId } from '@/lib/seasons'

interface SeasonalFrostFrameProps {
  season: SeasonId
  ambientEffects?: AmbientEffectsLevel
  coverage?: number
  blur?: number
  seed?: number
  tint?: string
  sparkle?: number
  className?: string
  children: ReactNode
}

/**
 * Wraps studio illustrations and project card artwork with interactive FrostGlass
 * ice crystals during the `winter` season when ambient effects are enabled.
 * Honors `MotionGate` (reduced motion, save-data, hidden tab, ambient pause).
 */
export default function SeasonalFrostFrame({
  season,
  ambientEffects = 'subtle',
  coverage = 0.3,
  blur = 2,
  seed = 7,
  tint = '#cfe6ff',
  sparkle = 0.42,
  className,
  children,
}: SeasonalFrostFrameProps) {
  const [gate, setGate] = useState<MotionGate>('static')

  const enabled = season === 'winter' && ambientEffects !== 'off'

  useEffect(() => {
    if (!enabled) return
    const env = motionEnvironment()
    queueMicrotask(() => {
      setGate(resolveMotionGate(env.read()))
    })
    return env.subscribe((next) => setGate(next))
  }, [enabled])

  if (!enabled) {
    return <div className={className}>{children}</div>
  }

  const isStatic = gate === 'static'

  return (
    <FrostGlass
      coverage={coverage}
      blur={blur}
      seed={seed}
      tint={tint}
      sparkle={isStatic ? 0 : sparkle}
      melt={!isStatic}
      growth={isStatic ? 0 : 2.0}
      reducedMotion={isStatic}
      className={className}
      data-frost-active="winter"
    >
      {children}
    </FrostGlass>
  )
}
