import { describe, expect, it } from 'vitest'

import { NOT_FOUND_HEADER, applyNotFoundStatus } from '@/lib/not-found-status'

// FR-008 fix: OpenNext serves the prerendered not-found rewrite with status
// 200 and drops the 404 the proxy set, so worker.ts re-issues marked 200
// responses as 404 through applyNotFoundStatus. Pure Response in / Response
// out — no Next, no Worker runtime, so this runs in the fast unit project.

/** A response the way the proxy marks it (marker header on, status as given). */
function markedResponse(options: { status?: number; body?: BodyInit | null } = {}): Response {
  // `null` is a meaningful value here (a bodyless response), so only an
  // omitted `body` falls back to the default string.
  const body = options.body === undefined ? 'not-found page body' : options.body
  const response = new Response(body, {
    status: options.status ?? 200,
  })
  response.headers.set(NOT_FOUND_HEADER, '1')
  return response
}

describe('applyNotFoundStatus (FR-008)', () => {
  it('re-issues a marked 200 as a real 404 with "Not Found" status text', () => {
    const result = applyNotFoundStatus(markedResponse())

    expect(result.status).toBe(404)
    expect(result.statusText).toBe('Not Found')
  })

  it('keeps the body and the other headers of the marked response', async () => {
    const marked = markedResponse({ body: 'localized page body' })
    marked.headers.set('Content-Language', 'en')
    marked.headers.set('X-Robots-Tag', 'noindex, nofollow')

    const result = applyNotFoundStatus(marked)

    expect(await result.text()).toBe('localized page body')
    expect(result.headers.get('content-language')).toBe('en')
    expect(result.headers.get('x-robots-tag')).toBe('noindex, nofollow')
  })

  it('strips the internal marker from the 404 it creates', () => {
    const result = applyNotFoundStatus(markedResponse())

    expect(result.headers.get(NOT_FOUND_HEADER)).toBeNull()
  })

  it('keeps a marked response that already has the right status (the `next dev` case)', async () => {
    const result = applyNotFoundStatus(markedResponse({ status: 404 }))

    expect(result.status).toBe(404)
    expect(result.headers.get(NOT_FOUND_HEADER)).toBeNull()
    expect(await result.text()).toBe('not-found page body')
  })

  it('does not touch a marked response with an error status', () => {
    const result = applyNotFoundStatus(markedResponse({ status: 500 }))

    expect(result.status).toBe(500)
    expect(result.headers.get(NOT_FOUND_HEADER)).toBeNull()
  })

  it('passes an unmarked response through unchanged', async () => {
    const ok = new Response('home page body', {
      status: 200,
      headers: { 'Content-Language': 'en' },
    })

    const result = applyNotFoundStatus(ok)

    expect(result.status).toBe(200)
    expect(await result.text()).toBe('home page body')
    expect(result.headers.get('content-language')).toBe('en')
    expect(result.headers.get(NOT_FOUND_HEADER)).toBeNull()
  })

  it('keeps a null body null (HEAD-style requests)', () => {
    const result = applyNotFoundStatus(markedResponse({ body: null }))

    expect(result.status).toBe(404)
    expect(result.body).toBeNull()
  })

  it('only reacts to the exact marker value "1"', () => {
    const imposter = new Response('page body')
    imposter.headers.set(NOT_FOUND_HEADER, 'yes')

    const result = applyNotFoundStatus(imposter)

    expect(result.status).toBe(200)
    expect(result.headers.get(NOT_FOUND_HEADER)).toBeNull()
  })
})
