'use client'

import { useEffect } from 'react'

import { readAmbientEnvironment } from '@/lib/ambient-effects'
import { motionEnvironment, resolveMotionGate, resolveStoryGate } from '@/lib/motion-gating'
import { isAmbientSuppressedByEnvironment } from '@/lib/seasons'

/**
 * The hero's small client island ("the studio wakes up", StudioHero). It
 * renders nothing and never delays the hero: the intro is CSS from the
 * first paint, and everything here only reacts to it.
 *
 * 1. Intro end: once every finite CSS animation in the hero has finished,
 *    sets `data-hero-intro="done"` — from then on the plates, the lamp and
 *    Adham's light follow the visitor's Daylight/Lamp-on switch with calm
 *    transitions instead of replaying the intro. Scrolling, a theme switch
 *    or a static story gate (reduced motion, save-data) end it at once.
 * 2. Ambient loops (decoration → `resolveMotionGate`, so the header's ambient
 *    pause stops them): `data-loops` on the art is `run` on screen, `rest`
 *    off screen or in a hidden tab, `still` when decoration is off.
 * 3. Pointer depth (fine pointers, desktop, loops running): the room and
 *    Adham drift apart by at most 8 px, damped (no overshoot), on the GSAP
 *    ticker — the page's one rAF loop.
 */
const INTRO_SAFETY_MS = 4500
const FINE_DESKTOP = '(hover: hover) and (pointer: fine) and (min-width: 1024px)'

export default function StudioHeroLive() {
  useEffect(() => {
    const hero = document.querySelector<HTMLElement>('[data-studio-hero]')
    const art = hero?.querySelector<HTMLElement>('[data-hero-art]')
    if (!hero || !art) return

    const env = motionEnvironment()
    const root = document.documentElement
    let disposed = false

    // ---- 1. Intro end ------------------------------------------------------
    const finishIntro = () => {
      if (hero.dataset.heroIntro === 'done') return
      hero.dataset.heroIntro = 'done'
      window.removeEventListener('scroll', onScroll)
      themeObserver.disconnect()
    }
    const onScroll = () => {
      if (window.scrollY > 8) finishIntro()
    }
    const themeObserver = new MutationObserver(finishIntro)

    const safety = window.setTimeout(finishIntro, INTRO_SAFETY_MS)
    if (resolveStoryGate(env.read()) === 'static') {
      finishIntro()
    } else {
      const finite = hero.getAnimations({ subtree: true }).filter((animation) => {
        const timing = animation.effect?.getComputedTiming()
        return timing ? timing.iterations !== Number.POSITIVE_INFINITY : false
      })
      if (finite.length === 0) finishIntro()
      else {
        Promise.all(finite.map((animation) => animation.finished)).then(finishIntro, finishIntro)
        window.addEventListener('scroll', onScroll, { passive: true })
        themeObserver.observe(root, { attributes: true, attributeFilter: ['data-appearance'] })
      }
    }

    // ---- 2. Ambient loops ---------------------------------------------------
    const ambientOn = art.dataset.ambient !== 'off'
    let inView = true
    const decorationOn = () => {
      const input = env.read()
      return (
        ambientOn &&
        resolveMotionGate({ ...input, hidden: false }) === 'full' &&
        // Low-power devices get the still room (FR-013), like the snow.
        !isAmbientSuppressedByEnvironment(readAmbientEnvironment('subtle'))
      )
    }
    const syncLoops = () => {
      const state = !decorationOn() ? 'still' : inView && !document.hidden ? 'run' : 'rest'
      art.dataset.loops = state
      syncDepth(state === 'run')
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) inView = entry.isIntersecting
        syncLoops()
      },
      { threshold: 0.05 },
    )
    io.observe(art)

    // ---- 3. Pointer depth -------------------------------------------------
    const fine = window.matchMedia(FINE_DESKTOP)
    const room = art.querySelector<HTMLElement>('[data-depth="room"]')
    const figure = art.querySelector<HTMLElement>('[data-depth="figure"]')
    type QuickTo = (value: number) => void
    let depth: { rx: QuickTo; ry: QuickTo; fx: QuickTo; fy: QuickTo; clear: () => void } | null =
      null
    let depthLoading = false
    let depthWanted = false

    const onPointer = (event: PointerEvent) => {
      if (!depth || event.pointerType !== 'mouse') return
      const nx = Math.max(-1, Math.min(1, (event.clientX / window.innerWidth) * 2 - 1))
      const ny = Math.max(-1, Math.min(1, (event.clientY / window.innerHeight) * 2 - 1))
      // Far plane (room) drifts away from the pointer, near plane (Adham)
      // towards it: ≤ 3 px + 5 px = 8 px apart at the edges.
      depth.rx(-nx * 3)
      depth.ry(-ny * 2)
      depth.fx(nx * 5)
      depth.fy(ny * 3)
    }
    const onLeave = () => {
      depth?.rx(0)
      depth?.ry(0)
      depth?.fx(0)
      depth?.fy(0)
    }

    function syncDepth(run: boolean) {
      depthWanted = run && fine.matches && Boolean(room && figure)
      if (!depthWanted) {
        hero!.removeEventListener('pointermove', onPointer)
        hero!.removeEventListener('pointerleave', onLeave)
        depth?.clear()
        depth = null
        return
      }
      if (depth || depthLoading) return
      depthLoading = true
      import('gsap')
        .then(({ gsap }) => {
          depthLoading = false
          if (disposed || !depthWanted || !room || !figure) return
          const to = (el: HTMLElement, prop: 'x' | 'y') =>
            gsap.quickTo(el, prop, { duration: 1.6, ease: 'power3.out' })
          depth = {
            rx: to(room, 'x'),
            ry: to(room, 'y'),
            fx: to(figure, 'x'),
            fy: to(figure, 'y'),
            clear: () => {
              gsap.killTweensOf([room, figure])
              gsap.set([room, figure], { clearProps: 'transform' })
            },
          }
          hero!.addEventListener('pointermove', onPointer, { passive: true })
          hero!.addEventListener('pointerleave', onLeave, { passive: true })
        })
        .catch(() => {
          depthLoading = false
        })
    }

    const unsubscribe = env.subscribe(() => {
      if (resolveStoryGate(env.read()) === 'static') finishIntro()
      syncLoops()
    })
    fine.addEventListener('change', syncLoops)
    syncLoops()

    return () => {
      disposed = true
      window.clearTimeout(safety)
      window.removeEventListener('scroll', onScroll)
      themeObserver.disconnect()
      io.disconnect()
      unsubscribe()
      fine.removeEventListener('change', syncLoops)
      depthWanted = false
      syncDepth(false)
    }
  }, [])

  return null
}
