'use client'

import { useEffect } from 'react'

/** Longer than the last word takes to dry (InkFilters). */
const SETTLED_MS = 2600

/**
 * Two small jobs for the ink lettering, no markup of its own: take the
 * drying filters off once the opening name has settled (`data-hero-intro`),
 * and carry the pointer to the word under it, so the ink gets wet there.
 */
export default function InkPointer() {
  useEffect(() => {
    const hero = document.querySelector<HTMLElement>('[data-studio-hero]')
    const settle = () => {
      if (hero) hero.dataset.heroIntro = 'done'
      window.removeEventListener('scroll', onScroll)
    }
    const onScroll = () => {
      if (window.scrollY > 8) settle()
    }
    // The ink starts with the page, not with this island.
    const timer = window.setTimeout(settle, Math.max(0, SETTLED_MS - performance.now()))
    window.addEventListener('scroll', onScroll, { passive: true })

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
      window.clearTimeout(timer)
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('pointermove', onPointer)
    }
  }, [])

  return null
}
