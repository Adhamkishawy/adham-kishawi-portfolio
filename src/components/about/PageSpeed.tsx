'use client'

import { useEffect, useState } from 'react'

import { intlLocaleTag, type SiteLocale } from '@/lib/locale-format'

/** Slower than this, the line stays empty. */
const WORTH_SAYING_MS = 3_000

interface PageSpeedProps {
  /** "This page opened in {seconds} seconds for you." */
  template: string
  locale: SiteLocale
}

/**
 * The proof next to the word "speed": how long this very page took to appear on
 * the visitor's own screen (first contentful paint). Measured in the browser and
 * sent nowhere. Nothing is shown after a link from another page, where the
 * number would be about that page.
 */
export default function PageSpeed({ template, locale }: PageSpeedProps) {
  const [seconds, setSeconds] = useState<string>()

  useEffect(() => {
    const [visit] = performance.getEntriesByType('navigation')
    if (!visit || new URL(visit.name).pathname !== window.location.pathname) return
    const paints = new PerformanceObserver((list) => {
      const [paint] = list.getEntriesByName('first-contentful-paint')
      if (!paint) return
      paints.disconnect()
      // A slow connection is not a proof of anything: say nothing then.
      if (paint.startTime > WORTH_SAYING_MS) return
      setSeconds(
        (paint.startTime / 1000).toLocaleString(intlLocaleTag(locale), {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }),
      )
    })
    // `buffered`: the paint has usually happened before this runs.
    paints.observe({ type: 'paint', buffered: true })
    return () => paints.disconnect()
  }, [locale])

  return <p className="creed-proof">{seconds ? template.replace('{seconds}', seconds) : '\u00a0'}</p>
}
