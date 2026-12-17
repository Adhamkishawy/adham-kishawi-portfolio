import { describe, expect, it } from 'vitest'

import {
  cairoTimeAttribute,
  formatCairoTime,
  formatLocaleCount,
  intlLocaleTag,
  msUntilNextMinute,
} from '@/lib/locale-format'

// Normalise the narrow/no-break spaces some ICU builds put before AM/PM.
const plain = (text: string) => text.replace(/[  ]/g, ' ')

describe('intlLocaleTag', () => {
  it('maps the site locales to Intl tags (Egyptian Arabic for Arabic-Indic digits)', () => {
    expect(intlLocaleTag('en')).toBe('en-US')
    expect(intlLocaleTag('ar')).toBe('ar-EG')
  })
})

describe('formatLocaleCount', () => {
  it('formats counts in the locale numerals', () => {
    expect(formatLocaleCount(3, 'en')).toBe('3')
    expect(formatLocaleCount(3, 'ar')).toBe('٣')
    expect(formatLocaleCount(12, 'ar')).toBe('١٢')
    expect(formatLocaleCount(0, 'en')).toBe('0')
  })
})

describe('formatCairoTime (Africa/Cairo)', () => {
  // 2026-12-17 is winter: Cairo is UTC+2 (no DST in December).
  const winter = new Date('2026-12-17T00:14:00Z')
  // 2026-07-01 is summer: Egypt observes DST (UTC+3) since 2023.
  const summer = new Date('2026-07-01T00:14:00Z')

  it('renders a 12-hour time in English', () => {
    expect(plain(formatCairoTime(winter, 'en'))).toBe('2:14 AM')
    expect(plain(formatCairoTime(new Date('2026-12-17T12:05:00Z'), 'en'))).toBe('2:05 PM')
  })

  it('renders Arabic-Indic digits and the Arabic day period in Arabic', () => {
    const ar = plain(formatCairoTime(winter, 'ar'))
    expect(ar).toContain('٢:١٤')
    expect(ar).toContain('ص')
    expect(ar).not.toMatch(/[0-9]/)
  })

  it('follows the Cairo time zone, including summer time', () => {
    expect(plain(formatCairoTime(summer, 'en'))).toBe('3:14 AM')
  })
})

describe('cairoTimeAttribute', () => {
  it('is a 24-hour HH:MM in Latin digits for <time dateTime>', () => {
    expect(cairoTimeAttribute(new Date('2026-12-17T00:14:00Z'))).toBe('02:14')
    expect(cairoTimeAttribute(new Date('2026-12-17T21:59:00Z'))).toBe('23:59')
    expect(cairoTimeAttribute(new Date('2026-12-17T22:00:00Z'))).toBe('00:00')
  })
})

describe('msUntilNextMinute', () => {
  it('waits until the next whole minute', () => {
    const minute = Date.UTC(2026, 11, 17, 0, 14)
    expect(msUntilNextMinute(minute + 1)).toBe(59_999)
    expect(msUntilNextMinute(minute + 59_000)).toBe(1_000)
  })

  it('waits a full minute when called exactly on the minute (never 0)', () => {
    expect(msUntilNextMinute(Date.UTC(2026, 11, 17, 0, 14))).toBe(60_000)
  })
})
