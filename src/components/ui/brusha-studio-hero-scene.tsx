'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  domAnimation,
  LazyMotion,
  m,
  MotionConfig,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react'
import type { Transition, Variants } from 'motion/react'

import { motionEnvironment, resolveMotionGate, type MotionGate } from '@/lib/motion-gating'
import type { AmbientEffectsLevel, SeasonId } from '@/lib/seasons'

const LOOPS_RUN = 'run'
const LOOPS_REST = 'rest'
const LOOPS_STILL = 'still'
const EASE_OUT = [0.22, 1, 0.36, 1] as const
const SETTLE: Transition = { duration: 0.42, ease: EASE_OUT }

const CURSOR_VARIANTS: Variants = {
  [LOOPS_RUN]: {
    opacity: [1, 0.12, 1],
    transition: { duration: 0.95, repeat: Infinity, ease: 'linear' },
  },
  [LOOPS_REST]: { opacity: 1, transition: { duration: 0 } },
  [LOOPS_STILL]: { opacity: 1, transition: { duration: 0 } },
}

const STEAM_VARIANTS: Variants = {
  [LOOPS_RUN]: {
    transform: ['translateY(2px)', 'translateY(-7px)', 'translateY(2px)'],
    opacity: [0.42, 0.9, 0.42],
    transition: { duration: 2.5, repeat: Infinity, ease: 'easeInOut' },
  },
  [LOOPS_REST]: { transform: 'translateY(0px)', opacity: 0.65, transition: { duration: 0 } },
  [LOOPS_STILL]: { transform: 'translateY(0px)', opacity: 0.65, transition: { duration: 0 } },
}

const SHELF_BREATHE_VARIANTS: Variants = {
  [LOOPS_RUN]: {
    transform: ['translateY(0px) rotate(-0.4deg)', 'translateY(-3px) rotate(0.4deg)', 'translateY(0px) rotate(-0.4deg)'],
    transition: { duration: 4.8, repeat: Infinity, ease: 'easeInOut' },
  },
  [LOOPS_REST]: { transform: 'translateY(0px) rotate(0deg)', transition: { duration: 0 } },
  [LOOPS_STILL]: { transform: 'translateY(0px) rotate(0deg)', transition: { duration: 0 } },
}

const STAR_TWINKLE_VARIANTS: Variants = {
  [LOOPS_RUN]: {
    opacity: [0.4, 1, 0.4],
    scale: [0.92, 1.12, 0.92],
    transition: { duration: 2.8, repeat: Infinity, ease: 'easeInOut' },
  },
  [LOOPS_REST]: { opacity: 0.85, scale: 1, transition: { duration: 0 } },
  [LOOPS_STILL]: { opacity: 0.85, scale: 1, transition: { duration: 0 } },
}

function useStudioParallax(ref: React.RefObject<HTMLDivElement | null>, active: boolean) {
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const smoothX = useSpring(rawX, { stiffness: 150, damping: 24, mass: 0.6 })
  const smoothY = useSpring(rawY, { stiffness: 150, damping: 24, mass: 0.6 })

  const windowX = useTransform(smoothX, [-1, 1], [3, -3])
  const windowY = useTransform(smoothY, [-1, 1], [2, -2])
  const deskX = useTransform(smoothX, [-1, 1], [-2.5, 2.5])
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
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return

    const hero = el.closest('section') ?? el
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const r = hero.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) return
      rawX.set(Math.min(1, Math.max(-1, ((e.clientX - r.left) / r.width) * 2 - 1)))
      rawY.set(Math.min(1, Math.max(-1, ((e.clientY - r.top) / r.height) * 2 - 1)))
    }
    const onLeave = () => {
      rawX.set(0)
      rawY.set(0)
    }

    hero.addEventListener('pointermove', onMove, { passive: true })
    hero.addEventListener('pointerleave', onLeave, { passive: true })
    return () => {
      hero.removeEventListener('pointermove', onMove)
      hero.removeEventListener('pointerleave', onLeave)
    }
  }, [ref, active, rawX, rawY])

  return { windowX, windowY, deskX, deskY, adhamX, adhamY }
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

const WINDOW_SNOW = [
  { start: '24%', dur: 3.9, delay: 0 },
  { start: '38%', dur: 4.6, delay: 0.8 },
  { start: '56%', dur: 4.1, delay: 0.3 },
  { start: '72%', dur: 4.9, delay: 1.4 },
] as const

export interface BrushaStudioHeroSceneProps {
  variant: 'desktop' | 'mobile'
  season: SeasonId
  ambientEffects?: AmbientEffectsLevel
}

/**
 * Unboxed High-Craft Interactive Studio Scene (`dir="ltr"`, transparent background):
 * Assembles isolated cel-shaded studio illustrations (`hero-window.png`,
 * `hero-shelf.png`, `hero-desk.png`, `hero-lamp.png`, and Adham's
 * Concept-C poses) directly onto the room wall with ZERO card box wrapper.
 * Every prop moves independently on cursor gaze, hover, Winter snowfall, and Night
 * `.studio-lamp-glow` illumination while keeping Adham's outfit & eyes pure white.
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

  const isReduced = !loopsEnabled
  const loopState = isReduced ? LOOPS_STILL : inView && tabVisible ? LOOPS_RUN : LOOPS_REST
  const { windowX, windowY, deskX, deskY, adhamX, adhamY } = useStudioParallax(
    sceneRef,
    !isReduced && inView && tabVisible,
  )

  const showWinter = season === 'winter' && ambientEffects !== 'off'

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <div
          ref={sceneRef}
          className="relative mx-auto w-full max-w-[44rem] select-none"
          style={{ aspectRatio: variant === 'desktop' ? '14 / 11' : '15 / 11' }}
        >
          <m.div animate={loopState} className="relative h-full w-full">
            {/* Soft grounded floor shadow beneath desk & Adham */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute start-[7%] end-[3%] bottom-[2%] h-[9%] rounded-full bg-ink/12 blur-[10px]"
            />

            {/* 1. Arched Cairo Studio Window floating cleanly on the wall */}
            <m.div
              style={{ x: windowX, y: windowY }}
              whileHover={{ scale: 1.02, transition: SETTLE }}
              className="absolute start-[1%] top-[2%] w-[31%] cursor-pointer"
            >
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

              {/* Night-sky mood veil + moonlit stars inside the windowpane */}
              {isNight ? (
                <m.svg
                  viewBox="0 0 100 140"
                  aria-hidden="true"
                  variants={STAR_TWINKLE_VARIANTS}
                  className="pointer-events-none absolute start-[18%] top-[14%] h-[52%] w-[64%]"
                >
                  <circle cx="28" cy="24" r="2.2" fill="#fde68a" />
                  <circle cx="64" cy="34" r="1.8" fill="#ffffff" />
                  <circle cx="42" cy="54" r="1.6" fill="#fde68a" />
                  <path d="M72 16 a 10 10 0 1 0 11 11 a 8 8 0 1 1 -11 -11 Z" fill="#fde68a" />
                </m.svg>
              ) : null}

              {/* Winter snowflakes drifting softly inside window glass */}
              {showWinter ? (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute start-[18%] top-[16%] h-[62%] w-[64%] overflow-hidden"
                >
                  {WINDOW_SNOW.map((sf, idx) => (
                    <m.span
                      key={idx}
                      animate={
                        loopState === LOOPS_RUN
                          ? { y: ['0%', '480%'], opacity: [0, 0.9, 0] }
                          : { y: '140%', opacity: 0.7 }
                      }
                      transition={
                        loopState === LOOPS_RUN
                          ? { duration: sf.dur, delay: sf.delay, repeat: Infinity, ease: 'linear' }
                          : { duration: 0 }
                      }
                      style={{ left: sf.start, top: '6%' }} /* logical-css-ignore: inside fixed dir=ltr illustration viewport */
                      className="absolute size-1.5 rounded-full bg-white shadow-[0_0_4px_rgba(255,255,255,0.85)]"
                    />
                  ))}
                </div>
              ) : null}
            </m.div>

            {/* 2. Floating Wall Bookshelf & Living Trailing Ivy */}
            <m.div
              variants={SHELF_BREATHE_VARIANTS}
              whileHover={{ y: -5, rotate: -1, transition: SETTLE }}
              className="absolute start-[43%] top-[0%] w-[35%] cursor-pointer"
            >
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

            {/* 3. Hand-Inked Oak Studio Workbench + Monitor + Notebook + Mug */}
            <m.div
              style={{ x: deskX, y: deskY }}
              whileHover={{ y: -2, transition: SETTLE }}
              className="absolute start-[0%] bottom-[1%] z-10 w-[68%] cursor-pointer"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/studio/hero-desk.png"
                alt=""
                width={704}
                height={674}
                decoding="sync"
                className="block h-auto w-full select-none"
              />

              {/* Live blinking terminal cursor aligned inside monitor code pane */}
              <m.span
                aria-hidden="true"
                variants={CURSOR_VARIANTS}
                className="pointer-events-none absolute start-[48%] top-[23%] h-[1.4%] w-[1.4%] rounded-[1px] bg-[#65b880]"
              />

              {/* Animated rising steam curls drifting above the ceramic mug */}
              <m.svg
                viewBox="0 0 36 36"
                aria-hidden="true"
                variants={STEAM_VARIANTS}
                className="pointer-events-none absolute start-[72%] top-[33%] h-[10%] w-[6.5%] overflow-visible"
              >
                <g fill="none" stroke="#ec6c54" strokeWidth="2.1" strokeLinecap="round" opacity="0.72">
                  <path d="M12 26c-2-5 2-9 0-15" />
                  <path d="M22 28c-2-5 2-9 0-16" />
                </g>
              </m.svg>
            </m.div>

            {/* 4. Articulated Brass Architect Desk Lamp + `.studio-lamp-glow` Night Light Cone */}
            <div className="pointer-events-none absolute start-[53%] bottom-[34%] z-10 w-[18%]">
              {/* Warm amber glow cone spilling onto desk in Night mode (`us1-studio-hero.spec.ts`) */}
              <div
                aria-hidden="true"
                className="studio-lamp-glow pointer-events-none absolute -start-[72%] top-[22%] h-[95%] w-[145%] rounded-full blur-2xl transition-opacity duration-500"
                style={{
                  background:
                    'radial-gradient(ellipse at 64% 18%, rgba(251, 197, 72, 0.72) 0%, rgba(251, 197, 72, 0.25) 48%, transparent 78%)',
                }}
              />
              <m.div
                whileHover={{ rotate: [0, -6, 3, 0], transition: { duration: 0.7, ease: 'easeInOut' } }}
                style={{ transformOrigin: '75% 92%' }}
                className="pointer-events-auto relative cursor-pointer"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/studio/hero-lamp.png"
                  alt=""
                  width={418}
                  height={640}
                  decoding="async"
                  className="block h-auto w-full select-none"
                />
              </m.div>
            </div>

            {/* 5. Centerpiece Adham Concept-C Mascot standing cleanly beside his desk */}
            <m.div
              style={{ x: adhamX, y: adhamY }}
              className="absolute end-[0%] bottom-[1%] z-20 w-[35%] sm:w-[34%]"
            >
              <m.div
                onHoverStart={() => setAdhamHover(true)}
                onHoverEnd={() => setAdhamHover(false)}
                whileHover={{ scale: 1.04, y: -5, transition: SETTLE }}
                className="relative cursor-pointer"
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
              </m.div>
            </m.div>
          </m.div>
        </div>
      </MotionConfig>
    </LazyMotion>
  )
}
