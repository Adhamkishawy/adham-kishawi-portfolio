import { describe, expect, it } from 'vitest'

import {
  PUBLIC_PAGES,
  isAllowedPublicSubpath,
  isWorkDetailPath,
  queryPageSubpath,
} from '@/lib/public-routes'

/**
 * T022 (contracts/routes.md §2): the pure allowlist `src/proxy.ts` consults —
 * static pages plus single-segment `/work/<kebab-slug>` case studies. The proxy
 * normalizes trailing slashes and query strings before calling these, so the
 * inputs here are clean in-locale subpaths.
 */

describe('PUBLIC_PAGES', () => {
  it('lists exactly the eight static routes', () => {
    expect([...PUBLIC_PAGES].sort()).toEqual(
      ['/', '/about', '/contact', '/faq', '/privacy', '/resume', '/services', '/work'].sort(),
    )
  })
})

describe('isAllowedPublicSubpath', () => {
  it('allows every static public page', () => {
    for (const page of ['/', '/work', '/about', '/services', '/resume', '/faq', '/contact', '/privacy']) {
      expect(isAllowedPublicSubpath(page)).toBe(true)
    }
  })

  it('allows single-segment lowercase kebab-case case-study slugs', () => {
    for (const slug of [
      '/work/crm-dashboard',
      '/work/nextjs',
      '/work/a',
      '/work/proj-2',
      '/work/e-commerce-v2',
    ]) {
      expect(isAllowedPublicSubpath(slug)).toBe(true)
    }
  })

  it('rejects nested /work paths (only one slug segment exists)', () => {
    expect(isAllowedPublicSubpath('/work/a/b')).toBe(false)
    expect(isAllowedPublicSubpath('/work/crm-dashboard/extra')).toBe(false)
  })

  it('rejects uppercase and otherwise invalid slugs', () => {
    for (const bad of [
      '/work/My-Project',
      '/work/my project',
      '/work/my_project',
      '/work/-lead',
      '/work/trail-',
      '/work/double--dash',
      '/work/dot.slug',
      '/work/مشاريع',
    ]) {
      expect(isAllowedPublicSubpath(bad)).toBe(false)
    }
  })

  it('rejects unknown static pages and prefixes of allowed ones', () => {
    for (const bad of [
      '/missing',
      '/workshop',
      '/privacy-policy',
      '/admin',
      '/api/revalidate',
      '/work/',
      '',
    ]) {
      expect(isAllowedPublicSubpath(bad)).toBe(false)
    }
  })
})

describe('isWorkDetailPath', () => {
  it('matches only the case-study shape', () => {
    expect(isWorkDetailPath('/work/a-1')).toBe(true)
    expect(isWorkDetailPath('/work/A-1')).toBe(false)
    expect(isWorkDetailPath('/work/a/b')).toBe(false)
    expect(isWorkDetailPath('/about')).toBe(false)
  })
})

describe('queryPageSubpath', () => {
  const page = (subpath: string, query: string) => queryPageSubpath(subpath, new URLSearchParams(query))

  it('sends a query the page answers to its per-request twin', () => {
    expect(page('/work', 'category=client')).toBe('/with-query/work')
    expect(page('/work', 'utm_source=x&skill=nextjs')).toBe('/with-query/work')
    expect(page('/contact', 'message=Hi')).toBe('/with-query/contact')
    expect(page('/contact', 'intent=hiring')).toBe('/with-query/contact')
    expect(page('/faq', 'q=')).toBe('/with-query/faq')
  })

  it('keeps the ready-made page for everything else', () => {
    expect(page('/work', '')).toBeNull()
    expect(page('/work', 'utm_source=x&_rsc=abc&q=1')).toBeNull()
    expect(page('/about', 'q=1')).toBeNull()
    expect(page('/work/crm-dashboard', 'skill=nextjs')).toBeNull()
  })

  it('never opens the twin to a visitor directly', () => {
    for (const twin of ['/with-query/work', '/with-query/contact', '/with-query/faq'])
      expect(isAllowedPublicSubpath(twin)).toBe(false)
  })
})
