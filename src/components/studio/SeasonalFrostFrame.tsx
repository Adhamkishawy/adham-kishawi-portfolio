'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'

import { readStoredAmbientPaused, subscribeAmbientPaused } from '@/lib/ambient-effects'

const FrostGlass = dynamic(() => import('@/components/ui/fancy-frost-glass'), { ssr: false })
import { motionEnvironment, type MotionGateInput } from '@/lib/motion-gating'
import type { AmbientEffectsLevel, SeasonId } from '@/lib/seasons'
import { cn } from '@/lib/utils'
import { whenQuiet } from '@/lib/when-quiet'

interface SeasonalFrostFrameProps {
  season: SeasonId
  ambientEffects?: AmbientEffectsLevel
  coverage?: number
  blur?: number
  seed?: number
  tint?: string
  sparkle?: number
  /** Adds a crisp sculpted snowdrift cap across the top border in Winter. */
  snowCap?: boolean
  /** Gentle multi-drift wave tailored for wide floating bars (`navbar`). */
  snowCapVariant?: 'card' | 'wide'
  /** Disable WebGL on long overflow items while keeping the snow cap + frozen frame. */
  enableWebgl?: boolean
  className?: string
  children: ReactNode
}

function subscribeAppearance(onStoreChange: () => void): () => void {
  if (typeof document === 'undefined') return () => {}
  document.addEventListener('appearancechange', onStoreChange)
  return () => document.removeEventListener('appearancechange', onStoreChange)
}

function readIsNight(): boolean {
  if (typeof document === 'undefined') return false
  return document.documentElement.dataset.appearance === 'night'
}

/** Crisp sculpted snowdrift mound SVG that accumulates/melts smoothly on top of cards. */
function SnowdriftCap({
  isNight,
  wide = false,
  accumulated,
  instant,
}: {
  isNight: boolean
  wide?: boolean
  accumulated: boolean
  instant: boolean
}) {
  const snowFill = isNight ? '#dceeff' : '#ffffff'
  const snowShade = isNight ? '#8fb4da' : '#b7d7f4'
  const snowStroke = isNight ? '#6e96be' : '#7cb0de'

  const capStyle = {
    opacity: accumulated ? 1 : 0,
    transform: accumulated ? 'scaleY(1)' : 'scaleY(0.05)',
    transformOrigin: 'top center',
    transition: instant
      ? 'none'
      : 'opacity 2000ms cubic-bezier(0.22, 1, 0.36, 1), transform 2300ms cubic-bezier(0.22, 1, 0.36, 1)',
  } as const

  if (wide) {
    return (
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 960 18"
        preserveAspectRatio="none"
        style={capStyle}
        className="pointer-events-none absolute -top-[6px] inset-x-5 z-20 h-[13px] w-[calc(100%-2.5rem)] select-none print-hidden"
      >
        <path
          d="M8 9 C 38 2, 74 3, 108 8 C 148 2, 196 3, 240 8 C 284 3, 336 2, 386 8 C 430 3, 476 2, 522 8 C 568 2, 624 3, 672 8 C 722 2, 774 2, 822 8 C 868 2, 916 3, 952 9 C 948 13, 942 13, 934 12 C 912 13, 888 10, 864 13 C 836 14, 804 11, 776 13 C 742 15, 708 10, 676 13 C 642 14, 608 11, 574 13 C 538 15, 504 11, 468 13 C 432 15, 396 11, 360 13 C 324 14, 286 10, 248 13 C 212 14, 174 11, 138 13 C 102 15, 64 10, 32 13 C 20 13, 12 12, 8 9 Z"
          fill={snowFill}
          stroke={snowStroke}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M32 8 C 62 6, 86 7, 114 9 M284 8 C 324 6, 356 7, 392 9 M566 8 C 608 6, 642 7, 678 9 M818 8 C 858 6, 896 7, 932 9"
          fill="none"
          stroke={snowShade}
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.72"
        />
      </svg>
    )
  }

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 320 22"
      preserveAspectRatio="none"
      style={capStyle}
      className="pointer-events-none absolute -top-[7px] inset-x-1.5 z-20 h-[16px] w-[calc(100%-0.75rem)] select-none print-hidden"
    >
      <path
        d="M4 11 C 18 3, 42 4, 62 9 C 86 2, 118 2, 146 8 C 174 3, 212 3, 240 9 C 266 3, 296 3, 316 11 C 314 14, 310 15, 307 18 C 304 14, 298 12, 286 13 C 272 14, 260 11, 245 14 C 232 16, 224 12, 210 13 C 194 14, 180 11, 166 14 C 154 17, 148 12, 134 12 C 118 13, 102 11, 88 15 C 76 18, 70 12, 54 13 C 38 14, 24 12, 14 17 C 11 13, 7 13, 4 11 Z"
        fill={snowFill}
        stroke={snowStroke}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M12 10 C 32 7, 46 8, 60 11 M102 8 C 122 6, 136 8, 152 10 M196 9 C 218 7, 232 9, 250 11 M272 9 C 288 7, 302 8, 311 11"
        fill="none"
        stroke={snowShade}
        strokeWidth="1.35"
        strokeLinecap="round"
        opacity="0.72"
      />
    </svg>
  )
}

/**
 * Wraps hero stages, floating nav, and cards with interactive FrostGlass ice
 * crystals and optional accumulated SnowdriftCap ONLY when Winter snow mode is
 * enabled (neither `'off'` nor visitor-paused via AmbientEffectsToggle).
 * Accumulates smoothly when activated and melts/fades out gently when turned off.
 */
export default function SeasonalFrostFrame({
  season,
  ambientEffects = 'subtle',
  coverage = 0.36,
  blur = 1.8,
  seed = 7,
  tint,
  sparkle = 0.48,
  snowCap = false,
  snowCapVariant = 'card',
  enableWebgl = true,
  className,
  children,
}: SeasonalFrostFrameProps) {
  // Only OS reduced-motion / saveData forces instant transitions — visitor-pausing
  // the weather dial uses smooth 2.2s crystal & snow melt instead of snapping off.
  const [envSuppressed, setEnvSuppressed] = useState(true)
  const [mounted, setMounted] = useState(false)
  const [isCompactViewport, setIsCompactViewport] = useState(false)
  const isNight = useSyncExternalStore(subscribeAppearance, readIsNight, () => false)
  const ambientPaused = useSyncExternalStore(
    subscribeAmbientPaused,
    readStoredAmbientPaused,
    () => true, // avoid flash of snow before checking stored preference
  )

  const winterEnabled = season === 'winter' && ambientEffects !== 'off'
  const snowActive = winterEnabled && !ambientPaused && mounted

  useEffect(() => {
    if (!winterEnabled) return
    const env = motionEnvironment()
    const isSuppressed = (input: MotionGateInput) =>
      input.prefersReducedMotion || input.saveData || input.hidden
    const coarseMq = window.matchMedia('(pointer: coarse)')
    const narrowMq = window.matchMedia('(max-width: 1023px)')
    const updateCompact = () => setIsCompactViewport(coarseMq.matches || narrowMq.matches)
    queueMicrotask(() => {
      setEnvSuppressed(isSuppressed(env.read()))
      updateCompact()
    })
    coarseMq.addEventListener('change', updateCompact)
    narrowMq.addEventListener('change', updateCompact)
    // The ice starts to grow when the page is done loading, not during it.
    const cancelStart = whenQuiet(() => setMounted(true))
    const unsubscribe = env.subscribe((_gate, input) => setEnvSuppressed(isSuppressed(input)))
    return () => {
      cancelStart()
      unsubscribe()
      coarseMq.removeEventListener('change', updateCompact)
      narrowMq.removeEventListener('change', updateCompact)
    }
  }, [winterEnabled])

  if (!winterEnabled) {
    return <div className={className}>{children}</div>
  }

  const isStatic = envSuppressed

  if (!enableWebgl || isCompactViewport) {
    return (
      <div className={cn('relative', snowCap && 'pt-0.5', className)} data-frost-active={snowActive ? 'winter' : undefined}>
        {snowCap ? (
          <SnowdriftCap
            isNight={isNight}
            wide={snowCapVariant === 'wide'}
            accumulated={snowActive}
            instant={isStatic}
          />
        ) : null}
        {children}
      </div>
    )
  }

  const surfaceMode = isNight ? 'dark' : 'light'
  const resolvedTint = tint ?? (isNight ? '#cfe6ff' : '#4a98dc')

  return (
    <div className={cn('relative', snowCap && 'pt-0.5', className)}>
      {snowCap ? (
        <SnowdriftCap
          isNight={isNight}
          wide={snowCapVariant === 'wide'}
          accumulated={snowActive}
          instant={isStatic}
        />
      ) : null}
      <FrostGlass
        coverage={coverage}
        blur={blur}
        seed={seed}
        tint={resolvedTint}
        surfaceMode={surfaceMode}
        frostActive={snowActive}
        sparkle={!snowActive || isStatic ? 0 : sparkle}
        melt={snowActive && !isStatic}
        growth={isStatic ? 0 : 2.2}
        reducedMotion={isStatic}
        className="h-full w-full rounded-[inherit]"
        data-frost-active={snowActive ? 'winter' : undefined}
      >
        {children}
      </FrostGlass>
    </div>
  )
}
