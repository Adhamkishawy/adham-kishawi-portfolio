'use client'

import { useEffect, useRef, useState } from 'react'

import { motionEnvironment } from '@/lib/motion-gating'
import {
  markIntroNever,
  markIntroSeen,
  readIntroNever,
  readIntroSeen,
  shouldPlayIntro,
} from '@/lib/studio-intro'

type StudioIntroProps = {
  /** home.intro.welcome / .skip, passed by the server page — no client
   *  namespace crosses the RSC boundary for this island (FR-007 budget). */
  welcome: string
  skip: string
}

/**
 * T022 (US3, data-model.md §2 IntroState): the first-visit studio welcome.
 *
 * - Plays ONLY on the Home page (mounted in its page.tsx), at most once per
 *   tab session (`studio-intro-seen` is set the moment it starts — a skipped
 *   intro still counts), never after an explicit skip (`studio-intro-never`,
 *   set by the skip button and Escape only), never under a 'static'
 *   MotionGate, and only after the H1 has painted (FR-012: the headline is
 *   always the first-paint element; the intro never precedes it).
 * - Total ≤ 2.5 s (2.2 s of CSS choreography + slack). The veil is
 *   `pointer-events: none` — the page underneath stays fully interactive
 *   for the whole intro; only the skip pill is clickable.
 * - Skipping routes: the pill button, Escape, and any navigation (unmount).
 *
 * Deviation from contracts/motion-layer.md §1 (noted 2026-12-13): the intro
 * timeline is CSS keyframes in this island, not a GSAP timeline inside
 * StudioMotionLoader. The loader boots after load+idle — far too late for a
 * welcome that must follow the H1's first paint — and a one-shot CSS fade
 * needs no runtime at all. It stays inside the SAME gating system (§2):
 * the gate is consulted before start, and the reduced-motion branch of the
 * CSS zeroes the choreography as a second belt.
 */
export default function StudioIntro({ welcome, skip }: StudioIntroProps) {
  const [playing, setPlaying] = useState(false)
  const timers = useRef<{ raf1: number; raf2: number; timeout: number | undefined }>({
    raf1: 0,
    raf2: 0,
    timeout: undefined,
  })

  useEffect(() => {
    const env = motionEnvironment()
    const input = env.read()

    if (
      !shouldPlayIntro({
        seen: readIntroSeen(),
        neverAgain: readIntroNever(),
        gate:
          input.prefersReducedMotion || input.saveData || input.ambientPaused || input.hidden
            ? 'static'
            : 'full',
      })
    ) {
      return
    }

    // FR-012: start only after the headline's first paint — the H1 must exist
    // and two rAFs must have produced a frame containing it.
    const h1 = document.querySelector('h1')
    if (!h1) return

    timers.current.raf1 = window.requestAnimationFrame(() => {
      timers.current.raf2 = window.requestAnimationFrame(() => {
        // Re-check: the gate may have flipped while waiting for paint.
        const now = env.read()
        if (now.prefersReducedMotion || now.saveData || now.ambientPaused || now.hidden) return
        markIntroSeen()
        setPlaying(true)
        timers.current.timeout = window.setTimeout(() => setPlaying(false), 2300)
      })
    })

    return () => {
      cancelAnimationFrame(timers.current.raf1)
      cancelAnimationFrame(timers.current.raf2)
      if (timers.current.timeout !== undefined) window.clearTimeout(timers.current.timeout)
    }
  }, [])

  // Escape skips (an explicit visitor skip — honors never-again).
  useEffect(() => {
    if (!playing) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        markIntroNever()
        setPlaying(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [playing])

  if (!playing) return null

  return (
    <div className="studio-intro" data-intro-overlay="">
      <p className="studio-intro-welcome font-[family-name:var(--font-display)]">{welcome}</p>
      <button
        type="button"
        className="studio-intro-skip studio-pill font-medium text-ink"
        onClick={() => {
          markIntroNever()
          setPlaying(false)
        }}
      >
        {skip}
      </button>
    </div>
  )
}
