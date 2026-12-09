import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import createMiddleware from 'next-intl/middleware'

import { routing } from './i18n/routing'

const handleI18nRouting = createMiddleware(routing)

function withCommonHeaders(response: NextResponse, request: NextRequest): NextResponse {
  response.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')

  const canonicalHost = (process.env.CANONICAL_HOST ?? '').trim().toLowerCase()
  const requestHost = (request.headers.get('host') ?? '').trim().toLowerCase()
  if (!canonicalHost || requestHost !== canonicalHost) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow')
  }

  return response
}

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl
  // Fail-closed local-admin switch: Payload's admin exceeds the Cloudflare Workers Free
  // CPU limit (~46 ms median vs 10 ms limit, causing 1102 errors), so the dashboard only
  // runs on the owner's machine and the deployed Worker never sets DASHBOARD_ENABLED.
  // See specs/001-site-foundation/spike-results.md (T012/T013).
  const dashboardEnabled = process.env.DASHBOARD_ENABLED === 'true'

  const isAdminPath = pathname === '/admin' || pathname.startsWith('/admin/')
  if (isAdminPath) {
    if (!dashboardEnabled) {
      return withCommonHeaders(new NextResponse(null, { status: 404 }), request)
    }

    // Forward x-pathname so the upcoming payload-totp plugin can read the active admin route.
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-pathname', pathname)

    const response = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    })
    response.headers.set('X-Frame-Options', 'DENY')
    return withCommonHeaders(response, request)
  }

  const isApiPath = pathname === '/api' || pathname.startsWith('/api/')
  if (isApiPath) {
    const isRevalidatePath = pathname === '/api/revalidate'
    if (!dashboardEnabled && !isRevalidatePath) {
      return withCommonHeaders(new NextResponse(null, { status: 404 }), request)
    }

    return withCommonHeaders(NextResponse.next(), request)
  }

  const response = handleI18nRouting(request)
  const firstSegment = pathname.split('/')[1]
  if (firstSegment === 'en' || firstSegment === 'ar') {
    response.headers.set('Content-Language', firstSegment)
  }

  return withCommonHeaders(response, request)
}

export const config = {
  matcher: ['/((?!_next|.*\\..*).*)'],
}
