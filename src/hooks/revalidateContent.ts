import { revalidateTag } from 'next/cache'
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  GlobalAfterChangeHook,
} from 'payload'

import { signRevalidate } from '@/lib/revalidate-signature'

/**
 * Shared HMAC-signed cache-tag invalidation (T008, FR-019 / data-model.md §1.4).
 *
 * Every Feature 002 collection and global registers hooks from this module. A save:
 * 1. drops the local Next.js cache for each tag — `revalidateTag(tag, { expire: 0 })`
 *    so the next local render re-reads the database;
 * 2. when PUBLIC_SITE_URL + REVALIDATE_SECRET are set (the local-admin dashboard
 *    writing to the production D1, T013 local-admin mode), sends ONE HMAC-signed
 *    POST to ${PUBLIC_SITE_URL}/api/revalidate (T009) so the live Worker drops the
 *    same tags at once instead of after the one-day CONTENT_CACHE_LIFE window.
 *
 * The remote POST never fails the save: the data is already written and the public
 * cache refreshes on its own within a day (CONTENT_CACHE_LIFE) — a warning is
 * logged instead (never the secret). Seed and tests opt out with `context.skipRevalidate = true`,
 * and under NODE_ENV=test the network POST is skipped entirely.
 */

const REMOTE_TIMEOUT_MS = 5_000

/** Every cache tag a save may invalidate (contracts/routes.md §6 ALLOWED_TAGS). */
export const ALLOWED_REVALIDATE_TAGS = [
  'site-settings',
  'projects',
  'skills',
  'timeline',
  'services',
  'testimonials',
  'faq',
  'about-profile',
  'privacy-policy',
  'books',
  'companion-tour',
] as const satisfies readonly string[]

export type RevalidateTag = (typeof ALLOWED_REVALIDATE_TAGS)[number]

/** Payload-style logger: only `warn` is used, so `req.payload.logger` slots in directly. */
export type RevalidateLogger = { warn: (message: string) => void }

/**
 * Drop every cache tag for one save, locally and (when configured) on the live
 * Worker. Never throws; network problems only produce a logger warning.
 */
export async function revalidateContentTags(
  tags: RevalidateTag[],
  logger?: RevalidateLogger,
): Promise<void> {
  const unique = [...new Set(tags)]
  if (unique.length === 0) return

  // Local preview. expire: 0 — the next local render re-reads the database.
  for (const tag of unique) {
    try {
      revalidateTag(tag, { expire: 0 })
    } catch {
      // Outside a Next request (pnpm seed through `payload run`) there is no request
      // store to invalidate. Nothing is being rendered, so this is fine.
    }
  }

  const siteUrl = process.env.PUBLIC_SITE_URL?.trim().replace(/\/+$/, '')
  const secret = process.env.REVALIDATE_SECRET

  // Plain local dev has no live site to inform; under vitest (NODE_ENV=test) we
  // never touch the network, whatever the developer's .env contains.
  if (!siteUrl || !secret || process.env.NODE_ENV === 'test') {
    return
  }

  // One POST for the whole save: `{ tag }` keeps the Feature 001 shape, `{ tags }` batches.
  const ts = Math.floor(Date.now() / 1000)
  const body = JSON.stringify(unique.length === 1 ? { tag: unique[0] } : { tags: unique })
  const signature = await signRevalidate(secret, body, ts)

  try {
    const response = await fetch(`${siteUrl}/api/revalidate`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-revalidate-ts': String(ts),
        'x-revalidate-signature': signature,
      },
      body,
      signal: AbortSignal.timeout(REMOTE_TIMEOUT_MS),
    })

    if (!response.ok) {
      logger?.warn(
        `Content saved, but the live site answered ${response.status} to ` +
          '/api/revalidate — the public site keeps the old content for up to a day ' +
          '(CONTENT_CACHE_LIFE). Save again to retry.',
      )
    }
  } catch (error) {
    // Timeout or unreachable. Never includes the secret (it is never in the URL,
    // body or error message), only the transport error.
    logger?.warn(
      'Content saved, but /api/revalidate could not be reached: ' +
        `${error instanceof Error ? error.message : 'unknown error'}`,
    )
  }
}

/**
 * afterChange/afterDelete pair for a collection owning these cache tags
 * (e.g. `makeRevalidateCollectionHooks(['projects'])`).
 */
export function makeRevalidateCollectionHooks(tags: RevalidateTag[]): {
  afterChange: CollectionAfterChangeHook[]
  afterDelete: CollectionAfterDeleteHook[]
} {
  return {
    afterChange: [
      async ({ req, context }) => {
        if (context.skipRevalidate === true) return
        await revalidateContentTags(tags, req.payload.logger)
      },
    ],
    afterDelete: [
      async ({ req, context }) => {
        if (context.skipRevalidate === true) return
        await revalidateContentTags(tags, req.payload.logger)
      },
    ],
  }
}

/** afterChange hook for a global owning these cache tags (e.g. `['site-settings']`). */
export function makeRevalidateGlobalHook(tags: RevalidateTag[]): GlobalAfterChangeHook {
  return async ({ req, context }) => {
    if (context.skipRevalidate === true) {
      return
    }
    await revalidateContentTags(tags, req.payload.logger)
  }
}
