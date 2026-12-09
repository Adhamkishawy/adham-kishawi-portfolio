# Research: 001 Site Foundation

**Date**: 2026-12-09 · **Feature**: [spec.md](spec.md) · **Plan**: [plan.md](plan.md)

Versions were taken from the npm registry on 2026-12-09, and docs were read live the same day. **[unverified]** marks anything not confirmed against a primary source. Each of those has a spike or a fallback in the plan.

## Version snapshot

| Package | Version to use | Why this version |
|---|---|---|
| `payload`, `@payloadcms/*` (next, ui, db-d1-sqlite, storage-r2, email-resend, translations, richtext-lexical) | **3.95.x** (`latest`) | `4.0.0-beta.13` is still beta. Node engine: `^22.23.5 \|\| ^24.22.3 \|\| >=26.13.1` |
| `next` | **16.5.1** | `@payloadcms/next` 3.95 peer is `>=16.4.5 <17` |
| `@opennextjs/cloudflare` | **1.20.20** | peer `wrangler ^4.148.0` |
| `wrangler` | **4.17x** (latest 4.172.1) | Do not copy the template's `~4.116` pin, because it conflicts with OpenNext's peer |
| `next-intl` | **4.17.1** | Supports Next 16 `proxy.ts` |
| `payload-totp` / `otpauth` | **3.0.7** / 9.6.0 | 2FA, see §3 |
| `vitest` / `@playwright/test` / `@axe-core/playwright` / `@lhci/cli` | 5.1.2 / 1.65.2 / 4.14.1 / 0.16.1 | Testing, see §7 |
| Node / pnpm | **24.24.0 LTS** / **11.29.0** | See §9 |

---

## 1. Hosting Payload on Cloudflare Workers Free

- **Decision**:
  - Run one app as one Worker on **Workers Free**: Payload 3.95 + Next 16.5.1 + OpenNext 1.20.20, with D1 (`sqliteD1Adapter`) and R2 (`r2Storage`), starting from Payload's `with-cloudflare-d1` template on its **3.x** branch.
  - Settings:
    - `auth.passwordHashIterations: 100000`
    - `graphQL.disable: true`
    - the template's console logger
  - Public pages are served from the OpenNext cache (§2).
  - The **first task is a time-boxed spike**. Deploy the template plus the SiteSettings global, then use `wrangler tail` to read `cpuTime` and D1 query counts on login, the dashboard and the settings edit view.
- **Rationale**:
  - Cloudflare has removed the old 3 MB size limit. Free and Paid now share a 64 MiB uncompressed limit with no compressed limit (Payload PR #19883, Cloudflare limits page).
  - The real constraints are **10 ms of CPU per request** and **50 D1 queries per invocation**.
  - PBKDF2 at 100k iterations takes about 21 ms of median CPU (devops-daily measurements, 2026-12-01). Single requests usually get through on a burst allowance, but sustained overruns fail with error 1102.
  - The CPU cost of Payload's admin pages on Workers has **not been measured anywhere** **[unverified]**, so the spike measures it.
- **Fallback, local-admin mode ($0, same codebase)**:
  - If admin requests hit 1102 or the 50-query cap, the deployed Worker serves only the public site. `proxy.ts` returns 404 for `/admin` and for the auth and write APIs.
  - Adham runs the dashboard on his own machine (`next dev`/`next start`) with `getPlatformProxy({ remoteBindings: true })`, which writes straight to the production D1 and R2.
  - Saving calls the deployed `/api/revalidate` with an HMAC-signed request.
  - 2FA, lockout and reset still apply.
  - Cost: editing is possible only from his machine, and the reset link points to localhost.
- **Alternatives rejected**:
  - Workers Paid ($5/mo) breaks FR-024 and Principle IV. It stays as an escalation that needs Adham's approval.
  - Split hosting (Render, Koyeb, Fly, Railway, Netlify): sleeping instances, databases deleted after 30 days, cards required, and a second runtime and database.
  - Oracle Always Free VM: too much ops and security work.
  - Payload 4.0 beta: not stable. Revisit at GA.
- **Free-tier limits this feature depends on (Principle IV)**:

  | Service | Limit | What happens when it's hit |
  |---|---|---|
  | Workers | 100k requests/day, 10 ms CPU/request, 50 subrequests, 128 MB | Hard fail, no bill. Fallback above |
  | D1 | 500 MB/DB, 5M rows read and 100k rows written per day, 50 queries/invocation | Hard fail, no bill. Public pages are served from cache |
  | R2 | 10 GB-month, 1M Class A, 10M Class B | **Bills beyond the free tier. A payment method must be on file to enable R2.** Our usage is far below the limit |
  | Durable Objects (SQLite) | 100k requests/day, 13,000 GB-s/day | Hard fail, no bill |
  | Resend | 3,000 emails/month, 100/day | Reset email delayed. Owner-only, so negligible |

## 2. Caching and the 1-minute update (FR-013, FR-022)

- **Decision**:
  - OpenNext with **KV incremental cache + D1 tag cache + Durable Object queue** (R2 was the first choice; replaced by KV on 2026-12-09 because R2 needs a payment method on file. KV free tier: 100k reads + 1k writes per day, 1 GB; eventually consistent, ≤ 60 s) (plus a `WORKER_SELF_REFERENCE` binding).
  - Settings are read through a cached function: `'use cache'` + `cacheTag('site-settings')` + `cacheLife` with revalidate ≤ 60 s as a safety net.
  - SiteSettings `afterChange` calls `revalidateTag('site-settings', { expire: 0 })`, so the next request gets fresh data. In local-admin mode the signed `/api/revalidate` does the same.
- **Rationale**:
  - This is OpenNext's recommended setup for small sites, and every part has a $0 tier.
  - Without an incremental cache, prerendered pages are re-rendered on every request, which hits 1102 on Free.
  - `revalidateTag(tag, 'max')` serves stale content once. `{ expire: 0 }` is the form that guarantees the next request is fresh.
  - If the data store is down, cached pages keep serving the last published settings (FR-022).
- **Alternatives rejected**: KV cache (eventually consistent, not recommended); no cache (1102 on Free).
- **Requires** `cacheComponents: true` in `next.config.ts` for `'use cache'`. Its compatibility with the Payload 3.95 admin is **[unverified]**, and the T012 spike checks it.
- **Fallback**: `unstable_cache(fn, keys, { tags: ['site-settings'], revalidate: 60 })` (still supported in Next 16), or time-based `revalidate: 60` only. Both still meet the 1-minute target.
- **Note**: the remote cache must be populated on every deploy (`opennextjs-cloudflare deploy` does this).

## 3. Authentication, lockout and 2FA (FR-016 to FR-019)

- **Decision**:
  - Users collection: `auth: { maxLoginAttempts: 5, lockTime: 900000 }` (15 min) and `access.create: () => false`. The single owner is created by a seed script, so `/admin/create-first-user` never shows in production.
  - Reset uses Payload's built-in forgot/reset flow: single-use token, about 1 hour **[default not re-checked]**, sent through `@payloadcms/email-resend`, which is fetch-based and works on Workers.
  - 2FA uses **`payload-totp` 3.0.7** (MIT, about 114k downloads/month, 0 open issues). Its lockout **shares** the collection's `loginAttempts`/`lockUntil`, which matches FR-017 ("wrong password or wrong code").
  - **Custom backup codes**: 10 random 10-character codes (≥ 50 bits each), stored as **SHA-256 hashes**, shown once, redeemed through a custom endpoint that sets the plugin's verified state.
  - An `auth-events` collection logs failures and locks with a salted IP hash (data-model §2a).
- **Rationale**:
  - No plugin covers TOTP, backup codes and a shared lockout together.
  - High-entropy codes make a fast hash safe. bcrypt would use up the 10 ms CPU budget.
- **Fallback**:
  - Fully custom 2FA with `otpauth`: secret encrypted with WebCrypto AES-GCM, a `lastTotpStep` anti-replay check, and a `beforeLogin` hook that checks the code and increments the same lock fields.
  - Whether Payload 3.95 allows replacing the login view is **[unverified]**, and the auth spike checks it.
  - Second-choice drop-in: `@purposeinplay/payload-totp`. It has a separate lockout counter and bcrypt CPU cost.
- **Alternatives rejected**: `@assamlabs/payload-2fa` (GPL-3.0, uses unmaintained speakeasy); `@plutotcool/payload-plugin-two-factor` (no Arabic, backup codes unclear).
- **Requirement**: `payload-totp` needs an `x-pathname` request header on `/admin`, which `proxy.ts` sets (§5). It must be the **last** plugin in the config.

## 4. Dashboard language and bilingual fields (FR-010a, FR-011)

- **Decision**:
  - Admin languages: `i18n.supportedLanguages: { en, ar }` from `@payloadcms/translations`. Arabic switches the admin to RTL automatically.
  - Payload stores the chosen language **in a cookie (`payload-lng`), per browser**. To meet "saved on his account", add a `preferredAdminLanguage` field on the user, plus `afterLogin`/`afterChange` hooks that set the cookie from it.
  - SiteSettings uses **explicit `{ en, ar }` pairs** of required sub-fields instead of `localized: true` + `required`. This guarantees that saving is blocked and the missing language is named.
  - The `localization` config (en, ar with `rtl: true`) stays available for later features, with `fallback: false` on the public site.
- **Rationale**: whether a localized `required` field is enforced in every locale is **[unverified]**. Explicit pairs make FR-011 testable and keep D1 queries simple.
- **Fallback**: if auth hooks can't set response cookies **[unverified]**, add a small client component on the account page that calls `switchLanguage` and saves the field.

## 5. Public routing and locale detection (FR-001 to FR-005)

- **Decision**:
  - next-intl 4.17.1 with Next 16's **`proxy.ts`** (formerly middleware) and `localePrefix: 'always'`.
  - Detection order: URL prefix → `NEXT_LOCALE` cookie (set to 1 year with `localeCookie.maxAge`) → `Accept-Language` → `en`.
  - Two root layouts:
    - `app/(frontend)/[locale]/layout.tsx` owns `<html lang dir>`.
    - `app/(payload)/layout.tsx` is Payload's own.
  - A single `proxy.ts` with a broad matcher branches inside on path. It runs next-intl for public paths, sets `x-pathname` on `/admin`, and adds the preview noindex header everywhere (§8).
- **Rationale**:
  - next-intl's cookie is a session cookie by default, but the spec needs the choice remembered.
  - Excluding `/admin` from the matcher would drop the header that `payload-totp` needs.
  - Hreflang `Link` headers come built in.
- **Alternatives rejected**: `localePrefix: 'as-needed'` (the root URL would hide the locale and make sharing ambiguous); one shared root layout (conflicts with Payload's own `<html>`).

## 6. Appearance without a flash (FR-023 to FR-023c)

- **Decision**:
  - **No next-themes.** A server-rendered inline script of about 15 lines in `<head>` reads `localStorage.appearance`, falling back to `prefers-color-scheme`.
  - It sets `data-appearance` and `color-scheme` on `<html>` before paint. `<html>` gets `suppressHydrationWarning`.
  - A small client module (`appearance`) owns `getAppearance` / `setAppearance` and the `appearancechange` event ([contracts/appearance-events.md](contracts/appearance-events.md)).
- **Rationale**:
  - next-themes 0.4.6 hasn't had a release since 2025-03 and has open React 19.2 issues. One of them (#397) is triggered by a changing root `[locale]` segment, which is exactly our layout.
  - A cookie can't be used because cached pages are shared by all visitors, so the choice lives only in localStorage.
- **Security headers**: a strict nonce-based `script-src` would force dynamic rendering and defeat the cache (general Next CSP guidance **[not re-fetched]**). 001 ships HSTS, `nosniff`, `Referrer-Policy` and `X-Frame-Options` (admin) without a strict CSP. Revisit in 009.
- **Naming**: the contract uses `data-appearance` / `localStorage.appearance`. The design prototype `docs/design/theme-preview.html` uses `data-theme` / `localStorage.theme`. The contract wins; don't copy the prototype's names.
- **Risk**: Cloudflare Rocket Loader would defer the inline script. Keep it off, or add `data-cfasync="false"`.

## 7. Testing

- **Decision**:
  - Vitest: unit tests, plus integration tests that call `getPayload({ config })` against a **local Miniflare D1** through `getPlatformProxy({ persist: { path: <tmp> } })`, with a fresh directory per run.
  - Playwright + axe: e2e in EN/AR, mobile, and reduced motion, against `next dev` on Windows and against `opennextjs-cloudflare preview` in WSL or CI.
  - Lighthouse CI against the preview build, with `CHROME_PATH` pointing at Playwright's Chromium.
- **Rationale**: uses the same SQLite dialect as production, and every tool runs on Windows.
- **Fallback**: `@payloadcms/db-sqlite` in memory for faster unit-level tests (same Drizzle SQLite dialect).

## 8. Keeping the preview out of search (FR-025, SC-007a)

- **Decision**:
  - The **header** is decided **by host**: every response whose `Host` is not `CANONICAL_HOST` gets `X-Robots-Tag: noindex, nofollow`, added in `proxy.ts` per response, so caching can't mix it up.
  - The `<meta name="robots" content="noindex">` tag is part of cached HTML, which every host shares, so it is controlled by the env var `SITE_INDEXABLE` (set to `true` only at launch), never by the host.
  - On those hosts, `robots.txt` returns **`Allow: /`**.
  - `CANONICAL_HOST` stays unset until launch. At launch, set `preview_urls: false` (and consider `workers_dev: false`) in wrangler.
- **Rationale**:
  - Unlike Pages, Workers preview and workers.dev URLs get **no automatic noindex**.
  - Google can only honour noindex if robots.txt doesn't block the crawl. A `Disallow` would let the URL be indexed without content.
- **Alternatives considered**: Cloudflare Access to gate the preview (free for small teams **[limit not re-checked]**). It is stronger, but it breaks "anyone with the link can open it". Keep it as an option.

## 9. Local toolchain on Windows

- **Decision**:
  - Pin **Node 24.24.0** with `.nvmrc` and `engines`. This machine has 24.20.0, which is below Payload's `^24.22.3`.
  - Pin **`packageManager: pnpm@11.29.0`** with corepack. This machine has pnpm 12.14, which is outside the template's `^9 || ^10 || ^11` range. Whether pnpm 12 actually breaks the install is **[unverified]**.
  - Day to day, run `next dev`, Vitest and Playwright on Windows.
  - Run `opennextjs-cloudflare build/preview/deploy` and remote `payload migrate` in **WSL Ubuntu** (`wsl --install -d Ubuntu`), or later in GitHub Actions. That needs a git remote, which the repo doesn't have yet.
- **Rationale**:
  - OpenNext states that Windows support is "not guaranteed" and recommends WSL, a Linux VM or Linux CI.
  - The template's deploy scripts use POSIX `rm -rf` and `$VAR`.
- **Risk**: a native Windows OpenNext build can break without warning. Never treat a Windows build as the release artifact.
- **Update 2026-12-09**: WSL Ubuntu wasn't installed yet, and Docker Desktop (Linux containers) crashed repeatedly during `pnpm install` on this machine (8 GB VM, ~1 GB host RAM free, 10 GB free on C:). Builds and deploys therefore run in **GitHub Actions** (`.github/workflows/cloudflare.yml`, manual trigger, free hosted runners). Plain wrangler commands still run on Windows with an API token.
