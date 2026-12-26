import { afterEach, describe, expect, it, vi } from 'vitest'

import { PICTURE_MESSAGES, projectPictureEndpoint } from '@/endpoints/project-picture'
import { MAX_PICTURE_BYTES, isWebp, readPicture, storePicture, type PictureStore } from '@/lib/project-pictures'

const owner = vi.hoisted(() => ({ verified: true }))
vi.mock('@/auth/require-2fa', () => ({ ownerVerified: async () => owner.verified }))

const webp = (size = 64) => {
  const bytes = new Uint8Array(size)
  bytes.set([...'RIFF'].map((c) => c.charCodeAt(0)), 0)
  bytes.set([...'WEBP'].map((c) => c.charCodeAt(0)), 8)
  return bytes.buffer
}
const memory = () => {
  const map = new Map<string, ArrayBuffer>()
  const store: PictureStore = {
    put: async (key, value) => void map.set(key, value),
    get: async (key) => map.get(key) ?? null,
  }
  return { map, store }
}
const send = (body: ArrayBuffer, { store = memory().store as PictureStore | undefined, length }: { store?: PictureStore; length?: number } = {}) =>
  projectPictureEndpoint.handler({
    headers: new Headers({ 'content-length': String(length ?? body.byteLength) }),
    arrayBuffer: async () => body,
    payload: { config: { custom: { pictures: store } } },
  } as never)

afterEach(() => {
  owner.verified = true
})

describe('project pictures', () => {
  it('stores under a name made from the content, and serves only such names', async () => {
    const { map, store } = memory()
    const src = await storePicture(store, webp())
    expect(src).toMatch(/^\/media\/[0-9a-f]{40}\.webp$/)
    expect(await storePicture(store, webp())).toBe(src)
    expect(map.size).toBe(1)
    expect((await readPicture(store, src.slice('/media/'.length)))?.byteLength).toBe(64)
    for (const name of ['../secret', 'x.webp', `${'a'.repeat(40)}.png`, '']) expect(await readPicture(store, name)).toBeNull()
  })

  it('knows a WebP from anything else', () => {
    expect(isWebp(new Uint8Array(webp()))).toBe(true)
    expect(isWebp(new Uint8Array(64))).toBe(false)
    expect(isWebp(new TextEncoder().encode('<svg onload=alert(1)>'))).toBe(false)
  })
})

describe('POST /api/projects/picture', () => {
  it('stores the verified owner’s picture', async () => {
    const response = (await send(webp())) as Response
    expect(response.status).toBe(200)
    expect(((await response.json()) as { src: string }).src).toContain('/media/')
  })

  it('refuses everyone else before reading the file', async () => {
    owner.verified = false
    const response = (await send(webp())) as Response
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ message: PICTURE_MESSAGES.notAllowed })
  })

  it('refuses what is too large, by its header or by its real size, and what is not a picture', async () => {
    expect(((await send(webp(), { length: MAX_PICTURE_BYTES + 1 })) as Response).status).toBe(413)
    expect(((await send(webp(MAX_PICTURE_BYTES + 1), { length: 10 })) as Response).status).toBe(413)
    expect(((await send(new ArrayBuffer(64))) as Response).status).toBe(415)
  })

  it('says so when there is nowhere to store it', async () => {
    const response = (await projectPictureEndpoint.handler({
      headers: new Headers(),
      arrayBuffer: async () => webp(),
      payload: { config: {} },
    } as never)) as Response
    expect(response.status).toBe(503)
  })
})
