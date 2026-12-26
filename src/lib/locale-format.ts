/**
 * Small, pure locale formatters shared by server components and client
 * islands: counts in the visitor's numerals and Adham's local time in Cairo.
 * Arabic uses the Egyptian tag so digits come out as Arabic-Indic numerals
 * (٣, ٢:١٤ م), matching the rest of ar.json.
 */
export type SiteLocale = 'en' | 'ar'

/** Adham works from Cairo. */
export const CAIRO_TIME_ZONE = 'Africa/Cairo'

/** The BCP 47 tag the Intl APIs get for a site locale. */
export function intlLocaleTag(locale: SiteLocale): string {
  return locale === 'ar' ? 'ar-EG' : 'en-US'
}

/** A whole number in the locale's numerals: `3` → "3" (en) / "٣" (ar). */
export function formatLocaleCount(count: number, locale: SiteLocale): string {
  return new Intl.NumberFormat(intlLocaleTag(locale), { maximumFractionDigits: 0 }).format(count)
}

// Opening the time-zone data is the slow part, so each formatter is made once.
const visibleTime: Partial<Record<SiteLocale, Intl.DateTimeFormat>> = {}
let machineTime: Intl.DateTimeFormat | undefined

/** The visible time in Cairo: "2:14 AM" (en) / "٢:١٤ ص" (ar). */
export function formatCairoTime(date: Date, locale: SiteLocale): string {
  visibleTime[locale] ??= new Intl.DateTimeFormat(intlLocaleTag(locale), {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: CAIRO_TIME_ZONE,
  })
  return visibleTime[locale].format(date)
}

/** The machine-readable time-of-day for `<time dateTime>`: "02:14" (24 h, Latin digits). */
export function cairoTimeAttribute(date: Date): string {
  machineTime ??= new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: CAIRO_TIME_ZONE,
  })
  const parts = machineTime.formatToParts(date)
  const hour = parts.find((part) => part.type === 'hour')?.value ?? '00'
  const minute = parts.find((part) => part.type === 'minute')?.value ?? '00'
  return `${hour}:${minute}`
}

/** Opens the two formatters above one at a time, so neither holds the page up. */
export const CAIRO_TIME_WARMUPS: readonly ((locale: SiteLocale) => unknown)[] = [
  (locale) => formatCairoTime(new Date(0), locale),
  () => cairoTimeAttribute(new Date(0)),
]

/** Milliseconds until the next whole minute (always > 0), so a clock ticks on the minute. */
export function msUntilNextMinute(nowMs: number): number {
  const remainder = nowMs % 60_000
  return remainder === 0 ? 60_000 : 60_000 - remainder
}
