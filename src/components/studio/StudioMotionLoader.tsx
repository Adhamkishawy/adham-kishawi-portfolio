'use client'

import { useEffect } from 'react'

import { motionEnvironment } from '@/lib/motion-gating'
import { ROOM_LAYERS, parallaxDisplacementPx } from '@/lib/studio-room'

/**
 * US3 (contracts/motion-layer.md): the single motion runtime. A null-rendering
 * client island that, after `load` + idle:
 *
 * 1. Sets `data-motion-active="true|false"` on <html> from the MotionGate
 *    (reduced-motion / save-data / hidden tab ⇒ "false" and every animation
 *    torn down — zero running updates).
 * 2. Under "full": registers GSAP + ScrollTrigger ONCE and owns
 *    - section reveals: every `main [data-reveal]` section (the opt-in
 *      contract, contracts/room-dom.md §3 — the panel treatment uses the same
 *      attribute, so Home and every inner template reveal alike) fades/slides
 *      in once on entry (progressive: elements are visible by default, so
 *      no-JS and pre-boot views are identical);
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
    let context: { revert: () => void } | undefined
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
        // Reveals: sections enter once, gently. `from` states only ever apply
        // inside this context — revert() restores the default-visible CSS.
        gsap.utils.toArray<HTMLElement>('main [data-reveal]').forEach((el) => {
          gsap.fromTo(
            el,
            { autoAlpha: 0.001, y: 18 },
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.45,
              ease: 'power2.out',
              scrollTrigger: { trigger: el, start: 'top 88%', once: true },
            },
          )
        })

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
      const input = motionEnvironment().read()
      if (input.prefersReducedMotion || input.saveData || input.ambientPaused || input.hidden) {
        teardown()
        setFlag(false)
      }
      } finally {
        booting = false
      }
    }

    const env = motionEnvironment()
    const unsub = env.subscribe((gate) => {
      if (gate === 'static') {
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
