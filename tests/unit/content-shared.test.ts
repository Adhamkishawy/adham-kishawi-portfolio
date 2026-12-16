import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  CONTENT_CACHE_LIFE,
  bySortOrder,
  readBilingual,
  splitParagraphs,
  withOutageFallback,
} from '@/lib/content/shared'

/**
 * T021 (data-model.md §1.1/§1.2, FR-022): the shared helpers every Feature 002
 * content reader uses. `withOutageFallback` keeps module-level outage state,
 * so every test uses its own label to stay independent of execution order.
 */

afterEach(() => {
  vi.restoreAllMocks()
})

describe('CONTENT_CACHE_LIFE', () => {
  it('is the shared 60 s stale / 1 day revalidate / 7 day expire profile', () => {
    // On-demand tag revalidation keeps content fresh; the window is a safety net.
    // It must stay well above KV's ~60 s propagation, or every page hit is STALE.
    expect(CONTENT_CACHE_LIFE).toEqual({ stale: 60, revalidate: 86_400, expire: 604_800 })
  })

  it('matches the [locale] layout revalidate segment config (a literal, so duplicated)', () => {
    const layoutPath = fileURLToPath(
      new URL('../../src/app/(frontend)/[locale]/layout.tsx', import.meta.url),
    )
    const match = readFileSync(layoutPath, 'utf8').match(/export const revalidate = (\d+)/)
    expect(Number(match?.[1])).toBe(CONTENT_CACHE_LIFE.revalidate)
  })
})

describe('splitParagraphs (blank-line paragraph splitter)', () => {
  it('splits on one blank line', () => {
    expect(splitParagraphs('First paragraph.\n\nSecond paragraph.')).toEqual([
      'First paragraph.',
      'Second paragraph.',
    ])
  })

  it('splits on CRLF blank lines and blank lines containing whitespace', () => {
    expect(splitParagraphs('One\r\n\r\nTwo\n \t\nThree')).toEqual(['One', 'Two', 'Three'])
  })

  it('keeps single newlines inside a paragraph', () => {
    expect(splitParagraphs('line one\nline two\n\nnext paragraph')).toEqual([
      'line one\nline two',
      'next paragraph',
    ])
  })

  it('trims each paragraph and drops empty ones', () => {
    expect(splitParagraphs('  padded  \n\n\n\n   \n\nother')).toEqual(['padded', 'other'])
    expect(splitParagraphs('\n\n  \n')).toEqual([])
    expect(splitParagraphs('')).toEqual([])
  })
})

describe('readBilingual (locale text extraction)', () => {
  it('reads the requested locale', () => {
    const field = { en: 'Client work', ar: 'شغل عملاء' }
    expect(readBilingual(field, 'en')).toBe('Client work')
    expect(readBilingual(field, 'ar')).toBe('شغل عملاء')
  })

  it('returns the empty string for missing fields and non-string values', () => {
    expect(readBilingual(undefined, 'en')).toBe('')
    expect(readBilingual(null, 'ar')).toBe('')
    expect(readBilingual({}, 'en')).toBe('')
    expect(readBilingual({ en: null, ar: undefined }, 'ar')).toBe('')
    // No accidental locale fallback: an AR-only field reads as '' for EN.
    expect(readBilingual({ ar: 'عربي' }, 'en')).toBe('')
  })
})

describe('bySortOrder (ascending, stable tie-breaker)', () => {
  it('sorts ascending by sortOrder', () => {
    const items = [{ sortOrder: 2 }, { sortOrder: 0 }, { sortOrder: 1 }]
    expect([...items].sort(bySortOrder)).toEqual([
      { sortOrder: 0 },
      { sortOrder: 1 },
      { sortOrder: 2 },
    ])
  })

  it('treats missing or invalid sortOrder as 0', () => {
    const items: Array<{ sortOrder?: number | null }> = [
      { sortOrder: 1 },
      { sortOrder: undefined },
      { sortOrder: null },
      { sortOrder: 0 },
    ]
    expect([...items].sort(bySortOrder)).toEqual([
      { sortOrder: undefined },
      { sortOrder: null },
      { sortOrder: 0 },
      { sortOrder: 1 },
    ])
  })

  it('keeps the original order for equal sortOrder (stable tie)', () => {
    const items = [
      { sortOrder: 0, id: 'a' },
      { sortOrder: 0, id: 'b' },
      { sortOrder: 0, id: 'c' },
    ]
    expect([...items].sort(bySortOrder).map((item) => item.id)).toEqual(['a', 'b', 'c'])
  })

  it('breaks ties with the newer updatedAt first (data-model.md §1.2)', () => {
    const items = [
      { sortOrder: 1, updatedAt: '2026-12-09T10:00:00Z' },
      { sortOrder: 1, updatedAt: '2026-12-10T10:00:00Z' },
      { sortOrder: 1, updatedAt: '2026-12-08T10:00:00Z' },
    ]
    expect([...items].sort(bySortOrder).map((item) => item.updatedAt)).toEqual([
      '2026-12-10T10:00:00Z',
      '2026-12-09T10:00:00Z',
      '2026-12-08T10:00:00Z',
    ])
  })

  it('ignores unusable updatedAt values instead of producing NaN', () => {
    const items = [
      { sortOrder: 0, updatedAt: 'not-a-date' },
      { sortOrder: 0, updatedAt: undefined },
    ]
    expect([...items].sort(bySortOrder)).toHaveLength(2)
  })
})

describe('withOutageFallback (once-per-outage *Safe wrapper)', () => {
  it('returns the value and logs nothing when the read succeeds', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const result = await withOutageFallback('shared:ok', async () => 'value', 'fallback')
    expect(result).toBe('value')
    expect(error).not.toHaveBeenCalled()
  })

  it('returns the fallback and logs exactly once across consecutive failures', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    for (let attempt = 1; attempt <= 3; attempt++) {
      const result = await withOutageFallback(
        'shared:outage',
        async () => {
          throw new Error(`D1 is down (attempt ${attempt})`)
        },
        [],
      )
      expect(result).toEqual([])
    }
    expect(error).toHaveBeenCalledTimes(1)
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('shared:outage could not be read'),
    )
    // Message only — never the stack.
    expect(error).toHaveBeenCalledWith(expect.not.stringContaining('at '))
  })

  it('resets after a recovery, so the next outage logs again', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const fail = () =>
      withOutageFallback(
        'shared:recovery',
        async () => {
          throw new Error('down')
        },
        'fallback',
      )

    await fail()
    await fail()
    expect(error).toHaveBeenCalledTimes(1)

    // Recovery clears the flag…
    const ok = await withOutageFallback('shared:recovery', async () => 'back', 'fallback')
    expect(ok).toBe('back')
    expect(error).toHaveBeenCalledTimes(1)

    // …so the next failure is a new outage with its own single log line.
    await fail()
    expect(error).toHaveBeenCalledTimes(2)
  })

  it('never caches errors: fn runs on every call, success or failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let calls = 0
    const fn = async (): Promise<string> => {
      calls++
      if (calls < 3) throw new Error('down')
      return 'third time works'
    }

    expect(await withOutageFallback('shared:retry', fn, 'fallback')).toBe('fallback')
    expect(await withOutageFallback('shared:retry', fn, 'fallback')).toBe('fallback')
    expect(await withOutageFallback('shared:retry', fn, 'fallback')).toBe('third time works')
    expect(calls).toBe(3)
  })
})
