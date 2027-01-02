'use client'

import { useEffect } from 'react'

import { whenLaidOut } from '@/lib/lay-out-late'

import { startInkCursor } from './ink-cursor'
import { HEAD_SETS, HEAD_WORDS, INK_DRY, INK_NEXT, INK_START } from './ink-timing'

/** Until the last word of a heading is dry. */
const DRIES_MS = (INK_DRY + INK_NEXT * (HEAD_WORDS - 1)) * 1000 + 120
const OPENING_MS = INK_START * 1000 + DRIES_MS

/** The first page's ink starts with the page; after a link, with this component. */
let firstPage = true

/**
 * The hand behind the ink lettering, no markup of its own:
 *
 * - takes the drying filters off once the opening title has settled
 *   (`data-ink="done"`, and `data-hero-intro` for the opening of Home);
 * - headings further down wait unwritten and soak in when they come into
 *   view. One that lives on an object of the room also waits for the camera
 *   to arrive (`[data-away]`, studio-day-runtime.ts);
 * - carries the pointer to the word under it, so the ink gets wet there,
 *   and turns the pointer itself into a pen (ink-cursor.ts).
 */
export default function InkPointer() {
  useEffect(() => {
    const hero = document.querySelector<HTMLElement>('[data-studio-hero]')
    const opening = document.querySelector<HTMLElement>('main [data-ink="opening"]')
    const timers: number[] = []
    const settle = () => {
      if (hero) hero.dataset.heroIntro = 'done'
      if (opening) opening.dataset.ink = 'done'
      window.removeEventListener('scroll', onScroll)
    }
    const onScroll = () => {
      if (window.scrollY > 8) settle()
    }
    timers.push(window.setTimeout(settle, Math.max(0, OPENING_MS - (firstPage ? performance.now() : 0))))
    firstPage = false
    if (hero) window.addEventListener('scroll', onScroll, { passive: true })

    // Finding the headings further down measures the page: not while it is still opening.
    // On phones (< 1024px) defer until first interaction or 6s so initial paint stays instant.
    let stopHeadings = () => {}
    let cancelHeadings = () => {}
    const runHeadings = () => {
      cancelHeadings = whenLaidOut(() => {
        stopHeadings = inkHeadings(timers)
      })
    }
    if (window.innerWidth < 1024) {
      let started = false
      const wake = () => {
        if (started) return
        started = true
        cleanupWake()
        runHeadings()
      }
      const events = ['scroll', 'pointerdown', 'touchstart', 'keydown'] as const
      const fallback = window.setTimeout(wake, 6_000)
      const cleanupWake = () => {
        window.clearTimeout(fallback)
        events.forEach((ev) => window.removeEventListener(ev, wake))
      }
      events.forEach((ev) => window.addEventListener(ev, wake, { passive: true, once: true }))
      cancelHeadings = cleanupWake
    } else {
      runHeadings()
    }
    const stopCursor = startInkCursor()

    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const word = (event.target as Element | null)?.closest?.<HTMLElement>('.ink-word')
      if (!word) return
      const rect = word.getBoundingClientRect()
      // The word may be scaled by the camera: back to its own pixels.
      const scale = rect.width / Math.max(1, word.offsetWidth)
      word.style.setProperty('--ink-x', `${(event.clientX - rect.left) / scale}px`)
      word.style.setProperty('--ink-y', `${(event.clientY - rect.top) / scale}px`)
    }
    document.addEventListener('pointermove', onPointer, { passive: true })

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      cancelHeadings()
      stopHeadings()
      stopCursor()
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('pointermove', onPointer)
    }
  }, [])

  return null
}

/** Headings below the first view: unwritten until seen, then inked once. */
function inkHeadings(timers: number[]): () => void {
  const root = document.documentElement
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || 'saveData' in root.dataset) return () => {}
  const waiting = Array.from(document.querySelectorAll<HTMLElement>('main [data-ink=""]')).filter((heading) => {
    const { top, left, right } = heading.getBoundingClientRect()
    // Further down the page, or further along the gallery wall of About.
    return top > window.innerHeight || (heading.closest('[data-gallery]') && (left > window.innerWidth || right < 0))
  })
  if (waiting.length === 0) return () => {}

  const mobileInk =
    window.matchMedia('(max-width: 1023px)').matches || window.matchMedia('(pointer: coarse)').matches
  let set = 0
  const soak = (heading: HTMLElement) => {
    if (heading.dataset.ink !== 'wait') return
    const words = heading.querySelectorAll<HTMLElement>('.ink-dry')
    if (!mobileInk) {
      words.forEach((word, i) => {
        word.style.filter = `url('#ink-head-${set}-${Math.min(i, HEAD_WORDS - 1)}')`
      })
      for (let i = 0; i < HEAD_WORDS; i++) {
        document
          .querySelectorAll<SVGAnimationElement>(`#ink-head-${set}-${i} animate`)
          .forEach((animate) => animate.beginElementAt?.(i * INK_NEXT))
      }
      set = (set + 1) % HEAD_SETS
    }
    heading.dataset.ink = 'soak'
    timers.push(
      window.setTimeout(() => {
        if (!mobileInk) words.forEach((word) => word.style.removeProperty('filter'))
        heading.dataset.ink = 'done'
      }, DRIES_MS),
    )
  }

  // Seen, but the camera is still on its way to the object it is written on.
  // One object can carry several headings (the services board has two).
  const arriving = new Set<HTMLElement>()
  const arrivals = new MutationObserver(() => {
    for (const heading of arriving) {
      if (heading.closest('[data-away]')) continue
      arriving.delete(heading)
      soak(heading)
    }
  })
  const views = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue
        views.unobserve(target)
        const heading = target as HTMLElement
        const object = heading.closest<HTMLElement>('[data-away]')
        if (!object) soak(heading)
        else {
          arriving.add(heading)
          arrivals.observe(object, { attributes: true, attributeFilter: ['data-away'] })
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.5 },
  )
  for (const heading of waiting) {
    heading.dataset.ink = 'wait'
    views.observe(heading)
  }
  return () => {
    views.disconnect()
    arrivals.disconnect()
    for (const heading of waiting) {
      if (heading.dataset.ink !== 'done') heading.dataset.ink = ''
      heading.querySelectorAll<HTMLElement>('.ink-dry').forEach((word) => word.style.removeProperty('filter'))
    }
  }
}
