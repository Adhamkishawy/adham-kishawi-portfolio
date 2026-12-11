import type { GlobalAfterChangeHook } from 'payload'

import { makeRevalidateGlobalHook } from './revalidateContent'

// T043 → T008 (FR-013/FR-019): every successful SiteSettings save drops the
// `site-settings` cache for two audiences:
// - the local preview (pnpm dashboard) — plain revalidateTag inside the Next request;
// - the deployed Worker — it never runs the dashboard (T013 local-admin mode), so we
//   POST an HMAC-signed `{ tag }` to ${PUBLIC_SITE_URL}/api/revalidate (T044), which
//   calls revalidateTag on the live site.
//
// The shared mechanics live in revalidateContent.ts; this export only keeps the
// Feature 001 import path (src/globals/SiteSettings.ts) stable. Seed and tests opt
// out with `context.skipRevalidate = true`.
export const revalidateSiteSettings: GlobalAfterChangeHook =
  makeRevalidateGlobalHook(['site-settings'])
