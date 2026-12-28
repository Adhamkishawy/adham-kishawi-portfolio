import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import createMiddleware from 'next-intl/middleware'

import { routing } from './i18n/routing'
import { NOT_FOUND_HEADER } from './lib/not-found-status'
import { isAllowedPublicSubpath, queryPageSubpath } from './lib/public-routes'

const handleI18nRouting = createMiddleware(routing)

function withCommonHeaders(response: NextResponse, request: NextRequest): NextResponse {
  response.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  // Clickjacking: only this site may frame its pages (SAMEORIGIN, not DENY, so
  // the dashboard's own previews keep working). The admin tightens it to DENY.
  if (!response.headers.has('X-Frame-Options')) {
    response.headers.set('X-Frame-Options', 'SAMEORIGIN')
  }
  response.headers.set('Content-Security-Policy', "frame-ancestors 'self'; base-uri 'self'; object-src 'none'")
  // The site never needs these browser features; deny them to every frame.
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  )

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

  const [, firstSegment, ...rest] = pathname.split('/')
  const isLocale = firstSegment === 'en' || firstSegment === 'ar'

  // Unknown pages get the localized 404 with a real HTTP 404, decided here before
  // rendering starts (Cache Components sends a 200 shell first, so notFound() in a
  // page cannot set the status). The allowlist (static pages + /work/<slug>) lives
  // in src/lib/public-routes.ts — add every new public page there.
  const subpath = `/${rest.join('/')}`.replace(/\/$/, '') || '/'
  if (isLocale && !isAllowedPublicSubpath(subpath)) {
    const url = request.nextUrl.clone()
    url.pathname = `/${firstSegment}/page-not-found`
    const notFoundResponse = NextResponse.rewrite(url, { status: 404 })
    notFoundResponse.headers.set('Content-Language', firstSegment)
    // FR-008 marker for the OpenNext custom worker (worker.ts): on the Worker,
    // OpenNext serves the prerendered rewrite target from its cache with status
    // 200 and drops the 404 set above, so the worker restores 404 from this
    // header. The worker strips it before the response reaches the client.
    notFoundResponse.headers.set(NOT_FOUND_HEADER, '1')
    return withCommonHeaders(notFoundResponse, request)
  }

  let response = handleI18nRouting(request)
  const queryPage = isLocale ? queryPageSubpath(subpath, request.nextUrl.searchParams) : null
  if (queryPage) {
    const url = request.nextUrl.clone()
    url.pathname = `/${firstSegment}${queryPage}`
    // Keep what next-intl adds for the visitor: the locale cookie and hreflang links.
    const rewritten = NextResponse.rewrite(url)
    const links = response.headers.get('link')
    if (links) rewritten.headers.set('link', links)
    for (const cookie of response.cookies.getAll()) rewritten.cookies.set(cookie)
    response = rewritten
  }
  if (isLocale) {
    response.headers.set('Content-Language', firstSegment)
  }

  return withCommonHeaders(response, request)
}

export const config = {
  matcher: ['/((?!_next|.*\\..*).*)'],
}
