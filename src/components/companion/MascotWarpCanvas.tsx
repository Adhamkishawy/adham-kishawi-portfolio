'use client'

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react'

import {
  MASCOT_POSES,
  type MascotActivity,
  type MascotFacing,
  type MascotPoseId,
} from '@/lib/companion-dock'
import { ACTION_SEQUENCES, type ActionSequenceId } from '@/lib/companion-sequences'
import {
  WARP_SPRITE_H,
  WARP_SPRITE_W,
  computeStitchedStripRects,
  computeWarpStrips,
  type WarpInputs,
} from '@/lib/companion-warp'

export interface MascotWarpCanvasHandle {
  draw: (
    poseId: MascotPoseId,
    inputs: WarpInputs,
    facing: MascotFacing,
    activity: MascotActivity,
    /** 007b on-twos painted action frame; drawn only once fully loaded. */
    overrideSrc?: string,
    /** Draw the decoded painted frame in one un-sliced pass (no strip warp). */
    fullFrame?: boolean,
  ) => boolean
  /** Lazily fetch one action's painted frames the first time it plays. */
  ensureActionLoaded: (action: ActionSequenceId) => void
}

type MascotWarpCanvasProps = {
  onPoseLoaded?: (id: MascotPoseId) => void
  onContextUnavailable?: () => void
}

const POSE_IDS = Object.keys(MASCOT_POSES) as MascotPoseId[]
/** Warm order: `idle` first (it is draw()'s fallback pose), then the rest. */
const WARM_ORDER: readonly MascotPoseId[] = ['idle', ...POSE_IDS.filter((id) => id !== 'idle')]

/**
 * Canvas-2D strip soft-warp renderer for the living desktop companion (007b,
 * `specs/007-companion-dock/mesh-warp-plan.md` §9). Draws the active pose by
 * slicing it into 4px horizontal strips via `computeWarpStrips`: feet / seat /
 * collar rows stay pinned while breathing, cursor head tilt, walk lean, cloth
 * sway and the collar-pendulum trail bend everything between them.
 *
 * Mirroring (`flipX`) intentionally stays in the outer `.mascot-sprite-box`
 * CSS transform owned by `CompanionDock` — exactly like the `<img>` fallback —
 * so this canvas never flips on its own and both modes render identically.
 */
const MascotWarpCanvas = forwardRef<MascotWarpCanvasHandle, MascotWarpCanvasProps>(
  function MascotWarpCanvas({ onPoseLoaded, onContextUnavailable }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const ctxRef = useRef<CanvasRenderingContext2D | null>(null)
    const imagesRef = useRef(new Map<MascotPoseId, HTMLImageElement>())
    const seqImagesRef = useRef(new Map<string, HTMLImageElement>())
    const dprRef = useRef(1)
    const mountedRef = useRef(false)
    const onPoseLoadedRef = useRef(onPoseLoaded)
    const onContextUnavailableRef = useRef(onContextUnavailable)

    useEffect(() => {
      onPoseLoadedRef.current = onPoseLoaded
    }, [onPoseLoaded])

    useEffect(() => {
      onContextUnavailableRef.current = onContextUnavailable
    }, [onContextUnavailable])

    const startPoseLoad = useCallback((id: MascotPoseId, onSettled?: () => void) => {
      const images = imagesRef.current
      if (images.has(id)) return
      const img = new Image()
      img.decoding = 'async'
      const detach = () => {
        img.onload = null
        img.onerror = null
      }
      img.onload = () => {
        detach()
        if (mountedRef.current) onPoseLoadedRef.current?.(id)
        onSettled?.()
      }
      img.onerror = () => {
        detach()
        // draw() falls back to `idle`; without it the canvas stays blank and
        // the dock would be an invisible click target. Hand over to the <img>
        // stack instead (review 2026-12-23).
        if (id === 'idle' && mountedRef.current) onContextUnavailableRef.current?.()
        onSettled?.()
      }
      img.src = MASCOT_POSES[id].src
      images.set(id, img)
    }, [])

    // 007b on-twos action frames: fetched only when an action first plays
    // (called from CompanionDock's activity effect), never on mount. No-op
    // while a sequence has no approved frames yet (`frameUrls: []`).
    const ensureActionLoaded = useCallback((action: ActionSequenceId) => {
      const seqImages = seqImagesRef.current
      for (const url of ACTION_SEQUENCES[action].frameUrls) {
        if (seqImages.has(url)) continue
        const img = new Image()
        img.decoding = 'async'
        // Nothing waits on these: draw() checks `complete && naturalWidth`
        // per frame, so an in-flight or failed frame simply never shows.
        img.src = url
        seqImages.set(url, img)
      }
    }, [])

    // Backing-store sizing, one-shot context probe and pose prewarming.
    useEffect(() => {
      mountedRef.current = true
      // Snapshots for the cleanup below: reading `imagesRef.current` /
      // `seqImagesRef.current` there would race with any ref replacement
      // (react-hooks/exhaustive-deps).
      const images = imagesRef.current
      const seqImages = seqImagesRef.current
      const canvas = canvasRef.current
      if (!canvas) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      dprRef.current = dpr
      canvas.width = Math.round(WARP_SPRITE_W * dpr)
      canvas.height = Math.round(WARP_SPRITE_H * dpr)
      const ctx = canvas.getContext('2d')
      ctxRef.current = ctx
      if (!ctx) {
        // Canvas2D unavailable: tell the dock once so it can fall back to the
        // <img> stack, and stay inert afterwards.
        onContextUnavailableRef.current?.()
        return () => {
          mountedRef.current = false
        }
      }
      // Preload `idle` first, then lazily warm the remaining 25 poses once it
      // settles — `onPoseLoaded` keeps the dock's glow gating working.
      let warmedRest = false
      const warmRest = () => {
        if (warmedRest || !mountedRef.current) return
        warmedRest = true
        for (const id of WARM_ORDER) {
          if (id !== 'idle') startPoseLoad(id)
        }
      }
      // 007b batch 21: the first-appearance greeting can fire within moments
      // of the first paint, so both wave poses load in parallel with `idle`
      // instead of waiting for the idle decode — and draw()'s sibling wave
      // fallback keeps the raised arm up until they land.
      startPoseLoad('wave')
      startPoseLoad('waveB')
      startPoseLoad('idle', warmRest)
      // Browser zoom or a move to another monitor changes the pixel ratio:
      // resize the backing store so the sprite stays crisp.
      const onResize = () => {
        const next = Math.min(window.devicePixelRatio || 1, 2)
        if (next === dprRef.current) return
        dprRef.current = next
        canvas.width = Math.round(WARP_SPRITE_W * next)
        canvas.height = Math.round(WARP_SPRITE_H * next)
      }
      window.addEventListener('resize', onResize)
      return () => {
        window.removeEventListener('resize', onResize)
        mountedRef.current = false
        for (const img of images.values()) {
          img.onload = null
          img.onerror = null
        }
        images.clear()
        seqImages.clear()
        ctxRef.current = null
      }
    }, [startPoseLoad])

    useImperativeHandle(
      ref,
      () => ({
        // `_facing`/`_activity` are part of the handle contract but flipping
        // is owned by the outer `.mascot-sprite-box` CSS (see docblock), so
        // they are intentionally unused here — exactly one flip, never two.
        draw: (poseId, inputs, _facing, _activity, overrideSrc, fullFrame) => {
          const ctx = ctxRef.current
          const canvas = canvasRef.current
          if (!ctx || !canvas) return false
          const images = imagesRef.current
          const idleImg = images.get('idle')
          const isReady = (im: HTMLImageElement | undefined): im is HTMLImageElement =>
            Boolean(im && im.complete && im.naturalWidth > 0)
          // 007b on-twos: draw the painted action frame instead of the pose
          // sprite only when it is fully decoded — an in-flight frame never
          // flashes; the fallback keeps the normal stitched warp.
          const seqImg = overrideSrc ? seqImagesRef.current.get(overrideSrc) : undefined
          const seqReady = isReady(seqImg)
          let img = seqReady ? seqImg : (images.get(poseId) ?? idleImg)
          if (!img) {
            // Lazy safety net — mount already preloads every pose.
            startPoseLoad(poseId)
            img = idleImg
          }
          if (!isReady(img)) {
            // 007b batch 21 cold-start guard: while one wave pose is still
            // decoding, fall back to its sibling wave pose (both share the
            // exact same locked body now) BEFORE idle, so the raised arm
            // never drops back to his side mid-greeting.
            if (poseId === 'wave' || poseId === 'waveB') {
              const sibling = images.get(poseId === 'waveB' ? 'wave' : 'waveB')
              if (isReady(sibling)) img = sibling
            }
            if (!isReady(img)) {
              img = idleImg
              if (!isReady(img)) return false
            }
          }
          // Work in exact backing-store device pixels: the transform stays the
          // identity so `computeStitchedStripRects` integer rows land on whole
          // device pixels — zero fractional-DPR alpha seams between strips.
          const dpr = dprRef.current
          ctx.setTransform(1, 0, 0, 1, 0, 0)
          ctx.clearRect(0, 0, canvas.width, canvas.height)
          ctx.imageSmoothingEnabled = true
          ctx.imageSmoothingQuality = 'high'
          const imgW = img.naturalWidth
          const imgH = img.naturalHeight
          // Painted acting frames (sit / jump / fall) carry their own anatomy,
          // so `fullFrame` draws them in one crisp un-sliced pass; only while
          // still decoding does it fall back to the stitched pose warp below.
          if (fullFrame && seqReady) {
            ctx.drawImage(img, 0, 0, imgW, imgH, 0, 0, canvas.width, canvas.height)
            return true
          }
          const strips = computeWarpStrips(poseId, inputs)
          const rects = computeStitchedStripRects(strips, dpr, canvas.height)
          const syRatio = imgH / WARP_SPRITE_H
          const scaleXToW = canvas.width / WARP_SPRITE_W
          for (const r of rects) {
            const dw = WARP_SPRITE_W * r.scaleX * scaleXToW
            const destX = r.dx * scaleXToW + (canvas.width - dw) * 0.5
            ctx.drawImage(img, 0, r.srcSy * syRatio, imgW, r.srcSh * syRatio, destX, r.y0, dw, r.dh)
          }
          return true
        },
        ensureActionLoaded,
      }),
      [startPoseLoad, ensureActionLoaded],
    )

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-companion-canvas="warp"
        width={WARP_SPRITE_W}
        height={WARP_SPRITE_H}
        className="mascot-warp-canvas"
      />
    )
  },
)

export default MascotWarpCanvas
