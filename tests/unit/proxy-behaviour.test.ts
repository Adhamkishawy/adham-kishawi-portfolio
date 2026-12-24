import { NextRequest, NextResponse } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl/middleware', () => ({ default: () => () => NextResponse.next() }))

const { proxy, config } = await import('@/proxy')
const { NOT_FOUND_HEADER } = await import('@/lib/not-found-status')

const get = (path: string, host = 'site.example') =>
  proxy(new NextRequest(`https://${host}${path}`, { headers: { host } }))

afterEach(() => vi.unstubAllEnvs())

describe('dashboard switch (fail closed)', () => {
  it.each(['/admin', '/admin/login', '/api', '/api/users/login'])(
    '%s is 404 unless DASHBOARD_ENABLED is exactly "true"',
    (path) => {
      for (const value of ['', 'false', '1', 'TRUE']) {
        vi.stubEnv('DASHBOARD_ENABLED', value)
        expect(get(path).status, value).toBe(404)
      }
      vi.stubEnv('DASHBOARD_ENABLED', 'true')
      expect(get(path).status).toBe(200)
    },
  )

  it('always lets /api/revalidate through', () => {
    vi.stubEnv('DASHBOARD_ENABLED', 'false')
    expect(get('/api/revalidate').status).toBe(200)
  })

  it('denies framing of the admin', () => {
    vi.stubEnv('DASHBOARD_ENABLED', 'true')
    expect(get('/admin').headers.get('X-Frame-Options')).toBe('DENY')
  })
})

describe('locale pages', () => {
  it('rewrites unknown pages to the localized 404 with the worker marker', () => {
    const res = get('/ar/nope')
    expect(res.status).toBe(404)
    expect(res.headers.get('x-middleware-rewrite')).toContain('/ar/page-not-found')
    expect(res.headers.get(NOT_FOUND_HEADER)).toBe('1')
    expect(res.headers.get('Content-Language')).toBe('ar')
  })

  it('passes known pages through with Content-Language', () => {
    for (const path of ['/en', '/en/', '/en/about', '/en/work/some-slug']) {
      const res = get(path)
      expect(res.status, path).toBe(200)
      expect(res.headers.get('Content-Language'), path).toBe('en')
    }
    expect(get('/').headers.get('Content-Language')).toBeNull()
  })
})

describe('indexing', () => {
  it('is noindex everywhere but the canonical host', () => {
    vi.stubEnv('CANONICAL_HOST', 'Site.Example')
    expect(get('/en').headers.get('X-Robots-Tag')).toBeNull()
    expect(get('/en', 'preview.example').headers.get('X-Robots-Tag')).toContain('noindex')
    vi.stubEnv('CANONICAL_HOST', '')
    expect(get('/en').headers.get('X-Robots-Tag')).toContain('noindex')
  })

  it('excludes static assets from the matcher', () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`)
    expect(matcher.test('/en/about')).toBe(true)
    expect(matcher.test('/_next/static/x.js')).toBe(false)
    expect(matcher.test('/icons/icon-192.png')).toBe(false)
  })
})
