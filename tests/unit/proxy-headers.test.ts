import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

// The i18n middleware is not on the /api path under test, and next-intl's ESM
// build cannot resolve `next/server` under vitest.
vi.mock('next-intl/middleware', () => ({ default: () => () => new Response(null) }))

const { proxy } = await import('@/proxy')

// Feature 010 hardening: every response the proxy returns carries the common
// security headers. A blocked /api path returns early (dashboard off), so it
// exercises withCommonHeaders without the i18n middleware.
describe('proxy security headers', () => {
  it('sets clickjacking, CSP and permissions headers on public responses', () => {
    const res = proxy(new NextRequest('https://preview.example/api/not-here'))
    expect(res.status).toBe(404)
    expect(res.headers.get('X-Frame-Options')).toBe('SAMEORIGIN')
    expect(res.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'self'")
    expect(res.headers.get('Content-Security-Policy')).toContain("object-src 'none'")
    expect(res.headers.get('Permissions-Policy')).toContain('camera=()')
    expect(res.headers.get('Permissions-Policy')).toContain('microphone=()')
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(res.headers.get('Strict-Transport-Security')).toContain('max-age=')
  })
})
