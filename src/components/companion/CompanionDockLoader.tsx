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
    let cancel: () => void
    const scheduleIdle = (): void => {
      if (typeof window.requestIdleCallback === 'function') {
        const handle = window.requestIdleCallback(() => setIdle(true), { timeout: 1_200 })
        cancel = () => window.cancelIdleCallback(handle)
      } else {
        const handle = window.setTimeout(() => setIdle(true), 600)
        cancel = () => window.clearTimeout(handle)
      }
    }

    if (document.readyState === 'complete') {
      scheduleIdle()
    } else {
      window.addEventListener('load', scheduleIdle, { once: true })
      cancel = () => window.removeEventListener('load', scheduleIdle)
    }
    return () => cancel()
  }, [])

  // The corner show/hide button is always there; the dock itself waits for idle.
  return (
    <>
      <CompanionToggle />
      {idle ? <CompanionDock tour={tour} /> : null}
    </>
  )
}
