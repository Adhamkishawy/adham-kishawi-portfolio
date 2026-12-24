import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const revalidateTag = vi.fn()
vi.mock('next/cache', () => ({ revalidateTag }))

const { makeRevalidateCollectionHooks, makeRevalidateGlobalHook, revalidateContentTags } =
  await import('@/hooks/revalidateContent')
const { verifyRevalidate } = await import('@/lib/revalidate-signature')
const { POST } = await import('@/app/api/revalidate/route')
const { signRevalidate } = await import('@/lib/revalidate-signature')

const fetchMock = vi.fn()

beforeEach(() => {
  revalidateTag.mockReset()
  fetchMock.mockReset().mockResolvedValue({ ok: true, status: 200 })
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('PUBLIC_SITE_URL', 'https://site.example//')
  vi.stubEnv('REVALIDATE_SECRET', 'shh')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('revalidateContentTags', () => {
  it('drops each unique tag locally and sends one signed POST', async () => {
    await revalidateContentTags(['faq', 'faq', 'books'])
    expect(revalidateTag.mock.calls).toEqual([
      ['faq', { expire: 0 }],
      ['books', { expire: 0 }],
    ])
    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('https://site.example/api/revalidate')
    expect(JSON.parse(init.body)).toEqual({ tags: ['faq', 'books'] })
    const ts = Number(init.headers['x-revalidate-ts'])
    expect(
      await verifyRevalidate('shh', init.body, ts, init.headers['x-revalidate-signature'], ts),
    ).toBe(true)
  })

  it('uses the { tag } shape for a single tag', async () => {
    await revalidateContentTags(['faq'])
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({ tag: 'faq' })
  })

  it('does nothing for an empty list', async () => {
    await revalidateContentTags([])
    expect(revalidateTag).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['PUBLIC_SITE_URL', ''],
    ['REVALIDATE_SECRET', ''],
    ['NODE_ENV', 'test'],
  ])('stays local when %s=%s', async (name, value) => {
    vi.stubEnv(name, value)
    await revalidateContentTags(['faq'])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('never throws: local and remote failures only warn, without the secret', async () => {
    const warn = vi.fn()
    revalidateTag.mockImplementation(() => {
      throw new Error('no store')
    })
    fetchMock.mockResolvedValueOnce({ ok: false, status: 401 })
    await revalidateContentTags(['faq'], { warn })
    fetchMock.mockRejectedValueOnce(new Error('timeout'))
    await revalidateContentTags(['faq'], { warn })
    fetchMock.mockRejectedValueOnce('x')
    await revalidateContentTags(['faq'], { warn })
    expect(warn).toHaveBeenCalledTimes(3)
    expect(warn.mock.calls.flat().join()).not.toContain('shh')
  })

  it('hooks honour context.skipRevalidate', async () => {
    const req = { payload: { logger: { warn: vi.fn() } } }
    const collection = makeRevalidateCollectionHooks(['projects'])
    const hooks = [
      collection.afterChange[0]!,
      collection.afterDelete[0]!,
      makeRevalidateGlobalHook(['site-settings']),
    ] as Array<(args: unknown) => unknown>
    for (const run of hooks) await run({ req, context: { skipRevalidate: true } })
    expect(revalidateTag).not.toHaveBeenCalled()
    for (const run of hooks) await run({ req, context: {} })
    expect(revalidateTag).toHaveBeenCalledTimes(3)
  })
})

describe('POST /api/revalidate', () => {
  const now = () => Math.floor(Date.now() / 1000)

  async function post(
    body: string,
    options: { secret?: string; ts?: number | string; signature?: string } = {},
  ) {
    const ts = options.ts ?? now()
    const signature =
      options.signature ?? (await signRevalidate(options.secret ?? 'shh', body, Number(ts)))
    return POST(
      new Request('https://site.example/api/revalidate', {
        method: 'POST',
        body,
        headers: { 'x-revalidate-ts': String(ts), 'x-revalidate-signature': signature },
      }),
    )
  }

  it('revalidates a signed { tag } and deduplicated { tags }', async () => {
    expect((await post(JSON.stringify({ tag: 'faq' }))).status).toBe(200)
    expect((await post(JSON.stringify({ tags: ['books', 'books'] }))).status).toBe(200)
    expect(revalidateTag.mock.calls.map((call) => call[0])).toEqual(['faq', 'books'])
  })

  it('is closed when the secret is not configured', async () => {
    vi.stubEnv('REVALIDATE_SECRET', '')
    expect((await post(JSON.stringify({ tag: 'faq' }), { secret: 'x' })).status).toBe(401)
  })

  const good = JSON.stringify({ tag: 'faq' })
  it.each([
    ['wrong secret', good, { secret: 'nope' }],
    ['stale timestamp', good, { ts: 1000 }],
    ['future timestamp', good, { ts: 9_999_999_999 }],
    ['fractional timestamp', good, { ts: '1.5' }],
    ['garbage signature', good, { signature: 'zz' }],
    ['invalid JSON', '{', {}],
    ['not an object', '"faq"', {}],
    ['unknown tag', '{"tag":"users"}', {}],
    ['one unknown in tags', '{"tags":["faq","users"]}', {}],
    ['non-string in tags', '{"tags":[1]}', {}],
    ['empty tags', '{"tags":[]}', {}],
  ])('rejects %s with a uniform 401', async (_name, body, options) => {
    const response = await post(body, options)
    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ ok: false })
    expect(revalidateTag).not.toHaveBeenCalled()
  })
})
