# Spike results: 001 Site Foundation

## T001 Prerequisites (checked 2026-12-09)

| Item | Status | Notes |
|---|---|---|
| Node 24.24.0 | ✅ | Installed with fnm 1.39.0 (winget `Schniz.fnm`). System Node 24.20.0 is untouched; `.nvmrc` pins 24.24.0 for this repo |
| pnpm 11.29.0 | ✅ | Through corepack 0.37 from `packageManager`. Install scripts are allowed only for the packages in `pnpm-workspace.yaml` |
| Local dev | ✅ | `pnpm dev` serves `/admin` and `/admin/login` (HTTP 200) on local Miniflare D1. Typecheck and lint pass |
| Linux build environment | ✅ | **GitHub Actions** (`.github/workflows/cloudflare.yml`, manual trigger). WSL Ubuntu wasn't installed, and Docker Desktop crashed repeatedly during `pnpm install` (machine: ~1 GB RAM free, 10 GB free on C:) |
| Cloudflare API token | ✅ | Verified active, user **adhamkishawi@gmail.com**, account `06fc2a5b…`. In git-ignored `.env.deploy` and as GitHub secrets. The Windows OAuth login (adhambinkishawi@gmail.com) stays untouched. ⚠️ The token was pasted in chat once: **roll it after the spike** |
| R2 | ❌ Not used | Needs a payment method on file and Adham has none (2026-12-09). Replaced by **KV** for the OpenNext cache; Media collection removed until a card-less storage is chosen |
| Cloudflare resources | ✅ | D1 `adham-portfolio` + `adham-portfolio-tags`, KV `adham-portfolio-cache`, workers.dev subdomain `adhamkishawi` |
| Resend API key | ⏳ Adham | Free account (3,000 emails/month). Needed for password reset in US3 |
| GitHub | ✅ | Private repo `Adhamkishawy/adham-kishawi-portfolio` (new account). `references/` photos were removed from all git history before the first push and are git-ignored |

## T012 Payload on Workers Free

Run 2026-12-09 18:38–18:40 UTC on `https://adham-portfolio.adhamkishawi.workers.dev` (deployed from GitHub Actions run 48375434504; bundle 14.6 MiB, 3.4 MiB gzip; startup 364 ms). Load: 1 first-register + 20 logins + 20 settings-edit views + 10 dashboard loads, 1.5 s apart, one session.

Pass rule (T013): zero 1102 errors **and** every request under 50 D1 queries **and** p95 `cpuTime` ≤ 10 ms, over 20 logins + 20 settings-edit-view loads within 10 minutes + 10 dashboard loads. Also confirm the admin works with `cacheComponents: true`.

**What the visitor saw** (client timings, from Egypt):

| Request | n | HTTP status | p50 | max |
|---|---|---|---|---|
| first-register | 1 | 200 ×1 | 2169 ms | 2169 ms |
| login | 20 | 200 ×20 | 488 ms | 1003 ms |
| settings edit view | 20 | **200 ×17, 503 ×3** | 256 ms | 1360 ms |
| dashboard | 10 | 200 ×10 | 415 ms | 710 ms |

**What the Worker recorded** (Cloudflare GraphQL `workersInvocationsAdaptive` + `d1AnalyticsAdaptiveGroups`, same window; analytics is per invocation, not per route, and `wrangler tail` could not connect from this network):

| Outcome | Invocations | CPU p50 | CPU p75 | CPU p99 / max |
|---|---|---|---|---|
| success | 23 | 46 ms | 64 ms | 761 ms (cold start) |
| **exceededResources (1102)** | **25** | 10 ms | 10 ms | 48 ms |

D1 in the window: `adham-portfolio` 17 reads + 19 writes, `adham-portfolio-tags` 1 read: far below 50 queries per request.

### Result: **FAIL** on two of three conditions

- ❌ 1102 errors: **25 invocations** hit the CPU limit; 3 of them reached the visitor as HTTP 503 on the settings page (the rest failed after the response, e.g. background cache work).
- ❌ p95 `cpuTime` ≤ 10 ms: successful admin requests need **~46 ms median**, 4–6× the Free limit. Payload's admin is simply too heavy for Workers Free.
- ✅ D1 queries: far under 50 per request.
- ✅ `cacheComponents: true`: admin pages render in the built Worker (login, dashboard, settings edit = 200).

### Prepared locally (2026-12-09, before deploy)

- The spike config is ready: real `SiteSettings` global (all data-model fields, owner-only access), `auth.passwordHashIterations: 100000` (a **Payload-wide** setting in `payload.config.ts`, not a Users option as T012/T015/T052 say), `graphQL.disable: true`, console logger, `cacheComponents: true`.
- Local check with `cacheComponents: true`: `/admin`, `/admin/create-first-user` and `/admin/login` return 200 with no errors in the dev log. `GET /api/globals/site-settings` without a session returns **403** (FR-019).
- Still to prove on Workers: CPU time and D1 query counts, and that the admin works in the built Worker.

**Decision (T013, 2026-12-09)**: **local-admin mode**, as the pass rule requires. The deployed Worker serves only the public site; `/admin` and the auth/write APIs return 404 there (T021). Adham edits content with the dashboard running on his own machine against the production D1, and saves trigger a signed revalidate (T043/T044). Still $0. The only other way to keep the admin online is Workers Paid ($5/month, 30 s CPU), which needs Adham's approval.

**Follow-up**: the spike's owner account (adhamkishawi@gmail.com) exists in the production D1 with a random password stored in git-ignored `.env.deploy` (`OWNER_PASSWORD`). Change it from the local dashboard. Roll the Cloudflare API token (it was pasted in chat once).

## Known issue: 404 status on the Worker (2026-12-10)

Unknown URLs are rewritten by `src/proxy.ts` to `[locale]/page-not-found` with `{ status: 404 }` (Cache Components can't set the status from a page `notFound()`). Under `next dev` this returns **HTTP 404** with the localized page. On the Worker, OpenNext 1.20.20 serves the prerendered page from the cache (`x-nextjs-cache: STALE`) with **HTTP 200**, although its code passes `rewriteStatusCode`. The page is correct (localized content and `<title>`, `lang`/`dir`) and carries `noindex, nofollow`, so search engines treat it as a soft 404 (Next docs, `loading.md` "Status codes"). Follow-up: find why the rewrite status is lost (an OpenNext issue, or make the route dynamic) before launch; T028 asserts 404 only locally until then.
