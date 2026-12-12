import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { POST } from '@/app/api/revalidate/route'
import { signRevalidate } from '@/lib/revalidate-signature'

// T044: the route handler is exercised directly with Request objects (no server
// boot). `next/cache` is mocked so the test can assert the revalidateTag call
// itself instead of needing a live cache.
const { revalidateTagMock } = vi.hoisted(() => ({ revalidateTagMock: vi.fn() }))
vi.mock('next/cache', () => ({
  revalidateTag: revalidateTagMock,
  unstable_cache: (fn: unknown) => fn,
  cacheTag: vi.fn(),
  cacheLife: vi.fn(),
}))

const SECRET = 'int-test-revalidate-secret'
const ENDPOINT = 'http://localhost/api/revalidate'
const VALID_BODY = JSON.stringify({ tag: 'site-settings' })

/** POST the route with a correctly signed request for the given body and clock. */
async function postSigned(body: string, ts: number, secret: string = SECRET): Promise<Response> {
  const signature = await signRevalidate(secret, body, ts)
  return POST(
    new Request(ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-revalidate-ts': String(ts),
        'x-revalidate-signature': signature,
      },
      body,
    }),
  )
}

describe('POST /api/revalidate (T044)', () => {
  let originalSecret: string | undefined

  beforeEach(() => {
    originalSecret = process.env.REVALIDATE_SECRET
    process.env.REVALIDATE_SECRET = SECRET
    revalidateTagMock.mockReset()
  })

  afterEach(() => {
    if (originalSecret === undefined) {
      delete (process.env as Record<string, string | undefined>).REVALIDATE_SECRET
    } else {
      process.env.REVALIDATE_SECRET = originalSecret
    }
  })

  it('drops the cache for a valid signed request', async () => {
    const ts = Math.floor(Date.now() / 1000)
    const response = await postSigned(VALID_BODY, ts)

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ ok: true })
    expect(revalidateTagMock).toHaveBeenCalledTimes(1)
    expect(revalidateTagMock).toHaveBeenCalledWith('site-settings', { expire: 0 })
  })

  it('answers 401 for a bad signature and never revalidates', async () => {
    const ts = Math.floor(Date.now() / 1000)
    const response = await postSigned(VALID_BODY, ts, 'the-wrong-secret')

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ ok: false })
    expect(revalidateTagMock).not.toHaveBeenCalled()
  })

  it('answers 401 for a stale timestamp', async () => {
    const staleTs = Math.floor(Date.now() / 1000) - 301
    const response = await postSigned(VALID_BODY, staleTs)

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ ok: false })
    expect(revalidateTagMock).not.toHaveBeenCalled()
  })

  it('answers 401 for correctly signed request for another tag', async () => {
    const ts = Math.floor(Date.now() / 1000)
    const response = await postSigned(JSON.stringify({ tag: 'users' }), ts)

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ ok: false })
    expect(revalidateTagMock).not.toHaveBeenCalled()
  })

  it('revalidates each tag of a valid signed { tags } array', async () => {
    const ts = Math.floor(Date.now() / 1000)
    const response = await postSigned(JSON.stringify({ tags: ['projects', 'skills'] }), ts)

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ ok: true })
    expect(revalidateTagMock).toHaveBeenCalledTimes(2)
    expect(revalidateTagMock).toHaveBeenNthCalledWith(1, 'projects', { expire: 0 })
    expect(revalidateTagMock).toHaveBeenNthCalledWith(2, 'skills', { expire: 0 })
  })

  it('still accepts a single { tag } body (Feature 001 compatible)', async () => {
    const ts = Math.floor(Date.now() / 1000)
    const response = await postSigned(JSON.stringify({ tag: 'projects' }), ts)

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ ok: true })
    expect(revalidateTagMock).toHaveBeenCalledTimes(1)
    expect(revalidateTagMock).toHaveBeenCalledWith('projects', { expire: 0 })
  })

  it('answers 401 for an empty tags array and never revalidates', async () => {
    const ts = Math.floor(Date.now() / 1000)
    const response = await postSigned(JSON.stringify({ tags: [] }), ts)

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ ok: false })
    expect(revalidateTagMock).not.toHaveBeenCalled()
  })

  it('answers 401 when any tag in the array is unknown and never revalidates', async () => {
    const ts = Math.floor(Date.now() / 1000)
    const response = await postSigned(JSON.stringify({ tags: ['projects', 'users'] }), ts)

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ ok: false })
    expect(revalidateTagMock).not.toHaveBeenCalled()
  })

  it('answers 401 for everything when REVALIDATE_SECRET is unset', async () => {
    delete (process.env as Record<string, string | undefined>).REVALIDATE_SECRET
    const ts = Math.floor(Date.now() / 1000)
    const response = await postSigned(VALID_BODY, ts)

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ ok: false })
    expect(revalidateTagMock).not.toHaveBeenCalled()
  })
})
