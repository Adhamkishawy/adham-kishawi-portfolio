// FR-008: unknown URLs must answer HTTP 404 with the localized page.
//
// src/proxy.ts rewrites them to /[locale]/page-not-found with { status: 404 }
// and marks the response with NOT_FOUND_HEADER. That is enough under
// `next dev`, but on the deployed Worker OpenNext serves the prerendered
// rewrite target from its cache and answers 200, dropping the status
// (specs/001-site-foundation/spike-results.md, "Known issue: 404 status on
// the Worker"). The custom worker (worker.ts) therefore calls this function
// on every response to restore the status from the marker.
//
// Pure `(response) => Response` on purpose: no imports, no globals beyond the
// standard fetch types, so the same code runs in the Worker and in the unit
// tests (tests/unit/not-found-status.test.ts).

/**
 * Internal marker set by src/proxy.ts on the not-found rewrite response.
 * Never meant for browsers; always stripped from the outgoing response.
 */
export const NOT_FOUND_HEADER = 'x-portfolio-not-found'

/**
 * Restores the real 404 that OpenNext drops (FR-008): a response marked by
 * the proxy with a 200 status is re-issued as 404 with the same body and
 * headers. Every other response passes through unchanged. In both cases the
 * internal marker is removed so it can never leak to clients.
 */
export function applyNotFoundStatus(response: Response): Response {
  const isMarkedNotFound = response.headers.get(NOT_FOUND_HEADER) === '1'

  if (isMarkedNotFound && response.status === 200) {
    const headers = new Headers(response.headers)
    headers.delete(NOT_FOUND_HEADER)
    return new Response(response.body, {
      status: 404,
      statusText: 'Not Found',
      headers,
    })
  }

  response.headers.delete(NOT_FOUND_HEADER)
  return response
}
