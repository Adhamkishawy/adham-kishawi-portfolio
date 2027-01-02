'use client'

import { useEffect } from 'react'

import { whenLaidOut } from '@/lib/lay-out-late'
import { motionEnvironment, resolveStoryGate } from '@/lib/motion-gating'
import { ROOM_LAYERS, parallaxDisplacementPx } from '@/lib/studio-room'

/**
 * US3 (contracts/motion-layer.md): the single motion runtime. A null-rendering
 * client island that, after `load` + idle:
 *
 * 1. Sets `data-motion-active="true|false"` on <html> from the MotionGate
 *    (reduced-motion / save-data / hidden tab ⇒ "false" and every animation
 *    torn down — zero running updates).
 * 2. Under "full": registers GSAP + ScrollTrigger ONCE and owns
 *    - section reveals (`revealChoreography` below): every
 *      `main [data-reveal]` / `main [data-choreo]` section enters once on
 *      scroll. Sections that opt into choreography (Home) reveal their
 *      leads and items in short staggers (their headings are ink: InkPointer);
 *      any other `data-reveal` section (inner pages) keeps the whole-section fade/rise.
 *      Progressive: everything is visible by default, so no-JS and pre-boot
 *      views are identical — and anything already on screen when the runtime
 *      boots is left alone (hiding it then would flash);
 *    - room parallax: each `[data-room-layer]` drifts by its manifest factor
 *      (≤ 24 px cumulative, scrubbed, transform-only).
 *
 * GSAP itself is dynamically imported — it is never on the critical path and
 * never loads under a static gate. The ambient-pause control is wired into the
 * gate through src/lib/motion-gating.ts (one control, one meaning).
 */
export default function StudioMotionLoader() {
  useEffect(() => {
    let killed = false
    let context: { revert: () => void; add: (fn: () => void) => void } | undefined
    let cancelBoot: (() => void) | undefined
    let booting = false

    const setFlag = (full: boolean) => {
      document.documentElement.setAttribute('data-motion-active', full ? 'true' : 'false')
    }

    const teardown = () => {
      context?.revert()
      context = undefined
    }

    const boot = async () => {
      if (booting) return // one boot in flight at a time (double-register guard)
      booting = true
      try {
        const { gsap } = await import('gsap')
        const { ScrollTrigger } = await import('gsap/ScrollTrigger')
        if (killed) return
        gsap.registerPlugin(ScrollTrigger)
        // Loading the library and setting up every reveal in one go is the
        // longest task on Home: let the visitor's own input in between.
        await new Promise((resolve) => window.setTimeout(resolve, 0))
        if (killed) return

      context = gsap.context(() => {
        revealChoreography(gsap, ScrollTrigger, (fn) => context?.add(fn))

        // Room parallax: manifest-driven, capped, scrubbed.
        for (const layer of ROOM_LAYERS) {
          if (layer.parallax <= 0) continue
          const el = document.querySelector<HTMLElement>(`[data-room-layer="${layer.id}"]`)
          if (!el) continue
          gsap.to(el, {
            y: parallaxDisplacementPx(layer),
            ease: 'none',
            scrollTrigger: {
              trigger: document.documentElement,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.6,
            },
          })
        }
      })

      // Re-check the gate in case it flipped while the chunk loaded.
      if (resolveStoryGate(motionEnvironment().read()) === 'static') {
        teardown()
        setFlag(false)
      }
      } finally {
        booting = false
      }
    }

    const env = motionEnvironment()
    // Story gate: the ambient toggle pauses decoration only (resolveStoryGate).
    const unsub = env.subscribe((_gate, input) => {
      if (resolveStoryGate(input) === 'static') {
        teardown()
        setFlag(false)
      } else {
        setFlag(true)
        // Boot whenever nothing is registered — including RECOVERY after a
        // 'static' teardown (contract §2: returning to 'full' re-registers).
        // `cancelBoot` is cleared once the callback runs, so a later flip can
        // schedule a fresh boot.
        if (!context && !booting && !cancelBoot) {
          const schedule = () => {
            cancelBoot = whenLaidOut(
              () => {
                cancelBoot = undefined
                void boot()
              },
              { timeout: 2_000, pause: 400 },
            )
          }
          if (window.innerWidth < 1024) {
            let started = false
            const wake = () => {
              if (started) return
              started = true
              cleanupWake()
              schedule()
            }
            const events = ['scroll', 'pointerdown', 'touchstart', 'keydown'] as const
            const fallback = window.setTimeout(wake, 6_000)
            const cleanupWake = () => {
              window.clearTimeout(fallback)
              events.forEach((ev) => window.removeEventListener(ev, wake))
            }
            events.forEach((ev) => window.addEventListener(ev, wake, { passive: true, once: true }))
            cancelBoot = cleanupWake
          } else {
            schedule()
          }
        }
      }
    })

    return () => {
      killed = true
      unsub()
      teardown()
      cancelBoot?.()
    }
  }, [])

  return null
}

type Gsap = typeof import('gsap').gsap
type ScrollTriggerType = typeof import('gsap/ScrollTrigger').ScrollTrigger

/** Calm, cinematic entrance curve shared by every reveal (expo-out). */
const REVEAL_EASE = 'expo.out'
/** Inline styles a finished reveal hands back to the stylesheet (hover lifts etc.). */
const REVEAL_CLEAR = 'transform,opacity,transition'

/**
 * Home section choreography + the legacy `data-reveal` contract.
 *
 * Markers (all opt-in, all default-visible):
 * - `[data-reveal-lead]` / `[data-reveal-item]` — subtitles, links, cards and
 *   list items fade/rise in scroll-batched, short staggers;
 *
 * Every element animates once (ScrollTrigger `once`), transform/opacity only.
 * Hidden states use opacity 0.001, never `visibility: hidden` (autoAlpha):
 * unrevealed links stay in the tab order — focusing one scrolls it into view,
 * which reveals it — and embedded widgets (Turnstile) keep rendering.
 * Layout is read in ONE pass before any style is written (no thrash), and
 * anything already on screen at boot is skipped so it never flashes.
 * `add` records tweens created later in batch callbacks into the same
 * context, so a gate flip reverts them too.
 */
function revealChoreography(
  gsap: Gsap,
  ScrollTrigger: ScrollTriggerType,
  add: (fn: () => void) => void,
) {
  const sections = gsap.utils.toArray<HTMLElement>('main [data-reveal], main [data-choreo]')
  const viewport = window.innerHeight
  const belowFold = (el: Element) => el.getBoundingClientRect().top >= viewport * 0.98

  // READ pass: classify every candidate before any style is written.
  const plain: HTMLElement[] = []
  const singles: HTMLElement[] = []
  for (const section of sections) {
    const parts = section.querySelectorAll<HTMLElement>('[data-reveal-lead], [data-reveal-item]')
    if (!parts.length) {
      if (section.hasAttribute('data-reveal') && belowFold(section)) plain.push(section)
      continue
    }
    parts.forEach((el) => belowFold(el) && singles.push(el))
  }

  // WRITE pass.
  for (const section of plain) {
    gsap.fromTo(
      section,
      { opacity: 0.001, y: 24 },
      {
        opacity: 1,
        y: 0,
        duration: 0.9,
        ease: REVEAL_EASE,
        clearProps: REVEAL_CLEAR,
        scrollTrigger: { trigger: section, start: 'top 88%', once: true },
      },
    )
  }

  if (singles.length) {
    // `transition: none` while revealing: cards carry CSS transform
    // transitions for hover, which would smear a tween frame by frame.
    gsap.set(singles, { opacity: 0.001, y: 28, transition: 'none' })
    ScrollTrigger.batch(singles, {
      start: 'top 92%',
      once: true,
      interval: 0.12,
      onEnter: (batch) =>
        add(() => {
          gsap.to(batch, {
            opacity: 1,
            y: 0,
            duration: 0.9,
            delay: 0.12,
            ease: REVEAL_EASE,
            stagger: 0.08,
            overwrite: true,
            clearProps: REVEAL_CLEAR,
          })
        }),
    })
  }
}
