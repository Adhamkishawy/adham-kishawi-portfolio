import { describe, expect, it } from 'vitest'

import {
  CONTACT_RATE_LIMIT_MAX,
  CONTACT_RATE_LIMIT_WINDOW_MS,
  computeVisitorHash,
  decideWindow,
  evaluateWindow,
  hourBucketIso,
  type RateLimitRow,
} from '@/lib/contact/rate-limit'

// 004 T012 (data-model.md §4): the pure window math the D1-backed limiter
// delegates to. 6 per rolling hour; the retry opens when the oldest
// contributing row exits the window.

const HOUR = CONTACT_RATE_LIMIT_WINDOW_MS
const NOW = Date.parse('2026-12-12T12:30:00.000Z')

function row(minutesAgo: number, count: number): RateLimitRow {
  return { window_start: new Date(NOW - minutesAgo * 60_000).toISOString(), count }
}

describe('evaluateWindow', () => {
  it('counts only rows newer than one hour and finds the oldest contributor', () => {
    const rows = [row(90, 4), row(50, 3), row(10, 2)]
    const { sum, oldestWindowMs } = evaluateWindow(rows, NOW)
    expect(sum).toBe(5)
    expect(oldestWindowMs).toBe(Date.parse(row(50, 0).window_start))
  })

  it('ignores unparsable rows and returns null oldest for an empty window', () => {
    const { sum, oldestWindowMs } = evaluateWindow(
      [{ window_start: 'not-a-date', count: 3 }],
      NOW,
    )
    expect(sum).toBe(0)
    expect(oldestWindowMs).toBeNull()
  })
})

describe('decideWindow', () => {
  it('allows until the 6th slot is taken and blocks at >= 6', () => {
    expect(decideWindow([row(5, CONTACT_RATE_LIMIT_MAX - 1)], NOW).allowed).toBe(true)
    expect(decideWindow([row(5, CONTACT_RATE_LIMIT_MAX)], NOW).allowed).toBe(false)
    expect(decideWindow([row(40, 3), row(20, 3)], NOW).allowed).toBe(false)
  })

  it('names the retry time as the oldest contributing row + one hour', () => {
    const oldest = row(45, 6)
    const decision = decideWindow([oldest], NOW)
    if (!decision.allowed) {
      expect(decision.retryAtMs).toBe(Date.parse(oldest.window_start) + HOUR)
      expect(decision.retryAtMs).toBeGreaterThan(NOW)
    } else {
      throw new Error('expected the window to be blocked')
    }
  })

  it('allows an empty window', () => {
    expect(decideWindow([], NOW)).toEqual({ allowed: true })
  })
})

describe('hourBucketIso', () => {
  it('floors to the hour boundary in UTC', () => {
    expect(hourBucketIso(NOW)).toBe('2026-12-12T12:00:00.000Z')
    expect(hourBucketIso(Date.parse('2026-12-12T12:59:59.999Z'))).toBe(
      '2026-12-12T12:00:00.000Z',
    )
  })
})

describe('computeVisitorHash', () => {
  it('is deterministic, hex-shaped and sensitive to salt, ip and user agent', async () => {
    const a = await computeVisitorHash('1.2.3.4', 'UA/1.0', 'salt-one')
    const same = await computeVisitorHash('1.2.3.4', 'UA/1.0', 'salt-one')
    expect(a).toBe(same)
    expect(a).toMatch(/^[0-9a-f]{64}$/)

    expect(await computeVisitorHash('1.2.3.4', 'UA/1.0', 'salt-two')).not.toBe(a)
    expect(await computeVisitorHash('5.6.7.8', 'UA/1.0', 'salt-one')).not.toBe(a)
    expect(await computeVisitorHash('1.2.3.4', 'UA/2.0', 'salt-one')).not.toBe(a)
  })
})
