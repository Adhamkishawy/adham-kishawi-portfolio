import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { findLocaleParityProblems } from '@/lib/locale-parity'

// T073 (SC-001): the pure comparison behind `pnpm check:parity` — the same
// function scripts/check-locale-parity.ts runs against the real catalogs.

describe('findLocaleParityProblems', () => {
  it('reports no problems for identical catalogs', () => {
    const catalog = {
      common: { skip: 'Skip', nested: { deep: 'value' } },
      home: { title: 'Home' },
    }
    expect(findLocaleParityProblems(catalog, structuredClone(catalog))).toEqual([])
  })

  it('reports a key missing on the ar side', () => {
    const problems = findLocaleParityProblems(
      { home: { title: 'Home', subtitle: 'Subtitle' } },
      { home: { title: 'الرئيسية' } },
    )
    expect(problems).toEqual([
      { key: 'home.subtitle', side: 'ar', problem: 'missing' },
    ])
  })

  it('reports a key missing on the en side (reverse direction)', () => {
    const problems = findLocaleParityProblems(
      { home: { title: 'Home' } },
      { home: { title: 'الرئيسية', extra: 'إضافي' } },
    )
    expect(problems).toEqual([{ key: 'home.extra', side: 'en', problem: 'missing' }])
  })

  it('reports an empty string on one side when the other has a value', () => {
    const problems = findLocaleParityProblems(
      { a: { x: 'Hello', y: 'Both', z: '' } },
      { a: { x: '', y: 'الاتنين', z: '' } },
    )
    expect(problems).toEqual([
      { key: 'a.x', side: 'ar', problem: 'empty' },
      { key: 'a.z', side: 'ar', problem: 'empty' },
      { key: 'a.z', side: 'en', problem: 'empty' },
    ])
  })

  it('treats a whitespace-only string as empty', () => {
    const problems = findLocaleParityProblems({ a: { x: 'Hello' } }, { a: { x: '   \t ' } })
    expect(problems).toEqual([{ key: 'a.x', side: 'ar', problem: 'empty' }])
  })

  it('ignores keys missing on both sides and matching empty pairs beyond reporting both', () => {
    // `gone` exists nowhere; `both-blank` is empty on both sides — each side is
    // flagged against the other (an empty user-facing string is never valid),
    // but there is no direction asymmetry.
    const problems = findLocaleParityProblems(
      { keep: 'a', blank: '' },
      { keep: 'ب', blank: '' },
    )
    expect(problems).toEqual([
      { key: 'blank', side: 'ar', problem: 'empty' },
      { key: 'blank', side: 'en', problem: 'empty' },
    ])
  })

  it('reports a structural mismatch once (object vs plain value)', () => {
    const problems = findLocaleParityProblems(
      { a: { b: { c: 'x' } } },
      { a: { b: 'not an object' } },
    )
    expect(problems).toEqual([{ key: 'a.b', side: 'ar', problem: 'type-mismatch' }])
  })

  it('reports the mismatch on the en side too', () => {
    const problems = findLocaleParityProblems(
      { a: { b: 'plain' } },
      { a: { b: { c: 'x' } } },
    )
    expect(problems).toEqual([{ key: 'a.b', side: 'en', problem: 'type-mismatch' }])
  })

  it('compares at arbitrary depth and sorts keys deterministically', () => {
    const problems = findLocaleParityProblems(
      { z: { deep: { deeper: 'value' } }, m: { a: '1' } },
      { z: { deep: { other: 'قيمة' } }, m: {} },
    )
    expect(problems.map((p) => `${p.side}:${p.key}:${p.problem}`)).toEqual([
      'ar:m.a:missing',
      'ar:z.deep.deeper:missing',
      'en:z.deep.other:missing',
    ])
  })

  it('accepts the real message catalogs', async () => {
    const [enRaw, arRaw] = await Promise.all([
      readFile(path.resolve(process.cwd(), 'messages/en.json'), 'utf8'),
      readFile(path.resolve(process.cwd(), 'messages/ar.json'), 'utf8'),
    ])
    expect(findLocaleParityProblems(JSON.parse(enRaw), JSON.parse(arRaw))).toEqual([])
  })
})
