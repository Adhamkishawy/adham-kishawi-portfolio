import { getCloudflareContext } from '@opennextjs/cloudflare'

import { getSharedPayload } from '@/lib/payload-singleton'
import { readPicture, type PictureStore } from '@/lib/project-pictures'

/** On the Worker the binding is at hand; locally the dashboard's own store is used. */
async function pictureStore(): Promise<PictureStore | undefined> {
  if (process.env.NODE_ENV === 'production') {
    const { env } = await getCloudflareContext({ async: true })
    return env.NEXT_INC_CACHE_KV as unknown as PictureStore
  }
  return (await getSharedPayload()).config.custom?.pictures as PictureStore | undefined
}

/** A project picture uploaded from the dashboard (src/lib/project-pictures.ts). */
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const store = await pictureStore()
  const picture = store ? await readPicture(store, (await params).name) : null
  if (!picture) return new Response(null, { status: 404 })
  return new Response(picture, {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  })
}
