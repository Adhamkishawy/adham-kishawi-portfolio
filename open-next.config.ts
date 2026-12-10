// OpenNext caching for a small site on Workers Free (research.md §2):
// KV incremental cache + D1 tag cache + Durable Object revalidation queue. All within free tiers.
// KV, not R2: R2 needs a payment method on file (docs/rnd/00-decisions.md, 2026-12-09).
// KV is eventually consistent (up to ~60 s across locations), which fits the ≤ 60 s settings refresh.
import { defineCloudflareConfig } from '@opennextjs/cloudflare/config'
import kvIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache'
import doQueue from '@opennextjs/cloudflare/overrides/queue/do-queue'
import d1NextTagCache from '@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache'

export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
  tagCache: d1NextTagCache,
  queue: doQueue,
})
