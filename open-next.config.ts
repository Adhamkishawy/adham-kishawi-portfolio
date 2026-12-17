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
  // Serve cached ISR/SSG pages straight from the routing layer (after src/proxy.ts),
  // before the Next server bundle — Next + Payload + every route module, ~14.6 MiB —
  // is evaluated. A cache hit then costs one KV read + one D1 tag lookup instead of
  // a full Next request on a cold isolate (the Workers Free CPU limit is 10 ms).
  // Middleware headers and the proxy's 404 rewrite status are still applied
  // (@opennextjs/aws routingHandler → applyResponseHeaders / computeStatusCode).
  // Safe here because the app does not use Cache Components / PPR (next.config.ts).
  // Misses, server actions, revalidation requests and dynamic routes fall through.
  enableCacheInterception: true,
})
