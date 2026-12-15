'use client'

import gsap from 'gsap'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { getAppearance, type AppearanceChangeDetail } from '@/lib/appearance'
import { drawMascotCanvas } from '@/lib/mascot/canvas-renderer'
import { hasYawnedThisSession, markYawnedThisSession } from '@/lib/mascot/mascot-store'
import {
  collectDocumentPerches,
  resolveMascotPlacement,
  type FocusClearanceRect,
  type PerchAnchor,
} from '@/lib/mascot/perches'
import {
  computeSkeletonPose,
  createInitialRigState,
  stepRigState,
  type MascotMood,
  type MascotRigPose,
  type MascotSeason,
} from '@/lib/mascot/rig'

const DESKTOP_W = 160
const DESKTOP_H = 210
const MOBILE_W = 112
const MOBILE_H = 140

type MascotCanvasIslandProps = {
  stageRef: React.RefObject<HTMLDivElement | null>
  initialSeason: MascotSeason
}

function readFocusRect(): FocusClearanceRect | null {
  const el = document.activeElement
  if (!el || el === document.body || el === document.documentElement) return null
  if (!(el instanceof HTMLElement)) return null
  // Ignore our own MascotToggle pill unless overlapping mobile/dock.
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
  }
}

export default function MascotCanvasIsland({ stageRef, initialSeason }: MascotCanvasIslandProps) {
  const pathname = usePathname()
  const anchorRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const perchesRef = useRef<PerchAnchor[]>([])
  const invalidateRef = useRef<() => void>(() => {})

  useEffect(() => {
    invalidateRef.current()
  }, [pathname])

  useEffect(() => {
    const anchor = anchorRef.current
    const canvas = canvasRef.current
    if (!anchor || !canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const readSeason = (): MascotSeason => {
      const s = document.documentElement.dataset.season
      if (s === 'winter' || s === 'spring' || s === 'summer' || s === 'autumn' || s === 'default') {
        return s
      }
      return initialSeason
    }

    const readMood = (): MascotMood => (getAppearance() === 'night' ? 'night' : 'day')

    let mood: MascotMood = readMood()
    let season: MascotSeason = readSeason()
    let rigState = createInitialRigState(mood, season)
    let targetPose: MascotRigPose = mood === 'night' ? 'coffee' : 'idle'

    let viewportW = window.innerWidth
    let viewportH = window.innerHeight
    let isCoarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
    let dir: 'ltr' | 'rtl' = document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr'
    let focusedRect: FocusClearanceRect | null = readFocusRect()
    let gazeTargetX = 0
    let gazeTargetY = 0
    let lastScrollY = window.scrollY
    let lastScrollAt = performance.now()
    let fastTuckUntil = 0

    let currentX = dir === 'rtl' ? 16 : Math.max(16, viewportW - (viewportW < 1024 ? MOBILE_W : DESKTOP_W) - 16)
    let currentY = Math.max(76, viewportH - (viewportW < 1024 ? MOBILE_H : DESKTOP_H) - 16)
    let targetX = currentX
    let targetY = currentY
    let lastSpriteW = 0
    let lastSpriteH = 0
    let lastDpr = 0
    let avgFrameMs = 0.5

    const syncStageAttrs = (perchId: string, shifted: boolean, tucking: boolean) => {
      const stage = stageRef.current
      if (!stage) return
      stage.dataset.mascotMood = rigState.mood
      stage.dataset.mascotSeason = rigState.season
      stage.dataset.mascotSunglasses = rigState.sunglassesMode
      stage.dataset.mascotPose = rigState.pose
      stage.dataset.mascotPerch = perchId
      stage.dataset.mascotFocusShifted = shifted ? 'true' : 'false'
      stage.dataset.mascotTucked = tucking ? 'true' : 'false'
      stage.dataset.mascotFrameMs = avgFrameMs.toFixed(2)
    }

    const recomputePerches = () => {
      viewportW = window.innerWidth
      viewportH = window.innerHeight
      isCoarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
      dir = document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr'
      perchesRef.current = collectDocumentPerches()
    }

    invalidateRef.current = recomputePerches
    recomputePerches()

    const syncCanvasSize = (w: number, h: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      if (w === lastSpriteW && h === lastSpriteH && dpr === lastDpr) return
      lastSpriteW = w
      lastSpriteH = h
      lastDpr = dpr
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const onScroll = () => {
      const now = performance.now()
      const sy = window.scrollY
      const dt = Math.max(16, now - lastScrollAt)
      const velocity = Math.abs(((sy - lastScrollY) / dt) * 1000)
      if (velocity > 600) {
        fastTuckUntil = now + 700
        if (stageRef.current && (viewportW < 1024 || isCoarse)) {
          stageRef.current.dataset.mascotTucked = 'true'
        }
      }
      lastScrollY = sy
      lastScrollAt = now
    }

    const onPointerMove = (e: PointerEvent) => {
      const centerX = currentX + lastSpriteW / 2
      const centerY = currentY + lastSpriteH * 0.35
      gazeTargetX = Math.max(-1, Math.min(1, (e.clientX - centerX) / 260))
      gazeTargetY = Math.max(-1, Math.min(1, (e.clientY - centerY) / 220))
    }

    const onFocusIn = () => {
      focusedRect = readFocusRect()
    }
    const onFocusOut = () => {
      focusedRect = readFocusRect()
    }

    const onAppearanceChange = (event: Event) => {
      const detail = (event as CustomEvent<AppearanceChangeDetail>).detail
      if (!detail) return
      const prevMood = mood
      mood = detail.appearance === 'night' ? 'night' : 'day'
      if (prevMood === 'day' && mood === 'night' && !hasYawnedThisSession()) {
        markYawnedThisSession()
        targetPose = 'yawn'
      } else {
        targetPose = mood === 'night' ? 'coffee' : 'idle'
      }
    }

    const htmlObserver = new MutationObserver(() => {
      season = readSeason()
      const nextDir: 'ltr' | 'rtl' = document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr'
      if (nextDir !== dir) {
        recomputePerches()
      }
    })
    htmlObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-season', 'dir', 'lang'],
    })

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            recomputePerches()
          })
        : null
    resizeObserver?.observe(document.body)

    if (document.fonts?.ready) {
      document.fonts.ready.then(recomputePerches).catch(() => {})
    }

    window.addEventListener('resize', recomputePerches, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    document.addEventListener('appearancechange', onAppearanceChange)

    const tick = (_time: number, deltaMs: number) => {
      if (document.hidden) return
      const frameStart = performance.now()
      const isMobile = viewportW < 1024 || isCoarse
      const spriteW = isMobile ? MOBILE_W : DESKTOP_W
      const spriteH = isMobile ? MOBILE_H : DESKTOP_H
      syncCanvasSize(spriteW, spriteH)

      const placement = resolveMascotPlacement({
        perches: perchesRef.current,
        scrollY: window.scrollY,
        viewportW,
        viewportH,
        isCoarsePointer: isCoarse,
        dir,
        focusedRect,
        desktopSpriteW: DESKTOP_W,
        desktopSpriteH: DESKTOP_H,
        mobileSpriteW: MOBILE_W,
        mobileSpriteH: MOBILE_H,
      })

      targetX = placement.x
      targetY = placement.y

      const dx = targetX - currentX
      const dy = targetY - currentY
      const dist = Math.hypot(dx, dy)
      const alpha = Math.min(1, (deltaMs || 16.67) / 140)
      currentX = dist < 0.8 ? targetX : currentX + dx * alpha
      currentY = dist < 0.8 ? targetY : currentY + dy * alpha

      const isMoving = !isMobile && Math.abs(dx) > 4
      const facing =
        isMoving && Math.abs(dx) > 2
          ? dx >= 0
            ? 1
            : -1
          : placement.facing

      rigState = stepRigState(
        rigState,
        {
          targetPose: rigState.pose === 'yawn' && rigState.yawnProgress > 0 ? 'yawn' : targetPose,
          mood,
          season,
          facing,
          targetGazeX: gazeTargetX,
          targetGazeY: gazeTargetY,
          isMoving,
        },
        deltaMs,
      )
      if (targetPose === 'yawn' && rigState.yawnCompleted) {
        targetPose = mood === 'night' ? 'coffee' : 'idle'
      }

      const tucking = isMobile && performance.now() < fastTuckUntil
      const tuckShift = tucking ? (dir === 'rtl' ? -18 : 18) : 0
      anchor.style.transform = `translate3d(${Math.round(currentX + tuckShift)}px, ${Math.round(currentY)}px, 0)`
      anchor.style.opacity = tucking ? '0.45' : '1'

      const skeleton = computeSkeletonPose(rigState)
      drawMascotCanvas(ctx, spriteW, spriteH, rigState, skeleton)

      const frameElapsed = performance.now() - frameStart
      avgFrameMs = avgFrameMs * 0.85 + frameElapsed * 0.15
      syncStageAttrs(placement.perchId, placement.shiftedFromFocus, tucking)
    }

    gsap.ticker.add(tick)

    return () => {
      gsap.ticker.remove(tick)
      htmlObserver.disconnect()
      resizeObserver?.disconnect()
      window.removeEventListener('resize', recomputePerches)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('appearancechange', onAppearanceChange)
    }
  }, [initialSeason, stageRef])

  return (
    <div ref={anchorRef} className="mascot-canvas-anchor">
      <canvas ref={canvasRef} className="block" />
    </div>
  )
}
