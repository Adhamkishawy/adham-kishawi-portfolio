/**
 * Small, pure locale formatters shared by server components and client
 * islands: counts and Adham's local time. The site writes one kind of
 * digit in both languages (3, 2:14 م): the content is full of years, prices and
 * product names in Latin digits, and two kinds on one page read as a mistake.
 */
export type SiteLocale = 'en' | 'ar'

/** Adham works from Ismailia; the whole of Egypt keeps Cairo time. */
export const CAIRO_TIME_ZONE = 'Africa/Cairo'

/** The BCP 47 tag the Intl APIs get for a site locale. */
export function intlLocaleTag(locale: SiteLocale): string {
  return locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US'
}

/** "بردّ خلال ٢٤ ساعة" → "بردّ خلال 24 ساعة": dashboard text in the page's one kind of digit. */
export function latinDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
}

/** A whole number, grouped as the locale writes it. */
export function formatLocaleCount(count: number, locale: SiteLocale): string {
  return new Intl.NumberFormat(intlLocaleTag(locale), { maximumFractionDigits: 0 }).format(count)
}

// Opening the time-zone data is the slow part, so each formatter is made once.
const visibleTime: Partial<Record<SiteLocale, Intl.DateTimeFormat>> = {}
let machineTime: Intl.DateTimeFormat | undefined

/** The visible time in Egypt: "2:14 AM" (en) / "2:14 ص" (ar). */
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
