'use client'

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react'

import { ACT_IDS, actFrameUrls, type ActId } from '@/lib/companion-acts'
import {
  MASCOT_POSES,
  type MascotActivity,
  type MascotFacing,
  type MascotPoseId,
} from '@/lib/companion-dock'
import { changeMs, headOf, isFlipped, leanTo, mirrored, sampleChange, type Change, type Point } from '@/lib/companion-ease'
import { ACTION_SEQUENCES, frameFootDropRatio, type ActionSequenceId } from '@/lib/companion-sequences'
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
  /** He is not on screen: load only the first poses until he is. */
  resting?: boolean
}

const POSE_IDS = Object.keys(MASCOT_POSES) as MascotPoseId[]

// Module-scope caches: a remount (hide/show, crossing 640 px, print) keeps
// every decoded image, so the canvas never goes blank while re-fetching.
const POSE_CACHE = new Map<MascotPoseId, HTMLImageElement>()
const SEQ_CACHE = new Map<string, HTMLImageElement>()
/** Actions whose every frame is decoded: frames of one action are never mixed with fallback poses. */
const SEQ_READY = new Set<string>()
const SEQ_STARTED = new Set<string>()
const ACTION_OF_URL = new Map<string, string>()
const actKey = (id: ActId) => `act:${id}`
for (const id of Object.keys(ACTION_SEQUENCES) as ActionSequenceId[]) {
  for (const url of ACTION_SEQUENCES[id].frameUrls) ACTION_OF_URL.set(url, id)
}
for (const id of ACT_IDS) for (const url of actFrameUrls(id)) ACTION_OF_URL.set(url, actKey(id))
const ALL_ACTIONS = Object.keys(ACTION_SEQUENCES) as ActionSequenceId[]

const imageReady = (im: HTMLImageElement | undefined): im is HTMLImageElement =>
  Boolean(im && im.complete && im.naturalWidth > 0)

/** Fetch and decode every frame of one action; mark it ready only when all are. */
export function loadActionFrames(action: ActionSequenceId): void {
  loadFrames(action, ACTION_SEQUENCES[action].frameUrls)
}

/** The same for one painted act: fetched when it is his next one, never all of them. */
export function loadActFrames(id: ActId): void {
  loadFrames(actKey(id), actFrameUrls(id))
}

export function isActReady(id: ActId): boolean {
  return SEQ_READY.has(actKey(id))
}

function loadFrames(key: string, urls: readonly string[]): void {
  if (SEQ_STARTED.has(key) || urls.length === 0) return
  SEQ_STARTED.add(key)
  const decodes = urls.map((url) => {
    let img = SEQ_CACHE.get(url)
    if (!img) {
      img = new Image()
      img.decoding = 'async'
      img.src = url
      SEQ_CACHE.set(url, img)
    }
    return typeof img.decode === 'function'
      ? img.decode()
      : new Promise<void>((resolve, reject) => {
          img!.addEventListener('load', () => resolve(), { once: true })
          img!.addEventListener('error', () => reject(new Error(url)), { once: true })
        })
  })
  Promise.all(decodes).then(
    () => SEQ_READY.add(key),
    // A failed frame keeps the whole action on its pose fallback (never a
    // half-painted, half-fallback action); a later play may retry.
    () => SEQ_STARTED.delete(key),
  )
}

/** True once every painted frame of `action` is decoded. */
export function isActionFramesReady(action: ActionSequenceId): boolean {
  return SEQ_READY.has(action)
}

/** Test hook: forget every cached image. */
export function resetMascotImageCaches(): void {
  POSE_CACHE.clear()
  SEQ_CACHE.clear()
  SEQ_READY.clear()
  SEQ_STARTED.clear()
}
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
interface Shown {
  img: HTMLImageElement
  flipped: boolean
  since: number
  ms: number
  even: boolean
  /** Where his head was drawn last, in the 240x320 picture. */
  head: Point | null
  /** The row of his feet or his seat: the box stands on it, so it moves with it. */
  anchor: number
  drop: number
  last: number
  from: { img: HTMLImageElement; mirror: boolean; head: Point | null; own: Point | null; shift: number } | null
}

/** Draws a whole 240x320 picture, leaned until the head at `own` is at `at`. */
function drawLeaned(
  ctx: CanvasRenderingContext2D,
  picture: CanvasImageSource,
  own: Point | null,
  at: Point | null,
  shift: number,
  mirror: boolean,
): void {
  const { width, height } = ctx.canvas
  ctx.setTransform(width / 240, 0, 0, height / 320, 0, 0)
  if (own && at) ctx.transform(...leanTo(own, at))
  if (mirror) ctx.transform(-1, 0, 0, 1, 240, 0)
  ctx.drawImage(picture, 0, shift, 240, 320)
}

/** The frame before, over the new one: `lighter` adds the two up to one whole figure, never a see-through one. */
function fadeOut(ctx: CanvasRenderingContext2D, from: NonNullable<Shown['from']>, change: Change): void {
  ctx.globalAlpha = 1 - change.mix
  ctx.globalCompositeOperation = 'lighter'
  drawLeaned(ctx, from.img, change.head ? from.own : null, change.head, from.shift, from.mirror)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}

const MascotWarpCanvas = forwardRef<MascotWarpCanvasHandle, MascotWarpCanvasProps>(
  function MascotWarpCanvas({ onPoseLoaded, onContextUnavailable, resting = false }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const ctxRef = useRef<CanvasRenderingContext2D | null>(null)
    const imagesRef = useRef(new Map<MascotPoseId, HTMLImageElement>())
    const dprRef = useRef(1)
    // The frame on show, the one it replaced, and when: the change between them is eased.
    const shownRef = useRef<Shown | null>(null)
    const layerRef = useRef<HTMLCanvasElement | null>(null)
    const mountedRef = useRef(false)
    const onPoseLoadedRef = useRef(onPoseLoaded)
    const onContextUnavailableRef = useRef(onContextUnavailable)

    useEffect(() => {
      onPoseLoadedRef.current = onPoseLoaded
    }, [onPoseLoaded])

    useEffect(() => {
      onContextUnavailableRef.current = onContextUnavailable
    }, [onContextUnavailable])

    // While the big painted Adham is on screen the small one is not: his other
    // poses and actions (about 600 KB) wait until he is actually needed.
    const restingRef = useRef(resting)
    const warmRestRef = useRef<(() => void) | null>(null)
    useEffect(() => {
      restingRef.current = resting
      if (!resting) warmRestRef.current?.()
    }, [resting])

    // Each mount tracks which cached images it has already reported.
    const reportedRef = useRef(new Set<MascotPoseId>())

    const startPoseLoad = useCallback((id: MascotPoseId, onSettled?: () => void) => {
      const images = imagesRef.current
      if (images.has(id) && reportedRef.current.has(id)) return
      let img = POSE_CACHE.get(id)
      const settleLoaded = () => {
        if (reportedRef.current.has(id)) return
        reportedRef.current.add(id)
        if (mountedRef.current) onPoseLoadedRef.current?.(id)
        onSettled?.()
      }
      const settleFailed = () => {
        // draw() falls back to `idle`; without it the canvas stays blank and
        // the dock would be an invisible click target. Hand over to the <img>
        // stack instead (review 2026-12-23).
        POSE_CACHE.delete(id)
        if (id === 'idle' && mountedRef.current) onContextUnavailableRef.current?.()
        onSettled?.()
      }
      if (!img) {
        img = new Image()
        img.decoding = 'async'
        img.src = MASCOT_POSES[id].src
        POSE_CACHE.set(id, img)
      }
      images.set(id, img)
      if (img.complete && img.naturalWidth > 0) {
        settleLoaded()
        return
      }
      img.addEventListener('load', settleLoaded, { once: true })
      img.addEventListener('error', settleFailed, { once: true })
    }, [])

    // 007b on-twos action frames: every action is warmed once `idle` has
    // settled (about 300 KB), and an action plays its painted frames only when
    // ALL of them are decoded.
    const ensureActionLoaded = useCallback((action: ActionSequenceId) => {
      loadActionFrames(action)
    }, [])

    // Backing-store sizing, one-shot context probe and pose prewarming.
    useEffect(() => {
      mountedRef.current = true
      // Snapshots for the cleanup below: reading `imagesRef.current` /
      // `reportedRef.current` there would race with any ref replacement
      // (react-hooks/exhaustive-deps).
      const images = imagesRef.current
      const reported = reportedRef.current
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
      const warmRest = () => {
        if (!mountedRef.current) return
        if (restingRef.current) {
          warmRestRef.current = warmRest
          return
        }
        warmRestRef.current = null
        for (const id of WARM_ORDER) {
          if (id !== 'idle') startPoseLoad(id)
        }
        // Then every painted action, so the first sit/jump/fall already has
        // its frames instead of fetching them the moment they are needed.
        const idle = (cb: () => void) =>
          typeof window.requestIdleCallback === 'function'
            ? window.requestIdleCallback(cb, { timeout: 2500 })
            : window.setTimeout(cb, 600)
        idle(() => {
          if (mountedRef.current) ALL_ACTIONS.forEach(loadActionFrames)
        })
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
        warmRestRef.current = null
        // The decoded images stay in the module cache for the next mount.
        images.clear()
        reported.clear()
        ctxRef.current = null
      }
    }, [startPoseLoad])

    useImperativeHandle(
      ref,
      () => ({
        // Flipping is owned by the outer `.mascot-sprite-box` CSS (see
        // docblock). `facing`/`activity` only tell how the frame before this
        // one has to be drawn under that flip while it fades.
        draw: (poseId, inputs, facing, activity, overrideSrc, fullFrame) => {
          const ctx = ctxRef.current
          const canvas = canvasRef.current
          if (!ctx || !canvas) return false
          const images = imagesRef.current
          const idleImg = images.get('idle')
          const isReady = imageReady
          // 007b on-twos: draw the painted action frame only when EVERY frame
          // of its action is decoded — an action never mixes painted frames
          // with fallback pose sprites (different outlines and baselines).
          const seqAction = overrideSrc ? ACTION_OF_URL.get(overrideSrc) : undefined
          const seqImg = overrideSrc ? SEQ_CACHE.get(overrideSrc) : undefined
          const seqReady = Boolean(seqAction && SEQ_READY.has(seqAction)) && isReady(seqImg)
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
          const now = performance.now()
          const url = seqReady && overrideSrc ? overrideSrc : MASCOT_POSES[poseId].src
          const drop = fullFrame && seqReady ? frameFootDropRatio(overrideSrc) * 320 : 0
          const anchor = MASCOT_POSES[poseId].anchorRatio * 320
          const flipped = isFlipped(facing, activity)
          const painted = headOf(url)
          const own = painted && { x: painted.x, y: painted.y + drop }
          let shown = shownRef.current
          if (!shown || shown.img !== img || shown.flipped !== flipped || shown.anchor !== anchor) {
            // After a rest off the screen he is simply there.
            const seen = shown && now - shown.last < 250 ? shown : null
            const mirror = Boolean(seen && seen.flipped !== flipped)
            const shift = seen ? anchor - seen.anchor : 0
            const moved = (head: Point | null) => {
              const point = mirror ? mirrored(head) : head
              return point && { x: point.x, y: point.y + shift }
            }
            const before = seen && headOf(seen.img.src)
            const start = seen && moved(seen.head)
            // Two bodies far from each other (rising from a crouch) pass quickly: little would line up.
            const far = Boolean(start && own && Math.abs(start.y - own.y) > 18)
            shown = {
              img,
              flipped,
              anchor,
              drop,
              since: now,
              last: now,
              ms: changeMs(activity, url) * (far ? 0.6 : 1),
              even: activity === 'walk',
              head: own,
              from: seen && {
                img: seen.img,
                mirror,
                shift: shift + seen.drop,
                head: start,
                own: moved(before && { x: before.x, y: before.y + seen.drop }),
              },
            }
            shownRef.current = shown
          }
          shown.last = now
          const { from } = shown
          const progress = from ? (now - shown.since) / shown.ms : 1
          const change = from && progress < 1 ? sampleChange(from.head, own, progress, shown.even) : null
          if (!change) shown.from = null
          shown.head = change?.head ?? own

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
            // Mid-air tucks are painted with the feet higher up the frame:
            // lower them onto the anchor (whole device pixels).
            if (change && from) {
              ctx.globalAlpha = change.mix
              drawLeaned(ctx, img, own, change.head, drop, false)
              fadeOut(ctx, from, change)
            } else {
              ctx.drawImage(img, 0, 0, imgW, imgH, 0, Math.round((drop / 320) * canvas.height), canvas.width, canvas.height)
            }
            return true
          }
          // While it eases in, the warped pose is drawn on its own sheet first:
          // leaning the strips one by one would open seams between them.
          let sheet = ctx
          if (change) {
            const layer = (layerRef.current ??= document.createElement('canvas'))
            if (layer.width !== canvas.width) layer.width = canvas.width
            if (layer.height !== canvas.height) layer.height = canvas.height
            const own2d = layer.getContext('2d')
            if (own2d) {
              own2d.clearRect(0, 0, layer.width, layer.height)
              own2d.imageSmoothingQuality = 'high'
              sheet = own2d
            }
          }
          const strips = computeWarpStrips(poseId, inputs)
          const rects = computeStitchedStripRects(strips, dpr, canvas.height)
          const syRatio = imgH / WARP_SPRITE_H
          const scaleXToW = canvas.width / WARP_SPRITE_W
          for (const r of rects) {
            const dw = WARP_SPRITE_W * r.scaleX * scaleXToW
            // Whole device pixels: fractional x offsets shimmered the outlines.
            const destX = Math.round(r.dx * scaleXToW + (canvas.width - dw) * 0.5)
            sheet.drawImage(img, 0, r.srcSy * syRatio, imgW, r.srcSh * syRatio, destX, r.y0, dw, r.dh)
          }
          if (change && from && sheet !== ctx) {
            ctx.globalAlpha = change.mix
            drawLeaned(ctx, sheet.canvas, own, change.head, 0, false)
            fadeOut(ctx, from, change)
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
