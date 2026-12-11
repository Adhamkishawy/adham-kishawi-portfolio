import { describe, expect, it } from 'vitest'

import { buildWorkHref, buildWorkSearchQuery, parseWorkFilters } from '@/lib/work-filters'

/**
 * T026 (US1, contracts/routes.md §4): the pure Work filter parser and URL
 * builder behind the zero-JS `/work?category=…&skill=…` filter links.
 */

describe('parseWorkFilters', () => {
  it('accepts one valid category and one valid kebab-case skill slug', () => {
    expect(parseWorkFilters({ category: 'client', skill: 'nextjs' })).toEqual({
      category: 'client',
      skill: 'nextjs',
    })
    expect(parseWorkFilters({ category: 'open-source', skill: 'cloudflare-workers' })).toEqual({
      category: 'open-source',
      skill: 'cloudflare-workers',
    })
  })

  it('accepts every documented category', () => {
    for (const category of ['client', 'product', 'open-source'] as const) {
      expect(parseWorkFilters({ category }).category).toBe(category)
    }
  })

  it('ignores unknown categories (never errors)', () => {
    expect(parseWorkFilters({ category: 'internal' })).toEqual({})
    expect(parseWorkFilters({ category: 'CLIENT' })).toEqual({})
    expect(parseWorkFilters({ category: '' })).toEqual({})
  })

  it('ignores skill values that are not lowercase kebab-case slugs', () => {
    expect(parseWorkFilters({ skill: 'Next.js' })).toEqual({})
    expect(parseWorkFilters({ skill: 'next js' })).toEqual({})
    expect(parseWorkFilters({ skill: 'next/js' })).toEqual({})
    expect(parseWorkFilters({ skill: '-nextjs' })).toEqual({})
    expect(parseWorkFilters({ skill: '' })).toEqual({})
  })

  it('keeps the other filter when one value is invalid', () => {
    expect(parseWorkFilters({ category: 'product', skill: 'Not A Slug' })).toEqual({
      category: 'product',
    })
    expect(parseWorkFilters({ category: 'nonsense', skill: 'typescript' })).toEqual({
      skill: 'typescript',
    })
  })

  it('trims whitespace and lowercases the skill defensively', () => {
    expect(parseWorkFilters({ category: ' client ', skill: ' NextJs ' })).toEqual({
      category: 'client',
      skill: 'nextjs',
    })
    expect(parseWorkFilters({ skill: ' typescript ' })).toEqual({ skill: 'typescript' })
  })

  it('uses the first value when Next.js hands over repeated params as arrays', () => {
    expect(parseWorkFilters({ category: ['client', 'product'], skill: ['nextjs'] })).toEqual({
      category: 'client',
      skill: 'nextjs',
    })
    expect(parseWorkFilters({ category: ['nonsense', 'client'] })).toEqual({})
  })

  it('returns empty filters for undefined input', () => {
    expect(parseWorkFilters({})).toEqual({})
    expect(parseWorkFilters({ category: undefined, skill: undefined })).toEqual({})
  })
})

describe('buildWorkSearchQuery (canonical query string)', () => {
  it('is empty without filters', () => {
    expect(buildWorkSearchQuery({})).toBe('')
    expect(buildWorkSearchQuery({ category: undefined, skill: undefined })).toBe('')
  })

  it('always emits category before skill (canonical order)', () => {
    expect(buildWorkSearchQuery({ category: 'client', skill: 'nextjs' })).toBe(
      'category=client&skill=nextjs',
    )
  })

  it('emits each filter alone', () => {
    expect(buildWorkSearchQuery({ category: 'product' })).toBe('category=product')
    expect(buildWorkSearchQuery({ skill: 'typescript' })).toBe('skill=typescript')
  })
})

describe('buildWorkHref (shareable /work links)', () => {
  it('is the bare /work path without filters', () => {
    expect(buildWorkHref({})).toBe('/work')
  })

  it('combines category and skill in canonical order', () => {
    expect(buildWorkHref({ category: 'client', skill: 'nextjs' })).toBe(
      '/work?category=client&skill=nextjs',
    )
    // Input order in the object must not change the output order.
    expect(buildWorkHref({ skill: 'nextjs', category: 'client' })).toBe(
      '/work?category=client&skill=nextjs',
    )
  })

  it('keeps one filter when the other is absent (toggle-off shape)', () => {
    expect(buildWorkHref({ category: 'client' })).toBe('/work?category=client')
    expect(buildWorkHref({ skill: 'nextjs' })).toBe('/work?skill=nextjs')
  })

  it('normalizes invalid values away instead of emitting them', () => {
    expect(buildWorkHref({ category: 'nonsense' as never, skill: 'Not A Slug' })).toBe('/work')
  })
})
