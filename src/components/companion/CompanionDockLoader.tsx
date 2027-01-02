'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'

import CompanionToggle from '@/components/CompanionToggle'
import type { PublicCompanionTour } from '@/lib/content/companion-tour'

// Zero companion JS on the critical path (Constitution I & VI): dynamically loaded
// strictly after the window `load` event + browser idle settle.
const CompanionDock = dynamic(() => import('./CompanionDock'), {
  ssr: false,
})

type CompanionDockLoaderProps = {
  tour: PublicCompanionTour
}

export default function CompanionDockLoader({ tour }: CompanionDockLoaderProps) {
  const [idle, setIdle] = useState(false)

  useEffect(() => {
    let cancel = () => {}
    let started = false
    const start = (): void => {
      if (started) return
      started = true
      setIdle(true)
    }
    const onToggle = (event: MouseEvent): void => {
      if ((event.target as Element | null)?.closest?.('[data-companion-toggle]')) {
        cancel()
        start()
      }
    }
    document.addEventListener('click', onToggle, true)

    const onHome = document.querySelector('[data-studio-film]') !== null
    const idleTimeout = onHome ? 5_000 : 1_200
    const fallbackPause = onHome ? 3_000 : 600

    const scheduleIdle = (): void => {
      if (typeof window.requestIdleCallback === 'function') {
        const handle = window.requestIdleCallback(start, { timeout: idleTimeout })
        cancel = () => window.cancelIdleCallback(handle)
      } else {
        const handle = window.setTimeout(start, fallbackPause)
        cancel = () => window.clearTimeout(handle)
      }
    }

    if (document.readyState === 'complete') {
      scheduleIdle()
    } else {
      window.addEventListener('load', scheduleIdle, { once: true })
      cancel = () => window.removeEventListener('load', scheduleIdle)
    }
    return () => {
      document.removeEventListener('click', onToggle, true)
      cancel()
    }
  }, [])

  // The corner show/hide button is always there; the dock itself waits for idle.
  return (
    <>
      <CompanionToggle />
      {idle ? <CompanionDock tour={tour} /> : null}
    </>
  )
}
