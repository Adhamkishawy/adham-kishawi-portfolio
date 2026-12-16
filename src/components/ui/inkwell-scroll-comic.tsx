'use client'

import * as React from 'react'

import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { motionEnvironment, resolveStoryGate } from '@/lib/motion-gating'
import { cn } from '@/lib/utils'

export type ComicLink = { label: string; href: string }

export type InkwellScrollComicProps = {
  locale: Locale
  height?: number | string
  name: string
  captions: [string, string, string, string, string, string]
  outroTitle: string
  outroSubtitle: string
  cta: ComicLink
  chapterPrefix: string
  scrollHint: string
  panelAlts: [string, string, string]
  assets?: string
  className?: string
}

const WALK = { w: 1536, h: 1024, fx: 0.5, fy: 0.58 }
const FACE = { w: 1024, h: 1536, fx: 0.5, fy: 0.34 }
const STEPS = { w: 1536, h: 1024, fx: 0.54, fy: 0.52 }
const DISC = { x: 0.68, y: 0.42, r: 0.045 }

export const iscClamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const iscSpan = (p: number, a: number, b: number) => iscClamp((p - a) / (b - a))
export const iscEaseOut = (t: number) => 1 - Math.pow(1 - t, 3)
export const iscEaseInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const iscLerp = (a: number, b: number, t: number) => a + (b - a) * t
export const iscDamp = (dt: number, tau: number) => 1 - Math.exp(-dt / tau)
export const iscTyped = (len: number, t: number) => Math.round(len * iscClamp(t))

export const ISC_BEATS = {
  pullBack: [0, 0.1],
  cap: [
    [0, 0.05],
    [0.19, 0.25],
    [0.42, 0.47],
    [0.47, 0.53],
    [0.68, 0.73],
    [0.75, 0.8],
  ],
  handIn: [0.07, 0.13],
  faceIn: [0.14, 0.2],
  aOut: [0.28, 0.38],
  faceGrow: [0.3, 0.42],
  bOut: [0.55, 0.61],
  cIn: [0.6, 0.68],
  moonRise: [0.61, 0.74],
  bootIn: [0.71, 0.77],
  push: [0.8, 0.93],
  flood: [0.88, 0.95],
  outro: [0.94, 0.995],
} as const

export function iscCover(iw: number, ih: number, fw: number, fh: number, z: number, fx: number, fy: number) {
  const s = Math.max(fw / iw, fh / ih) * z
  const w = iw * s
  const h = ih * s
  const x = iscClamp(fw / 2 - fx * w, fw - w, 0)
  const y = iscClamp(fh / 2 - fy * h, fh - h, 0)
  return { x, y, w, h }
}

const ISC_CSS = `
.isc-root { position: relative; width: 100%; overflow: hidden; border-radius: 16px; border: 1px solid color-mix(in srgb, var(--ink) 12%, transparent); }
.isc-root *, .isc-root *::before, .isc-root *::after { box-sizing: border-box; }
.isc-scroll { position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; scrollbar-width: none; }
.isc-scroll::-webkit-scrollbar { display: none; }
.isc-track { position: relative; width: 100%; }
.isc-stage { position: sticky; top: 0; width: 100%; overflow: hidden; perspective: 1400px; }
.isc-grain { position: absolute; inset: 0; pointer-events: none; opacity: 0.35; background-image: radial-gradient(color-mix(in srgb, var(--ink) 7%, transparent) 1px, transparent 1px); background-size: 3px 3px; }
.isc-header { position: absolute; inset-inline: 0; top: 0; height: 60px; display: flex; align-items: center; justify-content: flex-end; gap: 16px; padding-inline: var(--isc-g); z-index: 60; }
.isc-ch { font-size: 12px; letter-spacing: 0.06em; opacity: 0.88; font-weight: 600; transition: color 0.4s; }
.isc-cta { display: inline-flex; align-items: center; gap: 8px; height: 38px; padding-inline: 16px; border: 1.5px solid var(--accent); background: var(--accent); color: var(--on-accent); font-size: 13px; font-weight: 600; text-decoration: none; border-radius: 8px; box-shadow: 0 2px 10px color-mix(in srgb, var(--ink) 16%, transparent); transition: transform 0.25s cubic-bezier(.2,.8,.2,1), opacity 0.2s; }
.isc-cta:hover, .isc-cta:focus-visible { transform: translateY(-1px); opacity: 0.94; }
.isc-cta:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
.isc-panel { position: absolute; left: 0; top: 0; transform-origin: 50% 0%; }
.isc-frame { position: absolute; inset: 0; overflow: hidden; background: var(--surface); border: 2px solid color-mix(in srgb, var(--ink) 75%, transparent); border-radius: 10px; box-shadow: 0 18px 40px -24px color-mix(in srgb, var(--ink) 35%, transparent); }
.isc-cam { position: absolute; left: 0; top: 0; }
.isc-img { position: absolute; display: block; max-width: none; user-select: none; -webkit-user-drag: none; pointer-events: none; }
.isc-inset { position: absolute; left: 0; top: 0; overflow: hidden; background: var(--surface); border: 2px solid color-mix(in srgb, var(--ink) 80%, transparent); border-radius: 8px; box-shadow: 6px 6px 0 color-mix(in srgb, var(--ink) 18%, transparent); z-index: 4; }
.isc-cap { position: absolute; left: 0; top: 0; z-index: 6; display: grid; margin: 0; padding: 10px 14px; background: var(--surface); border: 1.5px solid color-mix(in srgb, var(--ink) 75%, transparent); border-radius: 8px; color: var(--ink); font-size: var(--isc-cap-fs); line-height: 1.5; box-shadow: 4px 4px 0 color-mix(in srgb, var(--ink) 16%, transparent); }
.isc-cap > span { grid-area: 1 / 1; }
.isc-cap .isc-ghost { visibility: hidden; }
.isc-caret { display: inline-block; width: 0.45em; height: 1em; margin-inline-start: 2px; vertical-align: -0.12em; background: var(--accent); animation: isc-blink 0.9s steps(1) infinite; }
@keyframes isc-blink { 50% { opacity: 0; } }
.isc-title { position: absolute; left: 0; top: 0; z-index: 5; margin: 0; font-family: var(--font-display); font-weight: 700; line-height: 1.04; letter-spacing: -0.02em; color: var(--surface); text-shadow: 0 2px 14px rgba(15, 20, 31, 0.55); white-space: nowrap; }
.isc-title-ch { display: inline-block; }
.isc-glow { position: absolute; left: 0; top: 0; border-radius: 9999px; background: radial-gradient(circle, color-mix(in srgb, var(--lamp) 42%, transparent) 0%, transparent 72%); pointer-events: none; }
.isc-disc { position: absolute; left: 0; top: 0; border-radius: 50%; background: var(--accent); z-index: 40; pointer-events: none; }
.isc-outro { position: absolute; inset-inline: 0; z-index: 50; margin: 0; padding-inline: var(--isc-g); text-align: center; color: var(--on-accent); }
.isc-outro-t { display: block; font-family: var(--font-display); font-weight: 700; line-height: 1.15; }
.isc-outro-s { display: block; margin-top: 14px; font-size: 14px; opacity: 0.9; }
.isc-hint { position: absolute; left: 50%; bottom: 14px; z-index: 30; transform: translateX(-50%); border-radius: 9999px; background: color-mix(in srgb, var(--surface) 88%, transparent); border: 1px solid color-mix(in srgb, var(--ink) 16%, transparent); padding: 4px 12px; font-size: 12px; font-weight: 500; color: var(--ink); opacity: 0.85; }
.isc-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
@media (prefers-reduced-motion: reduce) { .isc-caret { animation: none; } .isc-cta { transition: none; } }
`

type Box = { x: number; y: number; w: number; h: number }

export function InkwellScrollComic({
  locale,
  height = 'min(70svh, 580px)',
  name,
  captions,
  outroTitle,
  outroSubtitle,
  cta,
  chapterPrefix,
  scrollHint,
  panelAlts,
  assets = '/studio/comic/',
  className,
}: InkwellScrollComicProps) {
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const scrollRef = React.useRef<HTMLDivElement | null>(null)
  const trackRef = React.useRef<HTMLDivElement | null>(null)
  const stageRef = React.useRef<HTMLDivElement | null>(null)
  const aRef = React.useRef<HTMLDivElement | null>(null)
  const bRef = React.useRef<HTMLDivElement | null>(null)
  const cRef = React.useRef<HTMLDivElement | null>(null)
  const capRefs = React.useRef<(HTMLParagraphElement | null)[]>([])
  const typedRefs = React.useRef<(HTMLSpanElement | null)[]>([])
  const discRef = React.useRef<HTMLDivElement | null>(null)
  const outroRef = React.useRef<HTMLParagraphElement | null>(null)
  const chRef = React.useRef<HTMLSpanElement | null>(null)
  const hintRef = React.useRef<HTMLSpanElement | null>(null)

  const dir = locale === 'ar' ? 'rtl' : 'ltr'
  const isArabic = locale === 'ar'

  React.useEffect(() => {
    const root = rootRef.current
    const scroller = scrollRef.current
    const track = trackRef.current
    const stage = stageRef.current
    const A = aRef.current
    const Bp = bRef.current
    const C = cRef.current
    const disc = discRef.current
    const outroEl = outroRef.current
    if (!root || !scroller || !track || !stage || !A || !Bp || !C || !disc || !outroEl) return

    const env = motionEnvironment()
    let still = resolveStoryGate(env.read()) === 'static'

    const q = (el: Element, s: string) => el.querySelector(s) as HTMLElement
    const aCam = q(A, '.isc-cam')
    const bCam = q(Bp, '.isc-cam')
    const cCam = q(C, '.isc-cam')
    const aImg = q(A, '.isc-img')
    const bImg = q(Bp, '.isc-img')
    const cImg = q(C, '[data-isc-steps]')
    const glow = q(C, '[data-isc-glow]')
    const title = q(A, '.isc-title')
    const hand = q(A, '[data-isc-hand]')
    const boot = q(C, '[data-isc-boot]')
    const handImg = q(hand, 'img')
    const bootImg = q(boot, 'img')
    const B = ISC_BEATS

    let W = 0
    let H = 0
    let G = 24
    let portrait = false
    let wide: Box = { x: 0, y: 0, w: 0, h: 0 }
    let tall: Box = { x: 0, y: 0, w: 0, h: 0 }
    let insetW = 0

    const capPlace = () => {
      const narrowB = W < tall.w + 2 * 240 + G * 2
      return [
        { p: A, l: 0.04, t: 0.06, r: null, b: null, mw: portrait ? 0.84 : 0.44 },
        { p: A, l: portrait ? 0.08 : 0.34, t: null, r: null, b: 0.06, mw: portrait ? 0.84 : 0.46 },
        narrowB
          ? { p: Bp, l: 0.05, t: 0.05, r: null, b: null, mw: 0.84 }
          : { p: Bp, l: -0.04, t: 0.2, r: null, b: null, mw: 0.52, outside: 'left' },
        narrowB
          ? { p: Bp, l: null, t: null, r: 0.05, b: 0.05, mw: 0.86 }
          : { p: Bp, l: null, t: null, r: -0.04, b: 0.16, mw: 0.62, outside: 'right' },
        { p: C, l: 0.04, t: 0.06, r: null, b: null, mw: portrait ? 0.82 : 0.42 },
        { p: C, l: 0.04, t: null, r: null, b: 0.06, mw: portrait ? 0.82 : 0.42 },
      ] as { p: HTMLElement; l: number | null; t: number | null; r: number | null; b: number | null; mw: number; outside?: string }[]
    }

    const placeCaps = () => {
      const pl = capPlace()
      capRefs.current.forEach((el, i) => {
        const c = pl[i]
        if (!el || !c) return
        const pw = c.p === Bp ? tall.w : wide.w
        const ph = c.p === Bp ? tall.h : wide.h
        const mw = c.outside ? Math.min(280, (W - tall.w) / 2 - G - 12) : pw * c.mw
        el.style.maxWidth = Math.max(150, mw) + 'px'
        el.style.width = 'max-content'
        const bw = el.offsetWidth
        const bh = el.offsetHeight
        let x: number
        if (c.outside === 'left') x = -bw - 18
        else if (c.outside === 'right') x = pw + 18
        else x = c.l !== null ? c.l * pw : pw - (c.r || 0) * pw - bw
        const y = c.t !== null ? c.t * ph : ph - (c.b || 0) * ph - bh
        el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`
      })
    }

    const layout = () => {
      const r = stage.getBoundingClientRect()
      W = r.width
      H = r.height
      if (W <= 0 || H <= 0) return
      G = W < 640 ? 14 : 28
      portrait = W < H * 0.9
      root.style.setProperty('--isc-g', `${G}px`)
      track.style.height = `${H * 6}px`
      const top = 60
      const bottom = W < 640 ? 44 : 38
      const aw = W - G * 2
      const ah = H - top - bottom
      let fw = Math.min(aw, ah * 1.5)
      let fh = fw / 1.5
      if (portrait) {
        fw = aw
        fh = Math.min(ah, fw * 1.15)
      }
      wide = { x: (W - fw) / 2, y: top + (ah - fh) / 2, w: fw, h: fh }

      let tw = Math.min(aw, ah * 0.72)
      let th = tw / 0.72
      if (portrait) {
        tw = aw
        th = Math.min(ah, tw * 1.25)
      }
      tall = { x: (W - tw) / 2, y: top + (ah - th) / 2, w: tw, h: th }
      insetW = Math.max(88, Math.min(wide.w * (portrait ? 0.3 : 0.22), 210))
      root.style.setProperty('--isc-cap-fs', `${W < 640 ? 12 : W < 1100 ? 13 : 14}px`)

      for (const P of [A, C]) {
        P.style.width = `${wide.w}px`
        P.style.height = `${wide.h}px`
      }
      for (const [el, im] of [
        [hand, handImg],
        [boot, bootImg],
      ] as [HTMLElement, HTMLElement][]) {
        el.style.width = `${insetW}px`
        el.style.height = `${insetW}px`
        im.style.width = '100%'
        im.style.height = '100%'
        im.style.objectFit = 'cover'
      }

      title.style.fontSize = '64px'
      const tw0 = title.getBoundingClientRect().width || 240
      const maxTitlePx = Math.min((wide.w * 0.42 * 64) / tw0, wide.h * 0.12)
      title.style.fontSize = `${Math.max(20, maxTitlePx)}px`
      title.style.transform = `translate3d(${(wide.w * 0.05).toFixed(1)}px,${(wide.h * 0.78).toFixed(1)}px,0)`

      outroEl.style.top = `${H * 0.36}px`
      const ot = q(outroEl, '.isc-outro-t')
      ot.style.fontSize = `${Math.min(W * (portrait ? 0.075 : 0.045), H * 0.095)}px`
      placeCaps()
      wake()
    }

    let target = 0
    let p = 0
    const t0 = performance.now()
    let last = t0
    let raf = 0
    let inView = true
    let dirty = true

    const cam = (
      camEl: HTMLElement,
      img: HTMLElement,
      I: { w: number; h: number },
      fw: number,
      fh: number,
      z: number,
      fx: number,
      fy: number,
    ) => {
      const c = iscCover(I.w, I.h, fw, fh, z, fx, fy)
      camEl.style.width = `${c.w}px`
      camEl.style.height = `${c.h}px`
      camEl.style.transform = `translate3d(${c.x.toFixed(2)}px,${c.y.toFixed(2)}px,0)`
      img.style.width = `${c.w}px`
      img.style.height = `${c.h}px`
      return c
    }

    const place = (el: HTMLElement, x: number, y: number, extra = '') => {
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)${extra}`
    }

    const draw = (now: number) => {
      if (W <= 0 || H <= 0) return
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      p = still ? target : p + (target - p) * iscDamp(dt, 0.18)
      const intro = still ? 1 : iscClamp((now - t0) / 1000 / 1.4)

      // Panel I
      const open = iscEaseOut(iscSpan(intro, 0.02, 0.5))
      const aOut = iscEaseInOut(iscSpan(p, B.aOut[0], B.aOut[1]))
      A.style.clipPath = open < 1 ? `inset(0 0 ${((1 - open) * 100).toFixed(2)}% 0)` : ''
      place(A, wide.x, wide.y - aOut * (wide.y + wide.h + 40), ` rotateX(${(aOut * 30).toFixed(2)}deg)`)
      A.style.visibility = aOut >= 1 ? 'hidden' : 'visible'
      const zA =
        iscLerp(1.2, 1.05, iscEaseOut(iscSpan(intro, 0.05, 0.9))) -
        0.05 * iscEaseInOut(iscSpan(p, B.pullBack[0], B.pullBack[1])) +
        0.05 * iscSpan(p, B.pullBack[1], B.aOut[1])
      cam(aCam, aImg, WALK, wide.w, wide.h, Math.max(1, zA), WALK.fx, WALK.fy)

      const handK = iscEaseOut(iscSpan(p, B.handIn[0], B.handIn[1]))
      place(
        hand,
        -Math.min(insetW * 0.22, wide.x - 8) - (1 - handK) * (wide.x + insetW * 1.2),
        wide.h * 0.46,
        ` rotate(${((1 - handK) * -10 - 2).toFixed(2)}deg)`,
      )
      hand.style.visibility = handK > 0 ? 'visible' : 'hidden'

      // Panel II (portrait card grows from inset)
      const faceK = iscEaseOut(iscSpan(p, B.faceIn[0], B.faceIn[1]))
      const grow = iscEaseInOut(iscSpan(p, B.faceGrow[0], B.faceGrow[1]))
      const bOut = iscEaseInOut(iscSpan(p, B.bOut[0], B.bOut[1]))
      const iw = insetW * 1.05
      const ih = iw * 1.25
      const ix =
        wide.x +
        wide.w -
        iw +
        Math.min(iw * 0.22, W - wide.x - wide.w - 8) +
        (1 - faceK) * (W - wide.x - wide.w + iw * 1.2)
      const iy = wide.y + wide.h * 0.34
      const bx = iscLerp(ix, tall.x, grow)
      const by = iscLerp(iy, tall.y, grow) - bOut * (tall.y + tall.h + 40)
      const bw = iscLerp(iw, tall.w, grow)
      const bh = iscLerp(ih, tall.h, grow)
      Bp.style.width = `${bw}px`
      Bp.style.height = `${bh}px`
      place(Bp, bx, by, ` rotate(${((1 - grow) * 3).toFixed(2)}deg) rotateX(${(bOut * 26).toFixed(2)}deg)`)
      Bp.style.visibility = faceK > 0 && bOut < 1 ? 'visible' : 'hidden'
      const zB = iscLerp(1.65, 1.0, grow) + 0.05 * iscSpan(p, B.faceGrow[1], B.bOut[0])
      cam(bCam, bImg, FACE, bw, bh, zB, iscLerp(0.54, FACE.fx, grow), iscLerp(0.32, FACE.fy, grow))

      // Panel III (Night studio & warm lamp glow)
      const cIn = iscEaseOut(iscSpan(p, B.cIn[0], B.cIn[1]))
      const pushT = iscSpan(p, B.push[0], B.push[1])
      const push = pushT * pushT
      const aim = iscEaseInOut(pushT)
      place(C, wide.x, wide.y + (1 - cIn) * (H - wide.y + 40), ` rotateX(${((1 - cIn) * -16).toFixed(2)}deg)`)
      C.style.visibility = cIn > 0 ? 'visible' : 'hidden'
      const zC = 1.0 + 1.55 * push
      const cc = cam(cCam, cImg, STEPS, wide.w, wide.h, zC, iscLerp(STEPS.fx, DISC.x, aim), iscLerp(STEPS.fy, DISC.y, aim))
      const blur = iscSpan(pushT, 0.3, 1) * 7
      cImg.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : ''

      const rise = iscEaseOut(iscSpan(p, B.moonRise[0], B.moonRise[1]))
      glow.style.width = `${cc.w * 0.28}px`
      glow.style.height = `${cc.w * 0.28}px`
      glow.style.opacity = String(0.15 + rise * 0.75)
      place(glow, cc.w * 0.56, cc.h * 0.28)

      const bootK = iscEaseOut(iscSpan(p, B.bootIn[0], B.bootIn[1]))
      place(
        boot,
        wide.w -
          insetW +
          Math.min(insetW * 0.22, W - wide.x - wide.w - 8) +
          (1 - bootK) * (W - wide.x - wide.w + insetW * 1.3),
        wide.h * 0.42,
        ` rotate(${((1 - bootK) * 10 + 2).toFixed(2)}deg)`,
      )
      boot.style.visibility = bootK > 0 ? 'visible' : 'hidden'

      // Accent disc flood into outro
      const flood = iscEaseInOut(iscSpan(p, B.flood[0], B.flood[1]))
      if (cIn >= 1 && p >= B.flood[0]) {
        const cx = wide.x + cc.x + DISC.x * cc.w
        const cy = wide.y + cc.y + DISC.y * cc.h
        const r0 = DISC.r * cc.w
        const far =
          Math.max(
            Math.hypot(cx, cy),
            Math.hypot(W - cx, cy),
            Math.hypot(cx, H - cy),
            Math.hypot(W - cx, H - cy),
          ) + 8
        const r = iscLerp(r0, far, flood)
        disc.style.width = `${r * 2}px`
        disc.style.height = `${r * 2}px`
        place(disc, cx - r, cy - r)
        disc.style.visibility = 'visible'
      } else {
        disc.style.visibility = 'hidden'
      }

      const oi = iscEaseOut(iscSpan(p, B.outro[0], B.outro[1]))
      outroEl.style.opacity = String(oi)
      outroEl.style.transform = `translate3d(0,${((1 - oi) * 20).toFixed(1)}px,0)`
      outroEl.style.visibility = oi > 0 ? 'visible' : 'hidden'
      root.style.setProperty('--isc-ink-ui', flood >= 0.75 ? 'var(--on-accent)' : 'var(--ink)')

      // Captions typewriter
      capRefs.current.forEach((el, i) => {
        const span = typedRefs.current[i]
        if (!el || !span) return
        const [a, b] = B.cap[i]
        let t = iscSpan(p, a, b)
        if (i === 0) t = Math.max(t, iscSpan(intro, 0.55, 1))
        if (i === 2 || i === 3) t = grow >= 1 ? t : 0
        const text = captions[i] || ''
        const n = iscTyped(text.length, t)
        if (span.dataset.n !== String(n)) {
          span.dataset.n = String(n)
          if (span.firstChild) {
            span.firstChild.nodeValue = text.slice(0, n)
          } else {
            span.appendChild(document.createTextNode(text.slice(0, n)))
          }
        }
        const caret = span.nextElementSibling as HTMLElement | null
        if (caret) caret.style.display = !still && t > 0 && t < 1 ? 'inline-block' : 'none'
        el.style.visibility = t > 0 ? 'visible' : 'hidden'
      })

      if (chRef.current) {
        const ch = p < B.aOut[1] ? 'I' : p < B.cIn[0] ? 'II' : 'III'
        if (chRef.current.dataset.ch !== ch) {
          chRef.current.dataset.ch = ch
          chRef.current.textContent = `${chapterPrefix} ${ch} / III`
        }
      }
      if (hintRef.current) {
        hintRef.current.style.opacity = String(0.85 * iscSpan(intro, 0.75, 1) * (1 - iscSpan(p, 0.01, 0.05)))
      }

      const introSettled = still || now - t0 >= 1500
      const scrollSettled = still || Math.abs(target - p) < 0.0004
      dirty = !introSettled || !scrollSettled
    }

    const tick = (now: number) => {
      raf = 0
      draw(now)
      if (inView && !document.hidden && dirty) {
        raf = requestAnimationFrame(tick)
      }
    }

    const wake = () => {
      dirty = true
      if (raf === 0 && inView && !document.hidden) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }

    const onScroll = () => {
      const max = scroller.scrollHeight - scroller.clientHeight
      target = max > 0 ? scroller.scrollTop / max : 0
      wake()
    }

    const ro = new ResizeObserver(layout)
    ro.observe(stage)
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      if (inView) wake()
    })
    io.observe(root)
    const onVisibility = () => {
      if (!document.hidden) wake()
    }
    const unsubGate = env.subscribe((_gate, input) => {
      still = resolveStoryGate(input) === 'static'
      wake()
    })

    scroller.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    layout()
    if (document.fonts) document.fonts.ready.then(layout)

    return () => {
      if (raf !== 0) cancelAnimationFrame(raf)
      unsubGate()
      ro.disconnect()
      io.disconnect()
      scroller.removeEventListener('scroll', onScroll)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [captions, chapterPrefix, name, assets])

  const cap = (i: number) => (
    <p
      key={i}
      dir={dir}
      ref={(el) => {
        capRefs.current[i] = el
      }}
      className={cn(
        'isc-cap',
        isArabic ? 'font-[family-name:var(--font-body-arabic)]' : 'font-[family-name:var(--font-body-latin)]',
      )}
      style={{ visibility: 'hidden' }}
    >
      <span className="isc-sr">{captions[i]}</span>
      <span className="isc-ghost" aria-hidden="true">
        {captions[i]}
      </span>
      <span aria-hidden="true">
        <span
          ref={(el) => {
            typedRefs.current[i] = el
          }}
        />
        <i className="isc-caret" />
      </span>
    </p>
  )

  return (
    <div
      ref={rootRef}
      dir="ltr"
      className={cn('isc-root bg-bg text-ink', className)}
      style={{ height }}
      data-audit-noscroll=""
    >
      <style>{ISC_CSS}</style>
      {/* Screen-reader and no-JS complete story fallback */}
      <div className="isc-sr" dir={dir}>
        <p>{captions.join(' ')}</p>
        <p>{outroTitle}</p>
      </div>
      <div ref={scrollRef} className="isc-scroll" data-isc-scroller="">
        <div ref={trackRef} className="isc-track" style={{ height: '600%' }}>
          <div ref={stageRef} className="isc-stage" style={{ height }}>
            <div className="isc-grain" />

            {/* Panel I: empty morning studio */}
            <div ref={aRef} className="isc-panel" role="img" aria-label={panelAlts[0]}>
              <div className="isc-frame">
                <div className="isc-cam">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="isc-img"
                    src={`${assets}panel-desk.jpg`}
                    alt=""
                    style={{ maxWidth: 'none', left: 0, top: 0 }}
                  />
                </div>
                <p aria-hidden="true" dir={dir} className="isc-title">
                  {name}
                </p>
              </div>
              <div className="isc-inset" data-isc-hand="" style={{ visibility: 'hidden' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="isc-img"
                  src={`${assets}inset-sketch.jpg`}
                  alt=""
                  style={{ maxWidth: 'none', left: 0, top: 0 }}
                />
              </div>
              {cap(0)}
              {cap(1)}
            </div>

            {/* Panel II: Adham Concept-C portrait */}
            <div ref={bRef} className="isc-panel" role="img" aria-label={panelAlts[1]} style={{ visibility: 'hidden', zIndex: 8 }}>
              <div className="isc-frame">
                <div className="isc-cam">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="isc-img"
                    src={`${assets}panel-portrait.jpg`}
                    alt=""
                    style={{ maxWidth: 'none', left: 0, top: 0 }}
                  />
                </div>
              </div>
              {cap(2)}
              {cap(3)}
            </div>

            {/* Panel III: Midnight desk + glowing lamp */}
            <div ref={cRef} className="isc-panel" role="img" aria-label={panelAlts[2]} style={{ visibility: 'hidden', zIndex: 9 }}>
              <div className="isc-frame">
                <div className="isc-cam">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="isc-img"
                    data-isc-steps=""
                    src={`${assets}panel-night.jpg`}
                    alt=""
                    style={{ maxWidth: 'none', left: 0, top: 0 }}
                  />
                  <div className="isc-glow" data-isc-glow="" />
                </div>
              </div>
              <div className="isc-inset" data-isc-boot="" style={{ visibility: 'hidden' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="isc-img"
                  src={`${assets}inset-keyboard.jpg`}
                  alt=""
                  style={{ maxWidth: 'none', left: 0, top: 0 }}
                />
              </div>
              {cap(4)}
              {cap(5)}
            </div>

            <div ref={discRef} className="isc-disc" style={{ visibility: 'hidden' }} />
            <p ref={outroRef} dir={dir} className="isc-outro" style={{ visibility: 'hidden' }}>
              <span className="isc-outro-t">{outroTitle}</span>
              <span className="isc-outro-s">{outroSubtitle}</span>
            </p>

            <div dir={dir} className="isc-header">
              <span ref={chRef} className="isc-ch" style={{ color: 'var(--isc-ink-ui, var(--ink))' }}>
                {chapterPrefix} I / III
              </span>
              <Link className="isc-cta" href={cta.href}>
                {cta.label}
              </Link>
            </div>
            <span
              ref={hintRef}
              dir={dir}
              className="isc-hint"
              aria-hidden="true"
              style={{ opacity: 0 }}
            >
              {scrollHint}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default InkwellScrollComic
