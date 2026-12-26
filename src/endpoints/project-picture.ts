/**
 * POST /api/projects/picture (specs/011-work-orbit US2): the dashboard's
 * picture upload. Only the fully verified owner session (password + second
 * step) may store a file, and only a WebP within the size limit. The dashboard
 * itself runs on Adham's machine; the deployed Worker answers 404 here
 * (src/proxy.ts).
 */
import type { Endpoint } from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { MAX_PICTURE_BYTES, isWebp, storePicture, type PictureStore } from '../lib/project-pictures'

import { jsonError } from './two-factor'

export const PICTURE_MESSAGES = {
  notAllowed: { en: 'Log in with your second step first.', ar: 'سجّل الدخول بالخطوة التانية الأول.' },
  tooLarge: { en: 'The picture is too large.', ar: 'الصورة حجمها كبير.' },
  notPicture: { en: 'This file is not a picture.', ar: 'الملف ده مش صورة.' },
  noStore: { en: 'Picture storage is not available.', ar: 'مكان حفظ الصور مش متاح.' },
}

export const projectPictureEndpoint: Endpoint = {
  path: '/picture',
  method: 'post',
  handler: async (req) => {
    if (!(await ownerVerified({ req }))) return jsonError(403, PICTURE_MESSAGES.notAllowed)
    if (Number(req.headers.get('content-length') ?? 0) > MAX_PICTURE_BYTES) {
      return jsonError(413, PICTURE_MESSAGES.tooLarge)
    }
    const bytes = await req.arrayBuffer?.()
    if (!bytes || !isWebp(new Uint8Array(bytes))) return jsonError(415, PICTURE_MESSAGES.notPicture)
    if (bytes.byteLength > MAX_PICTURE_BYTES) return jsonError(413, PICTURE_MESSAGES.tooLarge)
    const store = req.payload.config.custom?.pictures as PictureStore | undefined
    if (!store) return jsonError(503, PICTURE_MESSAGES.noStore)
    return Response.json({ src: await storePicture(store, bytes) })
  },
}
