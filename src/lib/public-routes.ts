/**
 * The public route allowlist (T022, contracts/routes.md §2), kept pure — no
 * Next imports — so unit tests run edge-free and `src/proxy.ts` stays the only
 * place deciding what renders publicly.
 *
 * A `/<locale>/...` subpath renders only when it is one of the static pages
 * below or a single-segment lowercase kebab-case case-study slug under
 * `/work/`. Everything else is rewritten to the localized 404 with a real
 * HTTP 404 before rendering starts (unknown `/work/<slug>` values pass the
 * shape check here and let the page's `notFound()` answer — FR-009).
 */

/** Static public pages that exist below `/<locale>` (add pages here only). */
export const PUBLIC_PAGES: ReadonlySet<string> = new Set([
  '/',
  '/work',
  '/about',
  '/services',
  '/resume',
  '/faq',
  '/contact',
  '/privacy',
])

// Single-segment lowercase kebab-case (contracts/routes.md §2): the case-study
// slug is shared between /en/work/<slug> and /ar/work/<slug> (FR-009).
const WORK_DETAIL_PATH_RE = /^\/work\/[a-z0-9]+(?:-[a-z0-9]+)*$/

/** True for a case-study detail path like `/work/crm-dashboard`. */
export function isWorkDetailPath(subpath: string): boolean {
  return WORK_DETAIL_PATH_RE.test(subpath)
}

/** True when `/<locale> + subpath` is an allowed public page. */
export function isAllowedPublicSubpath(subpath: string): boolean {
  return PUBLIC_PAGES.has(subpath) || isWorkDetailPath(subpath)
}

/**
 * Pages that answer a query string on the server. Without one of these
 * parameters the page is prerendered and served from the cache; with one,
 * src/proxy.ts rewrites to its twin under `/with-query`, which renders per
 * request. Any other parameter (utm_…, _rsc) keeps the prerendered page.
 */
const QUERY_PAGES: ReadonlyMap<string, readonly string[]> = new Map([
  ['/work', ['category', 'skill']],
  ['/contact', ['message', 'intent']],
  ['/faq', ['q']],
])

/** The subpath that renders this request's query, or null when the page itself does. */
export function queryPageSubpath(subpath: string, query: URLSearchParams): string | null {
  return QUERY_PAGES.get(subpath)?.some((name) => query.has(name)) ? `/with-query${subpath}` : null
}
