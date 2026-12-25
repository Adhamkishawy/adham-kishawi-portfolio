import { describe, expect, it } from 'vitest'

import {
  bucketIso,
  CONTACT_RATE_LIMIT_BUCKET_MS,
  CONTACT_RATE_LIMIT_MAX,
  CONTACT_RATE_LIMIT_WINDOW_MS,
  computeVisitorHash,
  decideWindow,
  evaluateWindow,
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

  it('names the retry time as one hour after the oldest contributing bucket ends', () => {
    const oldest = row(45, 6)
    const decision = decideWindow([oldest], NOW)
    if (!decision.allowed) {
      expect(decision.retryAtMs).toBe(
        Date.parse(oldest.window_start) + HOUR + CONTACT_RATE_LIMIT_BUCKET_MS,
      )
      expect(decision.retryAtMs).toBeGreaterThan(NOW)
    } else {
      throw new Error('expected the window to be blocked')
    }
  })

  it('allows an empty window', () => {
    expect(decideWindow([], NOW)).toEqual({ allowed: true })
  })
})

describe('bucketIso', () => {
  it('floors to the five-minute boundary in UTC', () => {
    expect(bucketIso(NOW)).toBe('2026-12-12T12:30:00.000Z')
    expect(bucketIso(Date.parse('2026-12-12T12:59:59.999Z'))).toBe('2026-12-12T12:55:00.000Z')
  })

  it('still remembers six sends from 10:59 two minutes later', () => {
    const sent = Date.parse('2026-12-12T10:59:00.000Z')
    const rows = [{ window_start: bucketIso(sent), count: CONTACT_RATE_LIMIT_MAX }]
    expect(decideWindow(rows, sent + 2 * 60_000).allowed).toBe(false)
    // Never forgotten early: the hour is counted from the bucket's last minute.
    expect(decideWindow(rows, sent + 59 * 60_000).allowed).toBe(false)
    expect(decideWindow(rows, sent + HOUR + CONTACT_RATE_LIMIT_BUCKET_MS).allowed).toBe(true)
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
