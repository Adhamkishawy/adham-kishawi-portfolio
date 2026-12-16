'use client'

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { domAnimation, LazyMotion, m, useMotionValue, useSpring, useTransform } from 'motion/react'

import { motionEnvironment, resolveMotionGate, type MotionGate } from '@/lib/motion-gating'
import type { AmbientEffectsLevel, SeasonId } from '@/lib/seasons'

/**
 * Loop states, mirrored onto `data-loops` on the scene root. The CSS in
 * globals.css (`.studio-scene[data-loops=…]`) owns every ambient loop:
 * - `run`   → loops play (gate full, on screen, tab visible);
 * - `rest`  → loops keep their place but pause (off screen / hidden tab);
 * - `still` → no loop at all, the art shows its calm final state
 *             (reduced motion, save-data, ambient pause, dashboard 'off',
 *             and the server render before hydration).
 */
type LoopState = 'run' | 'rest' | 'still'

/**
 * Pointer depth (desktop fine pointer only): far layers drift a touch away
 * from the pointer, near layers a touch toward it. Max 6 px. The spring is
 * deliberately over-damped (ζ ≈ 1.4) so it eases in and settles without any
 * overshoot — a slow camera, never a wobble.
 */
const DEPTH_SPRING = { stiffness: 60, damping: 22, mass: 1 } as const

function useStudioParallax(ref: React.RefObject<HTMLDivElement | null>, active: boolean) {
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const smoothX = useSpring(rawX, DEPTH_SPRING)
  const smoothY = useSpring(rawY, DEPTH_SPRING)

  const windowX = useTransform(smoothX, [-1, 1], [3, -3])
  const windowY = useTransform(smoothY, [-1, 1], [2, -2])
  const shelfX = useTransform(smoothX, [-1, 1], [2.5, -2.5])
  const shelfY = useTransform(smoothY, [-1, 1], [1.5, -1.5])
  const deskX = useTransform(smoothX, [-1, 1], [-3, 3])
  const deskY = useTransform(smoothY, [-1, 1], [-1.5, 1.5])
  const adhamX = useTransform(smoothX, [-1, 1], [-6, 6])
  const adhamY = useTransform(smoothY, [-1, 1], [-3, 3])

  useEffect(() => {
    const el = ref.current
    if (!el || !active || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      rawX.set(0)
      rawY.set(0)
      return
    }
    // Touch and coarse pointers get no depth at all.
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return

    const hero = el.closest('section') ?? el
    // One rect read per frame at most (rAF-coalesced), never per pointer event.
    let frame = 0
    let lastX = 0
    let lastY = 0
    const apply = () => {
      frame = 0
      const r = hero.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) return
      rawX.set(Math.min(1, Math.max(-1, ((lastX - r.left) / r.width) * 2 - 1)))
      rawY.set(Math.min(1, Math.max(-1, ((lastY - r.top) / r.height) * 2 - 1)))
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      lastX = e.clientX
      lastY = e.clientY
      if (!frame) frame = window.requestAnimationFrame(apply)
    }
    const onLeave = () => {
      if (frame) window.cancelAnimationFrame(frame)
      frame = 0
      rawX.set(0)
      rawY.set(0)
    }

    hero.addEventListener('pointermove', onMove, { passive: true })
    hero.addEventListener('pointerleave', onLeave, { passive: true })
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      hero.removeEventListener('pointermove', onMove)
      hero.removeEventListener('pointerleave', onLeave)
    }
  }, [ref, active, rawX, rawY])

  return { windowX, windowY, shelfX, shelfY, deskX, deskY, adhamX, adhamY }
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

/** Winter: a few flakes falling slowly past the window glass. */
const WINDOW_SNOW = [
  { start: '24%', dur: 8.5, delay: -1.2 },
  { start: '38%', dur: 10, delay: -6.4 },
  { start: '56%', dur: 9.2, delay: -3.1 },
  { start: '72%', dur: 11, delay: -8.3 },
] as const

/**
 * Dust motes drifting in the morning window beam (scene %, very slow, 12).
 * Each drifts a few pixels and fades in and out on its own long cycle;
 * negative delays start them mid-drift so nothing "launches" on load.
 */
const DUST_MOTES = [
  { x: 9, y: 30, dx: 14, dy: 10, s: 2.5, o: 0.7, dur: 19, delay: -3 },
  { x: 14, y: 44, dx: 10, dy: -8, s: 2, o: 0.55, dur: 23, delay: -11 },
  { x: 19, y: 24, dx: 16, dy: 12, s: 1.5, o: 0.6, dur: 17, delay: -7 },
  { x: 22, y: 52, dx: 12, dy: 6, s: 2.5, o: 0.5, dur: 26, delay: -15 },
  { x: 26, y: 36, dx: -10, dy: 12, s: 2, o: 0.65, dur: 21, delay: -2 },
  { x: 30, y: 28, dx: 14, dy: 8, s: 1.5, o: 0.55, dur: 18, delay: -9 },
  { x: 33, y: 47, dx: 12, dy: -10, s: 2, o: 0.6, dur: 24, delay: -18 },
  { x: 37, y: 39, dx: 16, dy: 10, s: 2.5, o: 0.45, dur: 27, delay: -5 },
  { x: 41, y: 55, dx: 10, dy: 8, s: 1.5, o: 0.55, dur: 20, delay: -13 },
  { x: 12, y: 60, dx: 12, dy: -6, s: 2, o: 0.5, dur: 25, delay: -20 },
  { x: 28, y: 62, dx: 14, dy: 6, s: 1.5, o: 0.5, dur: 22, delay: -8 },
  { x: 44, y: 33, dx: 10, dy: 12, s: 2, o: 0.45, dur: 28, delay: -16 },
] as const

/** Three thin steam wisps above the mug, offset in phase. */
const STEAM_WISPS = [
  { d: 'M20 58 C 16 48, 24 40, 19 30 S 22 14, 18 4', delay: 0 },
  { d: 'M14 58 C 11 49, 17 42, 13 33 S 15 19, 11 10', delay: -2.1 },
  { d: 'M26 58 C 29 49, 23 41, 27 32 S 24 18, 28 8', delay: -4.2 },
] as const

export interface BrushaStudioHeroSceneProps {
  variant: 'desktop' | 'mobile'
  season: SeasonId
  ambientEffects?: AmbientEffectsLevel
}

/**
 * The hero studio scene (`dir="ltr"`, never mirrored — light comes from the
 * window, which is physically on the left of the painting).
 *
 * Tone (docs/rnd/05-studio-day-direction.md §4b): calm and cinematic.
 * - Entrance (CSS, from first paint, every visit): a cool dawn veil lifts while
 *   a warm morning beam slides in from the window and settles.
 * - Ambient loops (CSS, compositor-only, gated by `data-loops`): thin steam
 *   wisps, a breathing monitor glow with the last code block typing in, dust
 *   motes in the beam, winter snow past the glass.
 * - Depth: a small over-damped pointer parallax on fine pointers only.
 * No bobbing, wobble, pops, twinkle or hover gags on the props.
 */
export default function BrushaStudioHeroScene({
  variant,
  season,
  ambientEffects = 'subtle',
}: BrushaStudioHeroSceneProps) {
  const sceneRef = useRef<HTMLDivElement>(null)
  const [gate, setGate] = useState<MotionGate>('static')
  const [inView, setInView] = useState(true)
  const [tabVisible, setTabVisible] = useState(true)
  const [adhamHover, setAdhamHover] = useState(false)

  const isNight = useSyncExternalStore(subscribeAppearance, readIsNight, () => false)
  const loopsEnabled = ambientEffects !== 'off' && gate === 'full'

  useEffect(() => {
    const env = motionEnvironment()
    queueMicrotask(() => setGate(resolveMotionGate(env.read())))
    return env.subscribe(setGate)
  }, [])

  useEffect(() => {
    const el = sceneRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) setInView(entry.isIntersecting)
      },
      { threshold: 0.05 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const onVis = () => setTabVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const loopState: LoopState = !loopsEnabled ? 'still' : inView && tabVisible ? 'run' : 'rest'
  const { windowX, windowY, shelfX, shelfY, deskX, deskY, adhamX, adhamY } = useStudioParallax(
    sceneRef,
    loopState === 'run',
  )

  const showWinter = season === 'winter' && ambientEffects !== 'off'

  return (
    <LazyMotion features={domAnimation}>
      <div
        ref={sceneRef}
        data-loops={loopState}
        className="studio-scene relative mx-auto w-full max-w-[44rem] select-none"
        style={{ aspectRatio: variant === 'desktop' ? '14 / 11' : '15 / 11' }}
      >
        <div className="relative h-full w-full">
          {/* Soft grounded floor shadow beneath desk & Adham */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute start-[7%] end-[3%] bottom-[2%] h-[9%] rounded-full bg-ink/12 blur-[10px]"
          />

          {/* 1. Arched studio window */}
          <m.div style={{ x: windowX, y: windowY }} className="absolute start-[1%] top-[2%] w-[31%]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/studio/hero-window.png"
              alt=""
              width={427}
              height={640}
              decoding="async"
              className="block h-auto w-full select-none transition-[filter] duration-500"
              style={{ filter: isNight ? 'brightness(0.76) saturate(0.88)' : 'none' }}
            />

            {/* Night: a still moon and a few stars in the pane (no twinkle). */}
            {isNight ? (
              <svg
                viewBox="0 0 100 140"
                aria-hidden="true"
                className="pointer-events-none absolute start-[18%] top-[14%] h-[52%] w-[64%] opacity-85"
              >
                <circle cx="28" cy="24" r="2.2" fill="#fde68a" />
                <circle cx="64" cy="34" r="1.8" fill="#ffffff" />
                <circle cx="42" cy="54" r="1.6" fill="#fde68a" />
                <path d="M72 16 a 10 10 0 1 0 11 11 a 8 8 0 1 1 -11 -11 Z" fill="#fde68a" />
              </svg>
            ) : null}

            {/* Winter: flakes falling slowly past the glass */}
            {showWinter ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute start-[18%] top-[16%] h-[62%] w-[64%] overflow-hidden"
              >
                {WINDOW_SNOW.map((sf, idx) => (
                  <span
                    key={idx}
                    style={
                      {
                        left: sf.start, // logical-css-ignore: inside the fixed dir=ltr illustration
                        top: '6%',
                        '--loop-dur': `${sf.dur}s`,
                        '--loop-delay': `${sf.delay}s`,
                      } as CSSProperties
                    }
                    className="studio-snowflake absolute size-1.5 rounded-full bg-white shadow-[0_0_4px_rgba(255,255,255,0.85)]"
                  />
                ))}
              </div>
            ) : null}
          </m.div>

          {/* 2. Wall bookshelf with trailing ivy (still — no breathing) */}
          <m.div style={{ x: shelfX, y: shelfY }} className="absolute start-[43%] top-[0%] w-[35%]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/studio/hero-shelf.png"
              alt=""
              width={640}
              height={380}
              decoding="async"
              className="block h-auto w-full select-none"
            />
          </m.div>

          {/* 3. Desk + monitor + notebook + mug */}
          <m.div
            style={{ x: deskX, y: deskY }}
            className="absolute start-[0%] bottom-[1%] z-10 w-[68%]"
          >
            {/* Monitor glow: a cool halo BEHIND the desk art, breathing slowly
                on the wall around the screen (stronger at night). */}
            <div aria-hidden="true" className="studio-monitor-glow pointer-events-none absolute -z-10" />

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/studio/hero-desk.png"
              alt=""
              width={704}
              height={674}
              decoding="sync"
              className="block h-auto w-full select-none"
            />

            {/* The last code block types in line by line, holds, then clears:
                a pane-coloured cover that steps away (geometry matches the
                painted pane of hero-desk.png at 704×674). */}
            <span aria-hidden="true" className="studio-code-cover pointer-events-none absolute" />
            <span aria-hidden="true" className="studio-code-caret pointer-events-none absolute" />

            {/* Steam: three thin wisps rising from the mug and thinning out */}
            <svg
              viewBox="0 0 40 60"
              aria-hidden="true"
              className="studio-steam pointer-events-none absolute overflow-visible"
            >
              {STEAM_WISPS.map((wisp, idx) => (
                <path
                  key={idx}
                  d={wisp.d}
                  className="studio-steam-wisp"
                  style={{ '--loop-delay': `${wisp.delay}s` } as CSSProperties}
                  fill="none"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              ))}
            </svg>
          </m.div>

          {/* 4. Brass desk lamp + its night light cone (static; no hover wobble) */}
          <div className="pointer-events-none absolute start-[53%] bottom-[34%] z-10 w-[18%]">
            <div
              aria-hidden="true"
              className="studio-lamp-glow pointer-events-none absolute -start-[72%] top-[22%] h-[95%] w-[145%] rounded-full blur-2xl transition-opacity duration-500"
              style={{
                background:
                  'radial-gradient(ellipse at 64% 18%, rgba(251, 197, 72, 0.72) 0%, rgba(251, 197, 72, 0.25) 48%, transparent 78%)',
              }}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/studio/hero-lamp.png"
              alt=""
              width={418}
              height={640}
              decoding="async"
              className="relative block h-auto w-full select-none"
            />
          </div>

          {/* 5. Adham (Concept-C figure, kept as is until the painted figure
              lands). Hover only crossfades the existing shades pose — no pop. */}
          <m.div
            style={{ x: adhamX, y: adhamY }}
            className="absolute end-[0%] bottom-[1%] z-20 w-[35%] sm:w-[34%]"
          >
            <div
              onPointerEnter={() => setAdhamHover(true)}
              onPointerLeave={() => setAdhamHover(false)}
              className="relative"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/studio/adham-hero-wave.png"
                alt=""
                width={560}
                height={660}
                fetchPriority="high"
                decoding="sync"
                className="block h-auto w-full select-none object-contain transition-opacity duration-300"
                style={{ opacity: adhamHover ? 0 : 1 }}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/studio/adham-hero-shades.png"
                alt=""
                width={560}
                height={660}
                decoding="async"
                className="pointer-events-none absolute inset-0 block h-auto w-full select-none object-contain transition-opacity duration-300"
                style={{ opacity: adhamHover ? 1 : 0 }}
              />
            </div>
          </m.div>

          {/* 6. Morning light (above everything; never mirrored): a cool dawn
              veil lifts as a warm beam slides in from the window and settles.
              Dust motes drift inside the beam. Day mood only. */}
          <div aria-hidden="true" className="studio-dawn-veil pointer-events-none absolute inset-0 z-30" />
          <div
            aria-hidden="true"
            className="studio-morning-light pointer-events-none absolute inset-0 z-30 overflow-hidden"
          >
            <div className="studio-morning-beam absolute" />
            <div className="studio-dust absolute inset-0">
              {DUST_MOTES.map((mote, idx) => (
                <span
                  key={idx}
                  className="studio-dust-mote absolute rounded-full"
                  style={
                    {
                      left: `${mote.x}%`, // logical-css-ignore: inside the fixed dir=ltr illustration
                      top: `${mote.y}%`,
                      width: `${mote.s}px`,
                      height: `${mote.s}px`,
                      '--mote-dx': `${mote.dx}px`,
                      '--mote-dy': `${mote.dy}px`,
                      '--mote-o': mote.o,
                      '--loop-dur': `${mote.dur}s`,
                      '--loop-delay': `${mote.delay}s`,
                    } as CSSProperties
                  }
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </LazyMotion>
  )
}
