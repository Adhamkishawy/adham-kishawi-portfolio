'use client'

import { useEffect, useRef } from 'react'

import {
  readStoredAmbientPaused,
  readAmbientEnvironment,
  type AmbientEffectsChangeDetail,
} from '@/lib/ambient-effects'
import { getAppearance } from '@/lib/appearance'
import {
  clampDpr,
  createOffscreenMotifSprites,
  createParticleState,
  drawParticles,
  resizeParticleState,
  stepParticles,
  type AmbientParticleState,
  type MotifSprite,
} from '@/lib/particles-engine'
import {
  getSeasonPreset,
  isAmbientSuppressedByEnvironment,
  shouldRunAmbientParticles,
  type AmbientEffectsLevel,
  type SeasonId,
} from '@/lib/seasons'

type AmbientSeasonCanvasProps = {
  season: SeasonId
  ambientEffects: AmbientEffectsLevel
}

/**
 * T031 (US3): the fixed, full-viewport seasonal particle layer.
 *
 * - Pure decoration: `aria-hidden`, `pointer-events-none`, hidden in print
 *   (globals.css + `print-hidden`), and never above interactive content for
 *   input events. The canvas sits at `z-10` so the soft inks drift over the
 *   page without intercepting clicks, keyboard focus or reading.
 * - One rAF loop, paused (and cleared — paused means nothing frozen mid-drift)
 *   on `visibilitychange`, IntersectionObserver off-screen, a live
 *   `prefers-reduced-motion` flip, or the visitor's `'ambienteffectschange'`
 *   pause. Motif inks refresh on `'appearancechange'` without restarting the
 *   simulation (Daylight ↔ Lamp-on sprite swap only).
 * - All drawing runs in CSS px over a single DPR transform (capped at 2) so
 *   the math stays viewport-shaped; `stepParticles` clamps delta itself.
 */
export default function AmbientSeasonCanvas({ season, ambientEffects }: AmbientSeasonCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const environment = readAmbientEnvironment(ambientEffects)

    // The loader gates on the same matrix; re-checked here in case conditions
    // changed while the deferred chunk was loading (defense in depth, §5).
    if (isAmbientSuppressedByEnvironment(environment)) return

    const preset = getSeasonPreset(season)
    const readDpr = () => (window.innerWidth < 768 ? 1 : clampDpr(window.devicePixelRatio || 1))
    let dpr = readDpr()
    const hasStreetSnow = Boolean(document.querySelector('[data-scene-snow]'))
    let waitForHomeScroll = hasStreetSnow && window.innerWidth < 768 && window.scrollY < 40
    // The field is built PROGRESSIVELY inside the rAF loop, not in this
    // effect body: sprite pre-rendering + particle state + the full-viewport
    // (DPR-capped) buffer allocation all used to run synchronously inside the
    // React commit, which Lighthouse's throttled-CPU trace merged with
    // hydration into one long task (TBT regression over the 200 ms budget).
    // One small piece per frame keeps every boot task far below the 50 ms
    // long-task bar — even at 4× CPU throttle.
    let sprites: MotifSprite[] | null = null
    let state: AmbientParticleState | null = null

    const fitCanvas = (): void => {
      dpr = readDpr()
      canvas.width = Math.max(1, Math.round(window.innerWidth * dpr))
      canvas.height = Math.max(1, Math.round(window.innerHeight * dpr))
      // Drawing happens in CSS px on top of this one transform.
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (state) resizeParticleState(state, window.innerWidth, window.innerHeight)
    }

    let rafId = 0
    let lastTimestamp = 0
    let running = false
    let offScreen = false
    let fadeClearTimer = 0

    const clearCanvas = (): void => {
      if (!state) return
      context.clearRect(0, 0, state.width, state.height)
    }

    const frame = (timestamp: number): void => {
      if (!running) return
      // Boot phases: (1) pre-render the motif sprites, (2) seed the particle
      // state and size the buffer, (3+) the normal step-and-draw loop. Each
      // phase returns before doing the next frame's work.
      if (!sprites) {
        sprites = createOffscreenMotifSprites(preset.particleMotif, getAppearance(), dpr)
        rafId = window.requestAnimationFrame(frame)
        return
      }
      if (!state) {
        state = createParticleState({
          season,
          level: ambientEffects,
          width: window.innerWidth,
          height: window.innerHeight,
          appearance: getAppearance(),
        })
        fitCanvas()
        rafId = window.requestAnimationFrame(frame)
        return
      }
      // On narrow mobile viewports (~30fps) save main-thread & GPU budget.
      if (window.innerWidth < 768 && lastTimestamp !== 0 && timestamp - lastTimestamp < 32) {
        rafId = window.requestAnimationFrame(frame)
        return
      }
      // First frame after every (re)start has no predecessor: assume ~60 fps
      // instead of a giant jump (stepParticles clamps the rest anyway).
      const dtMs = lastTimestamp === 0 ? 16.7 : timestamp - lastTimestamp
      lastTimestamp = timestamp
      stepParticles(state, dtMs)
      drawParticles(context, state, sprites)
      rafId = window.requestAnimationFrame(frame)
    }

    const start = (): void => {
      if (fadeClearTimer) {
        window.clearTimeout(fadeClearTimer)
        fadeClearTimer = 0
      }
      if (running) {
        // Resumed during the fade-out: the loop never stopped, so bring the
        // snow back into view instead of leaving it at opacity 0.
        canvas.style.transition = 'opacity 1400ms ease'
        canvas.style.opacity = '1'
        return
      }
      if (
        waitForHomeScroll ||
        !shouldRunAmbientParticles({
          ...environment,
          prefersReducedMotion: reducedMotionQuery.matches,
          visitorPaused: readStoredAmbientPaused(),
          documentHidden: document.hidden,
          offScreen,
        })
      ) {
        return
      }
      canvas.style.transition = 'opacity 1400ms ease'
      canvas.style.opacity = '1'
      running = true
      lastTimestamp = 0
      rafId = window.requestAnimationFrame(frame)
    }

    const stop = (smoothFade = false): void => {
      if (!running) return
      if (smoothFade && !reducedMotionQuery.matches && !document.hidden) {
        canvas.style.transition = 'opacity 1500ms ease'
        canvas.style.opacity = '0'
        if (fadeClearTimer) window.clearTimeout(fadeClearTimer)
        fadeClearTimer = window.setTimeout(() => {
          fadeClearTimer = 0
          running = false
          window.cancelAnimationFrame(rafId)
          clearCanvas()
        }, 1500)
        return
      }
      if (fadeClearTimer) {
        window.clearTimeout(fadeClearTimer)
        fadeClearTimer = 0
      }
      canvas.style.opacity = '0'
      running = false
      window.cancelAnimationFrame(rafId)
      clearCanvas()
    }

    const onVisibilityChange = (): void => {
      if (document.hidden) stop()
      else start()
    }

    const onReducedMotionChange = (): void => {
      // Stays stopped until the OS preference flips back; the CSS also hides
      // the canvas immediately under reduce (globals.css).
      if (reducedMotionQuery.matches) stop()
      else start()
    }

    const onAmbientEffectsChange = (event: Event): void => {
      const detail = (event as CustomEvent<AmbientEffectsChangeDetail>).detail
      if (detail?.paused) stop(true)
      else start()
    }

    const onAppearanceChange = (): void => {
      // Same simulation, re-inked sprites: the drift never resets on a lamp pull.
      // Before the boot phases complete there is nothing to re-ink — the field
      // will be created with the current appearance anyway.
      if (!state) return
      const appearance = getAppearance()
      state.appearance = appearance
      sprites = createOffscreenMotifSprites(preset.particleMotif, appearance, dpr)
    }

    const onResize = (): void => {
      fitCanvas()
      // Keep a correctly-sized blank layer while paused (a paused canvas must
      // not keep showing a stale frame at the old viewport size).
      if (!running) clearCanvas()
    }

    const intersectionObserver = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1]
      offScreen = entry ? !entry.isIntersecting : false
      if (offScreen) stop()
      else start()
    })
    intersectionObserver.observe(canvas)

    const onHomeScroll = (): void => {
      if (window.scrollY < 40) return
      waitForHomeScroll = false
      window.removeEventListener('scroll', onHomeScroll)
      start()
    }
    if (waitForHomeScroll) {
      window.addEventListener('scroll', onHomeScroll, { passive: true })
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    document.addEventListener('ambienteffectschange', onAmbientEffectsChange)
    document.addEventListener('appearancechange', onAppearanceChange)
    reducedMotionQuery.addEventListener('change', onReducedMotionChange)
    window.addEventListener('resize', onResize)

    start()

    return () => {
      if (fadeClearTimer) window.clearTimeout(fadeClearTimer)
      stop()
      intersectionObserver.disconnect()
      window.removeEventListener('scroll', onHomeScroll)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      document.removeEventListener('ambienteffectschange', onAmbientEffectsChange)
      document.removeEventListener('appearancechange', onAppearanceChange)
      reducedMotionQuery.removeEventListener('change', onReducedMotionChange)
      window.removeEventListener('resize', onResize)
    }
  }, [season, ambientEffects])

  // z-30 (2026-12-18, Adham): in front of the studio painting and the cards (the
  // Home stage sits in a z-10 context that hid the snow), behind the header (z-40).
  return (
    <canvas
      ref={canvasRef}
      data-ambient-canvas
      data-season={season}
      data-density={ambientEffects}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 h-full w-full print-hidden"
    />
  )
}
