'use client'

import { useSyncExternalStore } from 'react'

import {
  cairoTimeAttribute,
  formatCairoTime,
  msUntilNextMinute,
  type SiteLocale,
} from '@/lib/locale-format'

/**
 * A minute-aligned clock store: one timer per subscriber, firing on each
 * whole minute, plus a catch-up when the tab becomes visible again (browsers
 * throttle background timers). The snapshot is the current minute number, so
 * it stays stable between ticks.
 */
function subscribe(onChange: () => void): () => void {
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
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    if (timer) clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

const getMinute = () => Math.floor(Date.now() / 60_000)
// The server (and the hydration pass) renders no time: the label alone, with
// the time's width already reserved, so there is no mismatch and no shift.
const getServerMinute = () => null

type CairoClockProps = {
  locale: SiteLocale
  /** The visible place label, e.g. "Cairo" / "القاهرة". */
  label: string
  className?: string
}

/**
 * Adham's local time — "Cairo · 2:14 AM" / "القاهرة · ٢:١٤ ص" — updated once a
 * minute on the minute. `aria-live="off"`: assistive tech reads it as plain
 * text when it gets there, it never interrupts.
 */
export default function CairoClock({ locale, label, className }: CairoClockProps) {
  const minute = useSyncExternalStore(subscribe, getMinute, getServerMinute)
  const now = minute === null ? null : new Date(minute * 60_000)

  return (
    <span
      data-cairo-clock
      aria-live="off"
      className={`inline-flex items-baseline gap-1.5 whitespace-nowrap ${className ?? ''}`}
    >
      <span>{label}</span>
      <span aria-hidden="true">·</span>
      <time
        dateTime={now ? cairoTimeAttribute(now) : undefined}
        className="inline-block min-w-[7.5ch] tabular-nums"
      >
        {now ? formatCairoTime(now, locale) : null}
      </time>
    </span>
  )
}
