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

## T047 auth spike (2026-12-10)

`payload-totp@3.0.7` was installed and its dist source read (never registered in `payload.config.ts`; uninstalled again after the decision below). All four answers are **from source, not run** — no server was started.

### Q1: Can a custom endpoint set the plugin's verified state after a backup code?

**Yes.** The verified state is the cookie `` `${payload.config.cookiePrefix}-totp` `` holding `jwt.sign({ originalStrategy, userId }, payload.secret, { expiresIn: auth.tokenExpiration || 7200 })`, set through `next/headers` `cookies()` with `httpOnly` and the collection's cookie options (`dist/setCookie.js`). The `totp` auth strategy (`dist/strategy.js`) reads it, delegates to the recorded original strategy and tags the user `_strategy: 'totp'`, which `totpAccess` accepts as verified. The plugin's own `setSecret`/`verifyToken` endpoints do exactly this on success, so a custom backup-code endpoint can mint the same cookie after password + a valid unused code.
*Caveat:* `setCookie` is **not exported** from the package root (only `payloadTotp` and `totpAccess`); a custom endpoint must re-implement those ~25 lines (a deep import of `dist/setCookie.js` bypasses the exports map and would break without warning).

### Q2: Can a Users `afterLogin`/`afterChange` hook set the `payload-lng` cookie?

**Yes.** Payload's admin sets the language cookie `` `${config.cookiePrefix || 'payload'}-lng` `` via `nextCookies().set()` in `switchLanguageServerAction` (`@payloadcms/next/dist/layouts/Root/index.js`), and `getRequestLanguage` (`payload` core) reads it back with priority over `Accept-Language`. Collection hooks run in the same Next request context (AsyncLocalStorage) as the REST Route Handlers, where `cookies().set()` is legal — `@payloadcms/next`'s own `auth/login.js`/`auth/refresh.js`/`auth/logout.js` and payload-totp's `afterLogout`/`afterRefresh` **collection hooks** all set cookies this way.
*Caveat:* in the Local API (seed, integration tests) there is no Next request store and `cookies()` throws — the hook must guard (try/catch or a request-context check) so local API calls keep working.

### Q3: Do the plugin's code failures increment the shared `loginAttempts`?

**No — not literally.** v3.0.7 counts codes in its own hidden `totp-attempts` collection (one document per user, keyed by the user's ID, with its own `attempts` counter and `lockUntil`), using the collection's `maxLoginAttempts`/`lockTime` thresholds. Reaching the limit locks codes **and copies `lockUntil` onto the user document**, so the password login is refused too; Payload's unlock clears both (`resetCodeAttemptsAfterUnlock`). Their reason (README + `dist/utilities/codeAttempts.js`): Payload's login/refresh/logout write back the whole user document they read at start (payload PR #17596), so a counter on the user document can be rolled back by parallel requests from someone who knows the password. **Net effect for FR-017 (5 wrong codes → 15-minute lock shared with passwords) is met**; the literal `loginAttempts` field only counts password failures.

### Q4: Does payload-totp ship Arabic strings?

**Yes.** `dist/i18n/ar.js` provides Arabic under the `totpPlugin` namespace for the authenticator-app field label + description, the setup screen (title, Google-Authenticator description, manual-code entry, enter-code prompt, wrong-code error), the verify title and the "already configured" error; the plugin merges them into `config.i18n.translations` itself. They are Modern Standard Arabic, not Egyptian — overridable through our own `i18n.translations.ar.totpPlugin` if we want the Egyptian tone.

### Decision: **custom 2FA** (research.md §3 fallback)

The plugin is well built, but it cannot meet two locked requirements of data-model.md §2:

1. **Secret at rest is plaintext.** `setSecret.js` writes the raw base32 secret into the `totpSecret` text column and `verifyToken.js` reads it back unencrypted; 3.0.7 has no encryption option (T055's `TOTP_ENCRYPTION_KEY` assumption applies only to the custom path). `twoFactor.secret` ("encrypted at rest with a server secret") would require forking.
2. **No anti-replay.** `verifyToken.js` validates with `window: 1` and never records the accepted time step, so the same code can be reused within its validity from another session. `twoFactor.lastUsedStep` / FR-016a and the T050 test require rejecting that, and the plugin exposes no hook on its verify endpoint to add it.
3. Its schema (`totpSecret`/`totpSecretUI`/`hasTotp` fields + `totp-attempts` collection) diverges from the planned `twoFactor.*` group.

What the custom path reuses from the plugin's proven design (all confirmed in its source): custom admin views and providers **are** registerable in Payload 3.95 (`admin.components.views` + `admin.components.providers` — this was the fallback's open "[unverified]"); the verified-state pattern is a signed `{ userId, originalStrategy }` cookie read by a custom auth strategy placed before the local strategy; and the shared lockout should increment counters through a direct DB update (as `codeAttempts.js` does with `$inc`) rather than the user document, to dodge the PR #17596 write-back.

**Language: hook, not client component.** Users `afterLogin` + `afterChange` hooks copy `preferredAdminLanguage` into the `${cookiePrefix}-lng` cookie (Q2), guarded so Local-API calls (seed, tests) skip the cookie write.

**Consequence for T052:** the `twoFactor.*` fields do not exist yet — they arrive with T055 (batch B), so hiding them from API reads is deferred to that batch.

## Known issue: 404 status on the Worker (2026-12-10) — fix pending deploy verification

Unknown URLs are rewritten by `src/proxy.ts` to `[locale]/page-not-found` with `{ status: 404 }` (Cache Components can't set the status from a page `notFound()`). Under `next dev` this returns **HTTP 404** with the localized page. On the Worker, OpenNext 1.20.20 serves the prerendered page from the cache (`x-nextjs-cache: STALE`) with **HTTP 200**, although its code passes `rewriteStatusCode`. The page is correct (localized content and `<title>`, `lang`/`dir`) and carries `noindex, nofollow`, so search engines treat it as a soft 404 (Next docs, `loading.md` "Status codes").

**Fix (2026-12-10, implemented — pending deploy verification):** an OpenNext **custom worker**. `src/proxy.ts` now marks the not-found rewrite with `x-portfolio-not-found: 1` (keeping the 404 for `next dev`), `wrangler.jsonc` points `main` at the root `worker.ts`, and that worker wraps the generated `.open-next/worker.js` handler: a marked 200 is re-issued as a real 404 by `src/lib/not-found-status.ts` (pure, unit-tested in `tests/unit/not-found-status.test.ts`), and the marker is stripped from every response. The worker re-exports the adapter's Durable Object classes (`DOQueueHandler`, `DOShardedTagCache`, `BucketCachePurge`). After the next deploy, `/en/nope` on the preview must answer **HTTP 404** (T076, `tests/e2e/preview-noindex.spec.ts`, runs with `E2E_BASE_URL` set); once confirmed on the live Worker, mark this issue **fixed** here and drop the "known issue" comments in `tests/e2e/us1-language.spec.ts` and `src/app/(frontend)/[locale]/page-not-found/page.tsx`.

## T079 secrets check (2026-12-10)

- `git grep` over every commit for the value of each secret in the local `.env` and `.env.deploy` (API token, Payload secret, revalidate secret, owner password, TOTP key, auth-event salt): **no matches**.
- Worker secrets (`wrangler secret list --name adham-kishawi`): `PAYLOAD_SECRET`, `REVALIDATE_SECRET`. That is all the public Worker needs in local-admin mode: the dashboard, 2FA (`TOTP_ENCRYPTION_KEY`), the auth log (`AUTH_EVENT_SALT`) and email (`RESEND_API_KEY`, not set yet) run only on Adham's machine from the git-ignored `.env`.
- `.env.deploy` keeps a backup copy of `TOTP_ENCRYPTION_KEY`. Losing that key makes the stored 2FA secret unreadable, so sign-in would then need a backup code.
