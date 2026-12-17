'use client'

import { useEffect, useRef } from 'react'

import { getAppearance } from '@/lib/appearance'
import {
  createActor,
  skipToStanding,
  startEntrance,
  startLeaving,
  startYawn,
  stepActor,
  type ActorState,
} from '@/lib/mascot/actor'
import {
  CANVAS_UNITS,
  ORIGIN,
  drawFigure,
  loadArtOverrides,
  type ArtOverrides,
} from '@/lib/mascot/draw'
import { createPerchRegistry, setActivePerchRegistry } from '@/lib/mascot/perches'
import { resolveAvoidance, scrollTargetX, type Avoidance } from '@/lib/mascot/plan'
import { FIGURE_WIDTH, NEUTRAL_INPUT, solvePose } from '@/lib/mascot/rig'

export const SESSION_ENTERED = 'mascot-entered'
export const SESSION_YAWNED = 'mascot-yawned'

type Props = {
  /** 'live' = walking rig; 'portrait' = one still frame, no loop. */
  mode: 'live' | 'portrait'
  /** false = at rest (leaves / hides), true = on the studio floor. */
  active: boolean
  dir: 'ltr' | 'rtl'
  /** Called once when sustained over-budget frames say: fall back to the portrait. */
  onDegrade: () => void
}

const FRAME_BUDGET_MS = 4
const SAMPLE_FRAMES = 180
const WARMUP_FRAMES = 60
/** Base margin on the reading-start side of the mascot track. */
const START_MARGIN = 16

function controlClearance(viewportWidth: number): number {
  const el = document.querySelector('[data-mascot-control]')
  const width = el ? el.getBoundingClientRect().width : 0
  const fallback = viewportWidth < 640 ? 64 : 184
  return Math.ceil((width > 0 ? width : fallback) + 24)
}

function readSession(key: string): boolean {
  try {
    return window.sessionStorage.getItem(key) === '1'
  } catch {
    return false
  }
}
function writeSession(key: string): void {
  try {
    window.sessionStorage.setItem(key, '1')
  } catch {
    // storage blocked: the once-per-visit rule simply cannot be remembered
  }
}

function figureScale(viewportHeight: number): number {
  return Math.min(0.9, Math.max(0.5, viewportHeight / 760))
}

export default function MascotRuntime({ mode, active, dir, onDegrade }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  // Latest props for the long-lived loop without re-running the effect.
  const activeRef = useRef(active)
  const onDegradeRef = useRef(onDegrade)
  const apiRef = useRef<{ setActive: (next: boolean) => void } | null>(null)

  useEffect(() => {
    activeRef.current = active
    onDegradeRef.current = onDegrade
    apiRef.current?.setActive(active)
  }, [active, onDegrade])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const portrait = mode === 'portrait'
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const startSide: 1 | -1 = dir === 'rtl' ? 1 : -1

    let overrides: ArtOverrides = {}
    let cancelled = false
    let scale = figureScale(window.innerHeight)
    let bodyWidth = FIGURE_WIDTH * scale
    let bodyOffset = (ORIGIN.x - FIGURE_WIDTH / 2) * scale // canvas-left → body-left
    let viewportWidth = window.innerWidth
    let viewportHeight = window.innerHeight
    let minX = START_MARGIN
    let maxX = Math.max(minX, viewportWidth - bodyWidth - START_MARGIN)
    let scrollX = minX
    let avoidance: Avoidance = { kind: 'none' }
    let focusedEl: Element | null = null
    let night = getAppearance() === 'night'
    let cursor: { x: number; y: number; at: number } | null = null
    let look = { x: 0, y: 0 }
    let fade = 0
    let actor: ActorState = createActor()
    let raf = 0
    let last = 0
    let frames = 0
    let scriptMs = 0
    let degraded = false
    let lastTransform = ''
    let lastScrollAt = 0

    const sizeCanvas = (): void => {
      scale = portrait ? 0.62 : figureScale(viewportHeight)
      bodyWidth = FIGURE_WIDTH * scale
      bodyOffset = (ORIGIN.x - FIGURE_WIDTH / 2) * scale
      const cssWidth = CANVAS_UNITS.width * scale
      const cssHeight = CANVAS_UNITS.height * scale
      canvas.style.width = `${cssWidth}px`
      canvas.style.height = `${cssHeight}px`
      canvas.width = Math.ceil(cssWidth * dpr)
      canvas.height = Math.ceil(cssHeight * dpr)
      const clearance = controlClearance(viewportWidth)
      if (dir === 'rtl') {
        minX = Math.min(clearance, Math.max(START_MARGIN, viewportWidth - bodyWidth - START_MARGIN))
        maxX = Math.max(minX, viewportWidth - bodyWidth - START_MARGIN)
      } else {
        minX = START_MARGIN
        maxX = Math.max(minX, viewportWidth - bodyWidth - clearance)
      }
    }

    const stepInput = () => ({
      targetX: avoidance.kind === 'move' ? avoidance.x : scrollX,
      minX,
      maxX,
      night,
      startSide,
      figureWidth: bodyWidth,
      viewportWidth,
      random: Math.random(),
    })

    const computeScrollTarget = (): void => {
      scrollX = scrollTargetX({
        scrollY: window.scrollY,
        scrollHeight: document.documentElement.scrollHeight,
        viewportHeight,
        dir,
        minX,
        maxX,
      })
    }

    const computeAvoidance = (): void => {
      if (!focusedEl || !focusedEl.isConnected) {
        avoidance = { kind: 'none' }
        return
      }
      const r = focusedEl.getBoundingClientRect()
      avoidance = resolveAvoidance({
        element: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
        figureWidth: bodyWidth,
        figureHeight: CANVAS_UNITS.height * scale,
        viewportHeight,
        currentX: scrollX,
        minX,
        maxX,
      })
    }

    const draw = (poseInput: typeof NEUTRAL_INPUT, facing: 1 | -1, alpha: number): void => {
      drawFigure(ctx, solvePose(poseInput), {
        scale: scale * dpr,
        facing,
        rim: night ? 1 : 0,
        alpha,
        overrides,
      })
    }

    const drawPortrait = (): void => {
      // Never mirror the illustration in RTL (Constitution II / FR-013);
      // CSS placement puts the portrait on the appropriate side of the screen.
      draw({ ...NEUTRAL_INPUT, glassesOn: night ? 0 : 1, mug: night ? 1 : 0 }, 1, 1)
    }

    const place = (): void => {
      if (portrait) return
      const x = Math.round((actor.x - bodyOffset) * 10) / 10
      const transform = `translate3d(${x}px,0,0)`
      if (transform !== lastTransform) {
        canvas.style.transform = transform
        lastTransform = transform
      }
    }

    const tick = (now: number): void => {
      raf = 0
      const started = performance.now()
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now

      actor = stepActor(actor, stepInput(), dt)

      // Fade out only when no spot on the track is clear of the focused element.
      const wantedAlpha = avoidance.kind === 'hide' ? 0 : 1
      fade += Math.sign(wantedAlpha - fade) * Math.min(Math.abs(wantedAlpha - fade), dt * 5)

      // Look at the cursor only while standing still and recently moved.
      const lookTarget = { x: 0, y: 0 }
      if (cursor && now - cursor.at < 4000 && actor.walk < 0.25 && now - lastScrollAt > 600) {
        const headX = actor.x - bodyOffset + ORIGIN.x * scale
        const headY = viewportHeight - (CANVAS_UNITS.height - 36) * scale
        lookTarget.x = Math.max(-1, Math.min(1, ((cursor.x - headX) / 320) * actor.facing))
        lookTarget.y = Math.max(-1, Math.min(1, (cursor.y - headY) / 320))
      }
      look = {
        x: look.x + (lookTarget.x - look.x) * Math.min(1, dt * 8),
        y: look.y + (lookTarget.y - look.y) * Math.min(1, dt * 8),
      }

      draw(
        {
          t: now / 1000,
          walk: actor.walk,
          walkPhase: actor.walkPhase,
          wave: actor.wave,
          sit: 0,
          yawn: actor.yawn,
          glassesOn: actor.glassesOn,
          mug: actor.mug,
          blink: actor.blink,
          look,
        },
        actor.facing,
        fade,
      )
      place()

      // Self-degrade: sustained script time over budget → still portrait.
      frames += 1
      if (frames <= WARMUP_FRAMES) {
        scriptMs = 0
      } else {
        scriptMs += performance.now() - started
        if ((frames - WARMUP_FRAMES) % SAMPLE_FRAMES === 0) {
          if (scriptMs / SAMPLE_FRAMES > FRAME_BUDGET_MS && !degraded) {
            degraded = true
            onDegradeRef.current()
            return
          }
          scriptMs = 0
        }
      }

      if (actor.mode === 'away') {
        canvas.style.visibility = 'hidden'
        return // loop stops; setActive(true) restarts it
      }
      raf = requestAnimationFrame(tick)
    }

    const startLoop = (): void => {
      if (raf || document.hidden || portrait) return
      canvas.style.visibility = 'visible'
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
    const stopLoop = (): void => {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    }

    const enter = (): void => {
      computeScrollTarget()
      computeAvoidance()
      if (readSession(SESSION_ENTERED)) {
        actor = skipToStanding(
          { ...createActor(), mode: 'standing', glassesOn: night ? 0 : 1, mug: night ? 1 : 0 },
          avoidance.kind === 'move' ? avoidance.x : scrollX,
        )
      } else {
        writeSession(SESSION_ENTERED)
        actor = startEntrance(
          { ...createActor(), glassesOn: night ? 0 : 1, mug: night ? 1 : 0 },
          { startSide, figureWidth: bodyWidth, viewportWidth },
        )
      }
      place()
      startLoop()
    }

    // ---- listeners -------------------------------------------------------
    const onScroll = (): void => {
      lastScrollAt = performance.now()
      computeScrollTarget()
      scheduleAvoidance()
    }
    let avoidQueued = 0
    const scheduleAvoidance = (): void => {
      if (avoidQueued) return
      avoidQueued = requestAnimationFrame(() => {
        avoidQueued = 0
        computeAvoidance()
      })
    }
    const onResize = (): void => {
      viewportWidth = window.innerWidth
      viewportHeight = window.innerHeight
      sizeCanvas()
      computeScrollTarget()
      computeAvoidance()
      if (portrait) {
        drawPortrait()
        return
      }
      // Re-snap to the floor line without walking through the layout change.
      if (actor.mode === 'standing') actor = skipToStanding(actor, scrollX)
      place()
    }
    const onPointerMove = (e: PointerEvent): void => {
      if (e.pointerType !== 'mouse') return
      cursor = { x: e.clientX, y: e.clientY, at: performance.now() }
    }
    const skipEntrance = (): void => {
      if (actor.mode === 'entering') actor = skipToStanding(actor, scrollX)
    }
    const onFocusIn = (e: FocusEvent): void => {
      focusedEl = e.target instanceof Element ? e.target : null
      scheduleAvoidance()
    }
    const onFocusOut = (): void => {
      focusedEl = null
      avoidance = { kind: 'none' }
    }
    const onAppearance = (e: Event): void => {
      const detail = (e as CustomEvent<{ appearance: string; source: string }>).detail
      night = detail?.appearance === 'night'
      if (portrait) {
        drawPortrait()
        return
      }
      // He yawns once per visit on the first deliberate switch to lamp-on.
      if (night && detail?.source === 'user' && !readSession(SESSION_YAWNED)) {
        writeSession(SESSION_YAWNED)
        actor = startYawn(actor)
      }
    }
    const onVisibility = (): void => {
      if (document.hidden) stopLoop()
      else if (actor.mode !== 'away') startLoop()
    }

    apiRef.current = {
      setActive(next: boolean) {
        if (portrait) {
          canvas.style.opacity = next ? '1' : '0'
          return
        }
        if (next) {
          if (actor.mode === 'away' || actor.mode === 'leaving') enter()
        } else {
          actor = startLeaving(actor)
          startLoop()
        }
      },
    }

    sizeCanvas()
    void loadArtOverrides().then((loaded) => {
      if (cancelled) return
      overrides = loaded
      if (portrait) drawPortrait()
    })
    const registry = createPerchRegistry()
    setActivePerchRegistry(registry)

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', skipEntrance, { passive: true })
    window.addEventListener('keydown', skipEntrance, { passive: true })
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    document.addEventListener('appearancechange', onAppearance)
    document.addEventListener('visibilitychange', onVisibility)

    if (portrait) {
      drawPortrait()
      canvas.style.opacity = activeRef.current ? '1' : '0'
    } else if (activeRef.current) {
      enter()
    }

    return () => {
      cancelled = true
      stopLoop()
      if (avoidQueued) cancelAnimationFrame(avoidQueued)
      setActivePerchRegistry(null)
      registry.destroy()
      apiRef.current = null
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', skipEntrance)
      window.removeEventListener('keydown', skipEntrance)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('appearancechange', onAppearance)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [mode, dir])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-mascot-canvas={mode}
      className={mode === 'portrait' ? 'mascot-canvas mascot-portrait' : 'mascot-canvas mascot-live'}
    />
  )
}
