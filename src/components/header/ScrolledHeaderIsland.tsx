'use client'

import { useEffect } from 'react'

/**
 * US3 (contracts/motion-layer.md §1): a null-rendering client island that
 * toggles `data-scrolled` on the sticky site header once the page scrolls
 * past one rem — the CSS plate + rail in globals.css does the actual look.
 * Passive listener, no state, nothing rendered.
 */
export default function ScrolledHeaderIsland() {
  useEffect(() => {
    const header = document.querySelector<HTMLHeadElement>('header')
    if (!header) return

    const onScroll = () => {
      if (window.scrollY > 16) {
        header.setAttribute('data-scrolled', 'true')
      } else {
        header.removeAttribute('data-scrolled')
      }
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return null
}
