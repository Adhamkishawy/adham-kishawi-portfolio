'use client'

import { useCallback, useSyncExternalStore } from 'react'

import {
  CAIRO_TIME_WARMUPS,
  cairoTimeAttribute,
  formatCairoTime,
  msUntilNextMinute,
  type SiteLocale,
} from '@/lib/locale-format'
import { whenQuiet } from '@/lib/when-quiet'

// Shut until the page is quiet: opening the time zone is not worth making a
// visitor wait for, and the place for the time is already kept.
let open = false

/**
 * A minute-aligned clock store: one timer per subscriber, firing on each
 * whole minute, plus a catch-up when the tab becomes visible again (browsers
 * throttle background timers). The snapshot is the current minute number, so
 * it stays stable between ticks.
 */
function subscribe(locale: SiteLocale, onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const schedule = () => {
    timer = setTimeout(() => {
      onChange()
      schedule()
    }, msUntilNextMinute(Date.now()))
  }
  const onVisible = () => {
    if (document.visibilityState === 'visible') onChange()
  }
  schedule()
  let cancelOpening: (() => void) | undefined
  const warmUp = (step: number) => {
    if (open) return
    cancelOpening = whenQuiet(() => {
      const next = CAIRO_TIME_WARMUPS[step]
      if (next) {
        next(locale)
        warmUp(step + 1)
        return
      }
      open = true
      onChange()
    })
  }
  warmUp(0)
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    if (timer) clearTimeout(timer)
    cancelOpening?.()
    document.removeEventListener('visibilitychange', onVisible)
  }
}

const getMinute = () => (open ? Math.floor(Date.now() / 60_000) : null)
// The server (and the hydration pass) renders no time: the label alone, with
// the time's width already reserved, so there is no mismatch and no shift.
const getServerMinute = () => null

type CairoClockProps = {
  locale: SiteLocale
  /** The visible place label, e.g. "In Ismailia it's" / "الساعة في الإسماعيلية". */
  label: string
  className?: string
}

/**
 * Adham's local time — "In Ismailia it's 2:14 AM" / "الساعة في الإسماعيلية 2:14 ص" — updated once a
 * minute on the minute. `aria-live="off"`: assistive tech reads it as plain
 * text when it gets there, it never interrupts.
 */
export default function CairoClock({ locale, label, className }: CairoClockProps) {
  const follow = useCallback((onChange: () => void) => subscribe(locale, onChange), [locale])
  const minute = useSyncExternalStore(follow, getMinute, getServerMinute)
  const now = minute === null ? null : new Date(minute * 60_000)

  return (
    <span
      data-cairo-clock
      aria-live="off"
      className={`inline-flex items-baseline gap-1.5 whitespace-nowrap ${className ?? ''}`}
    >
      <span>{label}</span>
      <time
        dateTime={now ? cairoTimeAttribute(now) : undefined}
        className="inline-block min-w-[7.5ch] tabular-nums"
      >
        {now ? formatCairoTime(now, locale) : null}
      </time>
    </span>
  )
}
