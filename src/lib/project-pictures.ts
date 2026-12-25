/**
 * Project pictures uploaded from the dashboard (specs/011-work-orbit US2).
 *
 * They live in the Workers KV namespace the site already uses, under `media/`:
 * free, and no payment card (R2 needs one). A name is the hash of the file, so
 * a stored picture never changes and can be cached for a year. The browser
 * has already made it a web-ready WebP (PictureField), so the server only
 * checks and stores it.
 */

/** After resizing in the browser a screenshot is well under this. */
export const MAX_PICTURE_BYTES = 3 * 1024 * 1024
const PREFIX = 'media/'
const NAME = /^[0-9a-f]{40}\.webp$/

export type PictureStore = {
  put(key: string, value: ArrayBuffer): Promise<void>
  get(key: string, type: 'arrayBuffer'): Promise<ArrayBuffer | null>
}

export function isWebp(bytes: Uint8Array): boolean {
  const text = (from: number) => String.fromCharCode(...bytes.subarray(from, from + 4))
  return bytes.length > 16 && text(0) === 'RIFF' && text(8) === 'WEBP'
}

/** Stores a picture and returns the address the site serves it from. */
export async function storePicture(store: PictureStore, bytes: ArrayBuffer): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
  const name = `${hex.slice(0, 40)}.webp`
  await store.put(PREFIX + name, bytes)
  return `/media/${name}`
}

/** Null for anything that is not one of our own names. */
export async function readPicture(store: PictureStore, name: string): Promise<ArrayBuffer | null> {
  return NAME.test(name) ? store.get(PREFIX + name, 'arrayBuffer') : null
}
