'use client'

import { useEffect } from 'react'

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
 *      split headings word by word, then leads/cards in short staggers, and
 *      the featured carousel stage with its cards fanning out; any other
 *      `data-reveal` section (inner pages) keeps the whole-section fade/rise.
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
    let idle: number | undefined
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
        // `idle` is cleared once the callback runs, so a later flip can
        // schedule a fresh boot.
        if (!context && !booting && idle === undefined) {
          const clear = () => {
            idle = undefined
          }
          if (typeof requestIdleCallback === 'function') {
            idle = window.requestIdleCallback(() => {
              clear()
              void boot()
            }, { timeout: 2000 })
          } else {
            idle = window.setTimeout(() => {
              clear()
              void boot()
            }, 400)
          }
        }
      }
    })

    return () => {
      killed = true
      unsub()
      teardown()
      if (idle !== undefined) {
        if (typeof cancelIdleCallback === 'function') {
          cancelIdleCallback(idle)
        } else {
          clearTimeout(idle)
        }
      }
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
 * - `[data-split-words]` (SplitWords) — heading words rise from their masks;
 * - `[data-reveal-lead]` / `[data-reveal-item]` — subtitles, links, cards and
 *   list items fade/rise in scroll-batched, short staggers;
 * - `[data-reveal-stage]` — a composed stage (the featured carousel) rises,
 *   and its `[data-reveal-fan]` cards fan out from behind the centre card.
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
  const headings: HTMLElement[] = []
  const singles: HTMLElement[] = []
  const stages: HTMLElement[] = []
  for (const section of sections) {
    const groups = section.querySelectorAll<HTMLElement>('[data-split-words]')
    const parts = section.querySelectorAll<HTMLElement>('[data-reveal-lead], [data-reveal-item]')
    const stageEls = section.querySelectorAll<HTMLElement>('[data-reveal-stage]')
    if (!groups.length && !parts.length && !stageEls.length) {
      if (section.hasAttribute('data-reveal') && belowFold(section)) plain.push(section)
      continue
    }
    groups.forEach((el) => belowFold(el) && headings.push(el))
    parts.forEach((el) => belowFold(el) && singles.push(el))
    stageEls.forEach((el) => belowFold(el) && stages.push(el))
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

  for (const group of headings) {
    gsap.fromTo(
      group.querySelectorAll<HTMLElement>('.split-word'),
      { yPercent: 105, opacity: 0.001 },
      {
        yPercent: 0,
        opacity: 1,
        duration: 1,
        ease: REVEAL_EASE,
        stagger: 0.06,
        clearProps: REVEAL_CLEAR,
        scrollTrigger: { trigger: group, start: 'top 90%', once: true },
      },
    )
  }

  for (const stage of stages) {
    const fans = Array.from(stage.querySelectorAll<HTMLElement>('[data-reveal-fan]')).filter(
      (el) => Number(el.dataset.revealFan) !== 0,
    )
    const timeline = gsap.timeline({
      defaults: { ease: REVEAL_EASE },
      scrollTrigger: { trigger: stage, start: 'top 86%', once: true },
    })
    timeline.fromTo(
      stage,
      { opacity: 0.001, y: 40 },
      { opacity: 1, y: 0, duration: 1.1, clearProps: REVEAL_CLEAR },
      0,
    )
    if (fans.length) {
      // The individual `translate` property composes with the cards' own
      // inline `transform` (their fan position), so React's state stays intact.
      timeline.fromTo(
        fans,
        { translate: (_i: number, el: HTMLElement) => `${-Number(el.dataset.revealFan) * 0.7}% 0px` },
        { translate: '0% 0px', duration: 1.3, clearProps: 'translate' },
        0.12,
      )
    }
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
