---

description: "Task list for 001 Site Foundation"
---

# Tasks: Site Foundation

**Input**: Design documents from `specs/001-site-foundation/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Required. The constitution's quality gates require unit tests for pure logic, Playwright in EN/AR, mobile and reduced motion, an axe scan, Lighthouse and a locale-parity check. In each story, write the tests first and confirm they fail before implementing.

**Organization**: Tasks are grouped by user story so each story can be built and checked on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to (US1–US5)
- Paths follow the single-app layout in [plan.md](plan.md#project-structure): `src/`, `tests/`, `messages/` and `scripts/` at the repo root
- `data-model.md Entity.field` cites the canonical field definition. Constraints are not repeated here

**Rules for every task**: no user-facing string in only one locale (Principle II); use CSS logical properties only; never commit secrets (FR-020); never deploy or push without Adham's approval. For UI tasks use the `ui-ux-pro-max`, `frontend-design`, `no-ai-design-slop` and `accessibility` skills; for motion use `animate` and `gsap-performance` (see `docs/rnd/04-skills-map.md`).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the app inside the existing repo with pinned versions and the tooling.

- [X] T001 Confirm the prerequisites in [quickstart.md §1](quickstart.md) with Adham: Node 24.24.0, corepack/pnpm 11.29.0, WSL Ubuntu, a free Cloudflare account logged in through wrangler, R2 enabled with a payment method on file, and a Resend API key. Record the result in `specs/001-site-foundation/spike-results.md`
- [X] T002 Scaffold Payload's `with-cloudflare-d1` template from the **3.x** branch into the repo root. **Merge**, don't overwrite: keep `AGENTS.md`, `CLAUDE.md`, `.gitignore` entries, `.specify/`, `.claude/`, `docs/`, `concepts/`, `references/`, `content/`, `playground/`, `sprites/` and `scripts/process_sprites.py`. Pin the versions from the [research.md version snapshot](research.md#version-snapshot) in `package.json`, and use wrangler `^4.17x`, not the template's `~4.116`. Enable `cacheComponents: true` in `next.config.ts` (needed for `'use cache'`; [research.md §2](research.md))
- [X] T003 Pin the toolchain: create `.nvmrc` (`24.24.0`), and set `engines.node` and `"packageManager": "pnpm@11.29.0"` in `package.json`
- [X] T004 [P] Configure TypeScript strict mode, ESLint and Prettier in `tsconfig.json`, `eslint.config.mjs` and `.prettierrc`. Add a lint rule or stylelint check that rejects physical direction properties (`margin-left`, `padding-right`, `left:`, `text-align: left`, …) in `src/**/*.css`
- [X] T005 [P] Configure `wrangler.jsonc` with the D1 (`D1`), R2 (`R2`), OpenNext cache bindings (`NEXT_INC_CACHE_R2_BUCKET`, `NEXT_TAG_CACHE_D1`, `NEXT_CACHE_DO_QUEUE` with `DOQueueHandler` under `new_sqlite_classes`) and `WORKER_SELF_REFERENCE` bindings, plus the vars `CANONICAL_HOST` (empty until launch) and `SITE_INDEXABLE` (`false` until launch). Create `.dev.vars.example` with secret **names only**: `PAYLOAD_SECRET`, `RESEND_API_KEY`, `REVALIDATE_SECRET`, `AUTH_EVENT_SALT`, `TOTP_ENCRYPTION_KEY`, `OWNER_EMAIL`, `OWNER_PASSWORD`. Make sure `.gitignore` covers `.dev.vars`, `.env*` and `.wrangler/`
- [X] T006 [P] Configure `open-next.config.ts` with the KV incremental cache (was R2; switched 2026-12-09, no card for R2), D1 tag cache and DO queue overrides ([research.md §2](research.md))
- [X] T007 [P] Configure Tailwind CSS v4 in `postcss.config.mjs` and `src/styles/globals.css`, importing `src/styles/tokens.css`
- [X] T008 [P] Configure Vitest with `unit` and `int` projects in `vitest.config.mts`. The `int` project gets a Miniflare D1 per run through `getPlatformProxy({ persist: { path: <tmp dir> } })` in `tests/int/setup.ts` ([research.md §7](research.md))
- [X] T009 [P] Configure Playwright in `playwright.config.ts` with these projects: `en-desktop`, `ar-desktop` (`locale: 'ar-EG'`), `mobile-360` (360×740), `reduced-motion` (`reducedMotion: 'reduce'`). Add `@axe-core/playwright`, plus a shared fixture in `tests/e2e/fixtures.ts` that seeds SiteSettings through the Payload local API
- [X] T010 Add `package.json` scripts: `dev`, `typecheck`, `lint`, `test:unit`, `test:int`, `test:e2e`, `check:parity`, `seed`, `preview`, `deploy`, `lhci`. Mark `preview`/`deploy` as WSL/CI only in a comment in `AGENTS.md`
- [X] T011 Update the **Commands** section of `AGENTS.md` (merge, keep the file under about 150 lines) with the app commands from [quickstart.md](quickstart.md)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Prove the risky hosting choice, then build the shared core every story uses.

**⚠️ CRITICAL**: No user-story work starts until T012–T013 (the spike gate) are done and Phase 2 is complete.

### Spike gate (Constitution VIII, decisions §6 item 1)

- [X] T012 **Spike: Payload on Workers Free.** From WSL, build and deploy the template with a minimal `src/payload.config.ts`: `sqliteD1Adapter`, `r2Storage`, `auth.passwordHashIterations: 100000` on Users, `graphQL.disable: true`, console logger, and a stub SiteSettings global. Deploy to the workers.dev preview **only after Adham approves**. Run `wrangler tail --format pretty` while doing **20 logins and 20 settings-edit-view loads within 10 minutes**, plus 10 dashboard loads. Record per request the `cpuTime`, D1 query count and any 1102 error, and the p50/p95 `cpuTime`, in `specs/001-site-foundation/spike-results.md`. Also confirm the admin works with `cacheComponents: true`; if it doesn't, record it and use the fallback `unstable_cache(fn, keys, { tags: ['site-settings'], revalidate: 60 })` in T024
- [X] T013 **Decide the admin mode** from T012. Use **Workers mode** only if all three hold: zero 1102 errors, every request under 50 D1 queries, and p95 `cpuTime` ≤ 10 ms. Otherwise use **local-admin mode** (a burst allowance can hide overruns in a short test) ([research.md §1](research.md)). Record the choice and the numbers in `docs/rnd/00-decisions.md` §4 (Hosting row) and in `specs/001-site-foundation/spike-results.md`. If neither mode works, stop and ask Adham about Workers Paid ($5/mo); never adopt it silently

### Shared core

- [X] T014 Complete `src/payload.config.ts`:
  - `i18n.supportedLanguages: { en, ar }` and `fallbackLanguage: 'en'`
  - `localization` with locales `en`, `ar` (`rtl: true`), `defaultLocale: 'en'`, `fallback: false`
  - `@payloadcms/email-resend` adapter (from address in env)
  - register `Users`, `AuthEvents` and `SiteSettings`
  - leave a commented slot for plugins, with `payload-totp` documented as last
- [X] T015 [P] Create the minimal auth-enabled `src/collections/Users.ts` with `auth.passwordHashIterations: 100000` (hardened in US3)
- [X] T016 Create `src/globals/SiteSettings.ts` with every field in data-model.md: `SiteSettings.ownerName`, `SiteSettings.ownerRole`, `SiteSettings.ownerIntro`, `SiteSettings.contact.email`, `SiteSettings.contact.phone`, `SiteSettings.contact.whatsappPrefill`, `SiteSettings.social.linkedin`, `SiteSettings.social.github`, `SiteSettings.social.facebook`, `SiteSettings.social.instagram`, `SiteSettings.availability.status`, `SiteSettings.availability.note`, `SiteSettings.activeSeason`. Each localized field is built with the pair factory from T017. Read and write access are both owner-only, so the REST endpoint rejects unauthenticated reads (FR-019). Public pages read through the server-side local API in T024
- [X] T017 [P] Create the bilingual pair field factory in `src/fields/bilingualText.ts`. It renders a row of `{ en, ar }` sub-fields (Arabic with `admin.rtl`), applies the `required` and `maxLength` from the calling field's data-model.md definition, and supports "optional, but both locales if either is set" for `SiteSettings.availability.note`
- [X] T018 Generate the initial D1 migration with `pnpm payload migrate:create` into `src/migrations/`, and check that `pnpm payload migrate` applies cleanly on local Miniflare D1
- [X] T019 [P] Create `src/i18n/routing.ts` (locales `en`/`ar`, `defaultLocale: 'en'`, `localePrefix: 'always'`, `localeCookie` per data-model.md `VisitorPreferences.NEXT_LOCALE`) and `src/i18n/request.ts` (loads `messages/<locale>.json`)
- [X] T020 [P] Create `messages/en.json` and `messages/ar.json` with the namespaces `common`, `home`, `notFound`, `appearance`, `meta`. Arabic uses plain, clear wording for labels (spec Assumptions)
- [X] T021 Create `src/proxy.ts` with one broad matcher that branches by path:
  - public paths → next-intl `createMiddleware(routing)`
  - `/admin/*` → set the `x-pathname` request header
  - **every** response → add `X-Robots-Tag: noindex, nofollow` when `Host !== CANONICAL_HOST`
  - add `Content-Language`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin`

  Per [contracts/routes.md](contracts/routes.md). If T013 chose local-admin mode, also return 404 in production for `/admin/*` and for the `/api/*` auth and write routes, except `/api/revalidate`
- [X] T022 [P] Create the Daylight / Lamp-on CSS variables in `src/styles/tokens.css` using the exact hex values from `docs/rnd/00-decisions.md` (Palette row). Selectors are `[data-appearance="day"]` and `[data-appearance="night"]`, plus `@media (prefers-color-scheme: dark)` on `:root:not([data-appearance])` so it still works without JS
- [X] T023 [P] Self-host and subset the fonts in `src/app/(frontend)/fonts.ts` with `next/font/google`: Baloo Bhaijaan 2 (display), IBM Plex Sans + IBM Plex Sans Arabic (body), IBM Plex Mono. Use `display: 'swap'`, with Latin and Arabic subsets only
- [X] T024 Create the cached public settings reader in `src/lib/settings.ts`: `getPublicSettings(locale)` that reads through the Payload **local API** (server-only, `overrideAccess: true`) using `'use cache'` + `cacheTag('site-settings')` + `cacheLife` (revalidate ≤ 60 s). It maps SiteSettings to the [PublicSiteSettings contract](contracts/public-settings.schema.json): only the requested locale's values, social links that are empty left out (data-model.md `SiteSettings.social.*`)
- [X] T025 Create the frontend root layout `src/app/(frontend)/[locale]/layout.tsx`:
  - `<html lang dir suppressHydrationWarning>` with `dir` from the locale
  - `data-season` from `getPublicSettings` (data-model.md `SiteSettings.activeSeason`)
  - `NextIntlClientProvider`, fonts, `globals.css`
  - `generateStaticParams` for `en`/`ar`
  - an empty `<head>` slot for the US5 appearance script

**Checkpoint**: The spike is decided, the app boots locally on `/en` and `/ar` with an empty shell, and `/admin` loads. User stories can start.

---

## Phase 3: User Story 1 - Visitor reads the site in their language (Priority: P1) 🎯 MVP

**Goal**: A bilingual home page (name, role, intro, contact and social links) at `/en` and `/ar`. `/` resolves the language, a language switch keeps the visitor on the same page, and a localized 404 exists.

**Independent Test**: Open `/` with an Arabic browser and with an English browser, switch language, reload, open `/en` and `/ar` directly, open a missing URL. Every step works in both languages with no missing text ([quickstart.md §5](quickstart.md), US1 rows).

### Tests for User Story 1 ⚠️ write first, confirm they fail

- [X] T026 [P] [US1] Unit tests for the WhatsApp URL builder in `tests/unit/whatsapp.test.ts`: E.164 input (data-model.md `SiteSettings.contact.phone`) becomes `https://wa.me/<digits>?text=<encoded>` (data-model.md `SiteSettings.contact.whatsappPrefill`), Arabic text is encoded correctly, and the output matches the `whatsappUrl` pattern in [contracts/public-settings.schema.json](contracts/public-settings.schema.json)
- [X] T027 [P] [US1] Contract test in `tests/unit/public-settings.test.ts`: the `getPublicSettings` mapper output validates against [contracts/public-settings.schema.json](contracts/public-settings.schema.json) for both locales (`ajv` as a dev dependency), and empty social links are left out
- [X] T028 [P] [US1] E2E tests in `tests/e2e/us1-language.spec.ts` for acceptance scenarios 1–6:
  - `/` + `Accept-Language: ar` → `/ar` with `dir="rtl"`
  - `Accept-Language: fr` → `/en`; `fr, ar;q=0.9, en;q=0.8` → `/ar` (edge case)
  - the switch keeps the path; the `NEXT_LOCALE` cookie makes a return visit land on the chosen language
  - a direct `/ar` link wins over an `en` cookie
  - footer links are correct, and the WhatsApp prefill is in the page's language
  - `/en/missing` and `/ar/missing` return a localized 404 with HTTP 404
  - with JavaScript disabled, content and links still work (FR-009)

### Implementation for User Story 1

- [X] T029 [P] [US1] Implement `buildWhatsAppUrl(phone, prefill)` in `src/lib/whatsapp.ts` (derived value in data-model.md §1)
- [X] T030 [P] [US1] Create `src/components/LanguageSwitch.tsx`. It renders a real `<a>` to the equivalent path in the other locale using next-intl `Link`/`usePathname` with `hrefLang` and `lang` set; the label is the other language's name from `messages/*.json`. It works without JS (FR-003)
- [X] T031 [P] [US1] Create `src/components/ContactLinks.tsx`:
  - email (`mailto:`), phone (`tel:`), WhatsApp (`buildWhatsAppUrl`), and each non-empty social link
  - accessible names from messages; inline SVG icons with `aria-hidden`
  - phone number wrapped in `<bdi dir="ltr">` so it reads correctly inside Arabic text (edge case)
  - 44 px minimum targets
- [X] T032 [US1] Create `src/components/SiteHeader.tsx` (skip link, site name, `LanguageSwitch`, slot for `LampSwitch`) and `src/components/SiteFooter.tsx` (`ContactLinks`), using logical properties only
- [X] T033 [US1] Build the home page in `src/app/(frontend)/[locale]/page.tsx`. It reads `getPublicSettings(locale)` and renders name (H1, text LCP), role, intro, header and footer. Long text wraps with no clipping at 320 px (edge case). Follow `frontend-design` + `no-ai-design-slop`: quiet layout, no fake metrics
- [X] T034 [US1] Add `generateMetadata` in `src/app/(frontend)/[locale]/layout.tsx`: localized title and description from settings and messages, `alternates.languages` for `en`, `ar` and `x-default` (FR-005), and `<meta name="robots" content="noindex">` unless the env var `SITE_INDEXABLE` is `true` (set only at launch). Never read the request host here: cached HTML is shared by every host on the Worker, so a host check would cache the wrong tag (FR-025). The host-based protection stays in the `X-Robots-Tag` header from `src/proxy.ts`
- [X] T035 [US1] Create the localized 404: `src/app/(frontend)/[locale]/not-found.tsx` (message + link home) and `src/app/(frontend)/[locale]/[...rest]/page.tsx`, which calls `notFound()` (FR-008)
- [X] T036 [P] [US1] Create `src/app/robots.ts` and `src/app/sitemap.ts` at the **root of `app/`** (Next's metadata-route convention; outside the next-intl matcher because of the file extension). `robots.ts`: when `SITE_INDEXABLE=true` and the host is `CANONICAL_HOST`, allow all and list the sitemap; otherwise `Allow: /` with no sitemap. `sitemap.ts`: only when `SITE_INDEXABLE=true`, both locales with hreflang alternates. Per [contracts/routes.md](contracts/routes.md)
- [X] T037 [US1] Fill every US1 key in `messages/en.json` and `messages/ar.json`, then run T028 until it passes in all four Playwright projects

**Checkpoint**: US1 works on its own with fixture settings. MVP demo ready.

---

## Phase 4: User Story 2 - Adham edits site settings from the dashboard (Priority: P1)

**Goal**: Every SiteSettings field can be edited in the dashboard with bilingual and format validation, and saved changes show on the public site within 1 minute.

**Independent Test**: Log in, change the role (both languages) and the GitHub link, then reload `/en` and `/ar` within 60 s. Try saving with Arabic empty and with a bad URL: both are blocked with clear messages ([quickstart.md §5](quickstart.md), US2 rows).

### Tests for User Story 2 ⚠️

- [X] T038 [P] [US2] Unit tests for the validators in `tests/unit/validators.test.ts`: data-model.md `SiteSettings.contact.email`, `SiteSettings.contact.phone`, `SiteSettings.social.linkedin`, `SiteSettings.social.github`, `SiteSettings.social.facebook`, `SiteSettings.social.instagram` (valid, invalid and empty-optional cases; messages in EN and AR)
- [X] T039 [P] [US2] Integration tests in `tests/int/site-settings.int.spec.ts` (Payload local API on Miniflare D1):
  - saving with `ownerRole.ar` empty is rejected and the error names the Arabic field (FR-011)
  - invalid URL, email and phone are rejected (FR-012)
  - an empty optional social link is accepted
  - `SiteSettings.availability.note` with only one locale set is rejected
  - out-of-range `SiteSettings.activeSeason` and `SiteSettings.availability.status` values are rejected
  - `afterChange` calls `revalidateTag('site-settings', { expire: 0 })`
- [X] T040 [P] [US2] E2E tests in `tests/e2e/us2-settings.spec.ts` for acceptance scenarios 1–5 through the admin UI, using the login helper `tests/e2e/helpers/login.ts`: the role change is visible on `/en` and `/ar` within 60 s, the missing-translation save is blocked, a cleared Facebook link disappears, availability is stored, and `data-season` on `<html>` changes

### Implementation for User Story 2

- [X] T041 [P] [US2] Implement the format validators in `src/fields/validators.ts` for data-model.md `SiteSettings.contact.email` (lowercased on save), `SiteSettings.contact.phone`, `SiteSettings.social.linkedin`, `SiteSettings.social.github`, `SiteSettings.social.facebook` and `SiteSettings.social.instagram`. Error messages come from `i18n.translations` in both languages
- [X] T042 [US2] Wire the validators, EN/AR admin labels and descriptions, field grouping (Owner / Contact / Social / Availability / Season) and the enum option labels from data-model.md §4 into `src/globals/SiteSettings.ts`. Make the pair factory's missing-locale error say which language is missing (FR-010a custom labels in both languages)
- [X] T043 [US2] Add the SiteSettings `afterChange` hook in `src/globals/SiteSettings.ts` that calls `revalidateTag('site-settings', { expire: 0 })` (FR-013). **If T013 chose local-admin mode**, the hook instead POSTs an HMAC-SHA256-signed `{ tag }` to `${PUBLIC_SITE_URL}/api/revalidate`
- [X] T044 [US2] **Only if T013 chose local-admin mode**: create `src/app/api/revalidate/route.ts`. It is POST-only, checks the HMAC against `REVALIDATE_SECRET` in constant time, rejects requests older than 5 minutes, calls `revalidateTag(tag, { expire: 0 })` for the allowed tag `site-settings` only, and returns 401 otherwise ([contracts/routes.md](contracts/routes.md)). Add `tests/int/revalidate.int.spec.ts`
- [X] T045 [US2] Make public pages tolerate an unavailable data store (FR-022). `getPublicSettings` keeps the last cached value; on a cold miss with D1 down, `src/app/(frontend)/[locale]/error.tsx` shows a localized, friendly message, never a raw error or empty placeholders
- [X] T046 [US2] Create the e2e login helper `tests/e2e/helpers/login.ts` (password-only for now; it gets TOTP in T059), then run T038–T040 until they pass

**Checkpoint**: US1 + US2 together prove the content pipeline: edit in the dashboard, see it live.

---

## Phase 5: User Story 3 - Only Adham can reach the dashboard (Priority: P1)

**Goal**: One owner account, no registration, TOTP 2FA with 10 single-use backup codes, a 5-attempt / 15-minute lock shared by password and code failures, email reset, an auth event log, and the admin UI in EN/AR with the language saved on the account.

**Independent Test**: Try to register, enter 5 wrong passwords, then 5 wrong codes, use a backup code twice, request a reset, and switch the admin to Arabic and log in again from a fresh browser ([quickstart.md §5](quickstart.md), US3 rows).

### Spike (research §3, §4)

- [X] T047 [US3] **Auth spike** (time-boxed, about half a day), run locally:
  1. Install `payload-totp` 3.0.7 as the last plugin and confirm that a custom endpoint can set the plugin's verified state after a backup code is accepted.
  2. Confirm that a Users `afterLogin`/`afterChange` hook can set the `payload-lng` cookie.
  3. Confirm that `payload-totp` failures increment the shared `loginAttempts`.
  4. Check whether `payload-totp` ships **Arabic** strings for its setup and verify screens (FR-010a).

  Record the results in `specs/001-site-foundation/spike-results.md`, and choose **plugin** or **custom** 2FA (fallback in [research.md §3](research.md)) and **hook** or **client component** for the language

### Tests for User Story 3 ⚠️

- [X] T048 [P] [US3] Unit tests for backup codes in `tests/unit/backup-codes.test.ts`: 10 codes of 10 characters from the unambiguous alphabet (≥ 50 bits each), a SHA-256 hash is stored and never the plain code, verify-and-consume accepts a code once then rejects it, and comparison runs in constant time (data-model.md `OwnerAccount.twoFactor.backupCodes`)
- [X] T049 [P] [US3] Unit tests for the auth-event helper in `tests/unit/auth-events.test.ts`: the IP hash is salted SHA-256 and the raw IP never appears in the output (data-model.md `AuthEvent.ipHash`)
- [X] T050 [P] [US3] Integration tests in `tests/int/auth.int.spec.ts`:
  - creating a second user is rejected (data-model.md `OwnerAccount` invariants)
  - 5 wrong passwords lock the account for 15 minutes (data-model.md `OwnerAccount.loginAttempts`, `OwnerAccount.lockUntil`)
  - wrong TOTP codes count toward the same lock
  - a reused TOTP code in the same step is rejected (data-model.md `OwnerAccount.twoFactor.lastUsedStep`)
  - a backup code works once
  - a password reset doesn't disable 2FA, and its token works once and expires (data-model.md `OwnerAccount.resetPasswordToken`, `OwnerAccount.resetPasswordExpiration`)
  - each failure, lock and backup-code use writes an `AuthEvent` (data-model.md `AuthEvent.type`, `AuthEvent.at`)
  - `AuthEvent` can't be updated or deleted through the API
- [X] T051 [P] [US3] E2E tests in `tests/e2e/us3-auth.spec.ts` for acceptance scenarios 1–6:
  - unauthenticated `/admin/*` shows the login screen and no data
  - `/admin/create-first-user` is unreachable and no sign-up link exists
  - `GET /api/users`, `GET /api/auth-events` and `GET /api/globals/site-settings` without a session return 401/403
  - full login with a TOTP code generated by `otpauth` in the test
  - lockout message after 5 failures
  - backup-code login prompts re-enrolment
  - forgot-password flow with the Resend email captured through a test adapter
  - switching the admin to Arabic gives `dir="rtl"` and the language survives a fresh browser context

### Implementation for User Story 3

- [X] T052 [US3] Harden `src/collections/Users.ts`:
  - `auth: { maxLoginAttempts: 5, lockTime: 900000, passwordHashIterations: 100000 }` (data-model.md `OwnerAccount.loginAttempts`, `OwnerAccount.lockUntil`)
  - `access.create: () => false`; read and update limited to self; reset links go only to data-model.md `OwnerAccount.email`
  - add `preferredAdminLanguage` (data-model.md `OwnerAccount.preferredAdminLanguage`)
  - hide `twoFactor.*` from API reads (data-model.md `OwnerAccount.twoFactor.secret`)
- [X] T053 [P] [US3] Implement `src/auth/backup-codes.ts`: generate 10 codes, hash them with WebCrypto SHA-256, verify and consume in constant time, and mark `usedAt` (data-model.md `OwnerAccount.twoFactor.backupCodes`)
- [X] T054 [P] [US3] Create the `src/collections/AuthEvents.ts` collection (data-model.md `AuthEvent.type`, `AuthEvent.at`, `AuthEvent.ipHash`): owner-only read, create only from server code, no update or delete. An `afterChange` hook removes entries older than 90 days, so no cron is needed. Create the `src/auth/events.ts` helper `logAuthEvent(req, type)` with a salted IP hash (`AUTH_EVENT_SALT`)
- [X] T055 [US3] Register 2FA in `src/payload.config.ts` per the T047 choice. **Plugin path**: `payload-totp` as the **last** plugin, `TOTP_ENCRYPTION_KEY` secret, enrolment required before any dashboard data (data-model.md `OwnerAccount.twoFactor.enabled`). **Custom path**: TOTP with `otpauth`, AES-GCM-encrypted secret, and a `beforeLogin` check that increments the shared lock fields. **Both paths** reject a code from an already-used time step (data-model.md `OwnerAccount.twoFactor.lastUsedStep`)
- [X] T056 [US3] Implement backup-code login as a custom Payload endpoint in `src/endpoints/backup-code-login.ts`. After the password is verified, it accepts one unused code, sets the verified state, logs `backup-code-used`, and flags the session to prompt re-enrolment. Disabling or re-enrolling 2FA requires a fully authenticated session (data-model.md `OwnerAccount` invariants)
- [X] T057 [US3] Hook the auth events into `src/collections/Users.ts`: `afterError` on login logs `login-failed-password`, the 2FA failure path logs `login-failed-code`, reaching the lock logs `locked`, `afterLogin` logs `login-ok`, and forgot-password logs `password-reset-requested`
- [X] T058 [US3] Configure password reset in `src/collections/Users.ts` and `src/email/reset-password.ts`: Resend sender from env, a bilingual EN/AR email template that follows the owner's `preferredAdminLanguage`, and a single-use token per data-model.md `OwnerAccount.resetPasswordToken` and `OwnerAccount.resetPasswordExpiration`. If the email provider fails (for example its free limit is reached), the dashboard shows a clear on-screen error (edge case)
- [X] T059 [US3] Sync the admin language per the T047 choice. Either Users `afterLogin`/`afterChange` hooks set the `payload-lng` cookie from `preferredAdminLanguage`, or `src/components/admin/AdminLanguageSync.tsx` on the account view calls `switchLanguage` and saves the field. Add custom EN/AR labels for every field added in this feature (FR-010a). If T047 found no Arabic strings in `payload-totp`, supply them through `i18n.translations` in `src/payload.config.ts`. Add TOTP generation to `tests/e2e/helpers/login.ts`
- [X] T060 [US3] Add `X-Frame-Options: DENY` to `/admin/*` responses in `src/proxy.ts`, then run T048–T051 until they pass

**Checkpoint**: The dashboard is safe to deploy. US1–US3 (all P1) are complete.

---

## Phase 6: User Story 4 - The site starts already filled in (Priority: P2)

**Goal**: A fresh environment gets the owner account and Adham's real settings with no typing, and re-running the seed never overwrites his edits.

**Independent Test**: Run `pnpm seed` on a fresh database, open the site and dashboard, edit a field, run `pnpm seed` again, and confirm the edit is kept ([quickstart.md §5](quickstart.md), US4 row).

### Tests for User Story 4 ⚠️

- [X] T061 [P] [US4] Integration tests in `tests/int/seed.int.spec.ts`:
  - on a fresh database, SiteSettings equals `content/seed/site-settings.json` mapped to data-model.md §1, with `SiteSettings.activeSeason` set to `winter`
  - exactly one owner exists
  - a second run after an edit changes nothing
  - a missing `OWNER_EMAIL`/`OWNER_PASSWORD` fails with a clear message

### Implementation for User Story 4

- [X] T062 [US4] Ask Adham to approve the bilingual intro text (data-model.md `SiteSettings.ownerIntro`) and the availability defaults (data-model.md `SiteSettings.availability.status`, `SiteSettings.availability.note`), then add them to `content/seed/site-settings.json`. Do not invent claims (Principle VII)
- [X] T063 [US4] Implement `src/seed/seed.ts`:
  - read `content/seed/site-settings.json` and map its keys onto SiteSettings
  - create the global only if it doesn't exist (FR-021)
  - create the owner from the `OWNER_EMAIL`/`OWNER_PASSWORD` env vars only if no user exists, bypassing `access.create` through the local API with `overrideAccess`
  - never print secrets
  - support local and `--remote` (production D1 through `getPlatformProxy({ remoteBindings: true })`)
- [X] T064 [US4] Wire the `seed` script in `package.json`, document it in [quickstart.md §2](quickstart.md) if the flags changed, and run T061 until it passes

**Checkpoint**: A fresh environment is ready to use after migrate + seed.

---

## Phase 7: User Story 5 - Daylight and lamp-on appearances (Priority: P2)

**Goal**: The first paint follows the device with no flash, a lamp pull-string switch toggles and remembers the choice, a ≤ 0.5 s light shift (instant with reduced motion), and an `appearancechange` event for later features.

**Independent Test**: Steps 1–4 in the spec's US5 Independent Test, plus JS disabled ([quickstart.md §5](quickstart.md), US5 row).

### Tests for User Story 5 ⚠️

- [X] T065 [P] [US5] Unit tests in `tests/unit/appearance.test.ts` (jsdom), per [contracts/appearance-events.md](contracts/appearance-events.md):
  - a stored value beats the system setting, and a missing value follows `prefers-color-scheme` (data-model.md `VisitorPreferences.appearance`)
  - `setAppearance` persists, updates `data-appearance` and `color-scheme`, and dispatches exactly one `appearancechange` with the right `previous`, `source` and `reducedMotion`
  - setting the same value dispatches no event
  - `system` events fire only when nothing is saved
  - blocked `localStorage` falls back with no errors (edge case)
- [X] T066 [P] [US5] Contrast test in `tests/unit/contrast.test.ts`: parse `src/styles/tokens.css` and assert ≥ 4.5:1 for every text/background token pair and ≥ 3:1 for focus ring and control borders, in both appearances (acceptance scenario 5)
- [X] T067 [P] [US5] E2E tests in `tests/e2e/us5-appearance.spec.ts`:
  - with `colorScheme: 'dark'`, `data-appearance="night"` is set at `domcontentloaded` before first paint (no daylight flash)
  - the switch toggles, `aria-pressed` updates while the accessible name stays constant, and the choice survives a reload and navigation
  - Enter and Space toggle it
  - in the `reduced-motion` project the computed transition duration is 0
  - the event is captured by a listener
  - in `/ar` the pull-string is not mirrored
  - with `javaScriptEnabled: false` the page follows the OS setting and is readable

### Implementation for User Story 5

- [X] T068 [P] [US5] Write the inline pre-paint script in `src/lib/appearance-script.ts` (about 15 lines, exported as a string). It reads data-model.md `VisitorPreferences.appearance` from `localStorage` in a try/catch, falls back to `matchMedia('(prefers-color-scheme: dark)')`, and sets `data-appearance` and `style.colorScheme` on `<html>`. Inject it as the first `<script data-cfasync="false">` in `<head>` in `src/app/(frontend)/[locale]/layout.tsx` ([research.md §6](research.md))
- [X] T069 [P] [US5] Implement `src/lib/appearance.ts` exactly to [contracts/appearance-events.md](contracts/appearance-events.md), persisting data-model.md `VisitorPreferences.appearance`: `getAppearance()`, `setAppearance(next, 'user')`, the `appearancechange` CustomEvent on `document`, a one-time `initial` event after hydration, and a system-change listener only while nothing is saved
- [X] T070 [US5] Add the light-shift transition to `src/styles/tokens.css`: a temporary `.appearance-transition` class on `<html>` transitions only colour, background-color, border-color, opacity and filter over ≤ 500 ms, and is removed on `transitionend` or after a timeout. `@media (prefers-reduced-motion: reduce)` disables it (FR-023a). The lamp-on tokens stay a warm lighting mood and are not inverted (FR-023b)
- [X] T071 [US5] Build `src/components/LampSwitch.tsx`, a client component:
  - `<button aria-pressed>` (true = lamp on) with a **constant** localized name "Lamp" / "اللمبة" from `messages/*.json`. Only `aria-pressed` changes, so screen readers announce "Lamp, pressed / not pressed" (WAI-ARIA toggle-button pattern)
  - ≥ 44 px hit area, ≥ 2 px focus ring at 3:1
  - pull-string visual made of inline SVG + CSS, transform-only tug on press, not mirrored in RTL

  Mount it in `SiteHeader`. Use the `ui-ux-pro-max`, `frontend-design`, `animate` and `accessibility` skills
- [X] T072 [US5] Add the US5 keys to `messages/en.json`/`messages/ar.json`, then run T065–T067 until they pass

**Checkpoint**: All five stories work on their own and together.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Quality gates, preview hardening and the final validation run.

- [X] T073 [P] Implement `scripts/check-locale-parity.ts`: it fails if any key in `messages/en.json` is missing or empty in `messages/ar.json` (and the reverse), or if any SiteSettings pair field lacks one side. Add `tests/unit/parity.test.ts`, and wire `pnpm check:parity` into `pnpm lint` (SC-001)
- [X] T074 [P] Accessibility suite in `tests/e2e/a11y.spec.ts`: axe on `/en`, `/ar`, both 404 pages and the admin login, in both appearances, with 0 serious or critical violations allowed (SC-005)
- [X] T075 [P] Layout suite in `tests/e2e/layout.spec.ts`: widths 320, 768, 1280 and 1920 in EN/AR with long fixture texts (80-character name/role), checking for no horizontal scroll and no overlap through bounding-box checks (SC-008, edge cases)
- [X] T076 [P] Preview indexing test in `tests/e2e/preview-noindex.spec.ts`, run against `pnpm preview`: a non-canonical host gets the `X-Robots-Tag: noindex, nofollow` header and meta, and `robots.txt` says `Allow: /` with no sitemap. With `CANONICAL_HOST` set to the test host and `SITE_INDEXABLE=true`, the header and meta are absent and the sitemap is listed (FR-025, SC-007a)
- [X] T077 [P] Storage-blocked e2e in `tests/e2e/storage-blocked.spec.ts`: with cookies and `localStorage` blocked through an init script, `/` resolves to a language, the page renders, and the appearance follows the OS setting with no console errors (edge case)
- [X] T078 Configure Lighthouse CI in `lighthouserc.json` (mobile preset, `CHROME_PATH` set to Playwright's Chromium) with assertions LCP ≤ 2500 ms, CLS ≤ 0.1 and TBT as an INP proxy ≤ 200 ms on `/en` and `/ar`, run against `pnpm preview` in WSL. This is the **lab gate** for SC-004; the p75 field check (real visits, real INP) happens in feature 009 once Cloudflare Web Analytics exists
- [X] T079 Secrets check: confirm that `git grep` finds no values for any name in `.dev.vars.example`, and that every secret is set with `wrangler secret put` (FR-020). Record the result in `specs/001-site-foundation/spike-results.md`
- [ ] T080 **With Adham's approval**: deploy the preview through GitHub Actions (`gh workflow run cloudflare.yml -f action=deploy`), run the remote migration and `pnpm seed --remote`, enrol 2FA on Adham's phone, and store the backup codes offline with him
- [X] T081 Run every [quickstart.md §5](quickstart.md) scenario on the deployed preview and record pass/fail per row in `specs/001-site-foundation/validation.md`. Fix any failures before closing the feature
- [ ] T082 Update `docs/rnd/00-decisions.md` and `AGENTS.md` with anything that changed during implementation (spike outcome, 2FA path, final versions), and check the Cloudflare billing page one week after deploy shows $0.00 (SC-007) — docs part done 2026-12-25 (decisions doc: spike outcome, custom TOTP 2FA, versions, 008 voice amendment; `AGENTS.md` status and versions checked against `package.json`); the billing check waits for the deploy (on hold by Adham, 2026-12-25)

---

## Dependencies & Execution Order

### Phase dependencies

```text
Setup (T001–T011)
   └─► Spike gate (T012 → T013)
          └─► Foundational core (T014–T025)
                 ├─► US1 (P1) ─┐
                 ├─► US2 (P1) ─┼─► US3 (P1) ─► Polish (T073–T082)
                 ├─► US4 (P2) ─┘        ▲
                 └─► US5 (P2) ──────────┘
```

### Story dependencies

- **US1**: needs only Foundational. It uses fixture settings in tests and has no dependency on other stories.
- **US2**: needs Foundational. Its e2e runs a password-only login until US3 adds TOTP (T059 updates the helper). It doesn't need US1 pages to pass its integration tests, but its e2e checks the US1 home page.
- **US3**: needs Foundational, and starts with the auth spike T047. It changes the login helper used by US2 e2e.
- **US4**: needs Foundational (and the hardened Users from T052 to create the owner). It is otherwise independent.
- **US5**: needs Foundational (layout and tokens). It is independent of US2–US4.
- **Polish**: needs all stories. T080 (deploy) needs Adham's approval.

### Within each story

Tests first (they fail) → helpers and models → hooks/endpoints → UI → run tests until green → checkpoint.

### Conditional tasks

- T021 (404 for admin in production), T043 (signed POST) and T044 (`/api/revalidate`) depend on the **T013** mode decision.
- T055, T056 and T059 follow the **T047** spike choice.

---

## Parallel Execution Examples

### Setup

```text
After T002–T003: run T004, T005, T006, T007, T008 and T009 together (separate config files).
```

### Foundational

```text
After T014: run T015, T017, T019, T020, T022 and T023 together. Then T016 → T018 → T024 → T025 in order.
```

### User Story 1

```text
Tests together:  T026, T027, T028
Then together:   T029, T030, T031, T036
Then in order:   T032 → T033 → T034 → T035 → T037
```

### User Story 2

```text
Tests together:  T038, T039, T040
Then:            T041 → T042 → T043 → (T044 if local-admin) → T045 → T046
```

### User Story 3

```text
T047 spike first
Tests together:  T048, T049, T050, T051
Then together:   T053, T054
Then in order:   T052 → T055 → T056 → T057 → T058 → T059 → T060
```

### User Story 5 (can run alongside US2–US4 once Foundational is done)

```text
Tests together:  T065, T066, T067
Then together:   T068, T069
Then in order:   T070 → T071 → T072
```

### Polish

```text
Together: T073, T074, T075, T076, T077. Then T078 → T079 → T080 (approval) → T081 → T082.
```

---

## Implementation Strategy

### MVP first

1. Phase 1 Setup, then the **spike gate (T012–T013)**. If the spike fails, decide the mode before writing any more code.
2. Phase 2 Foundational.
3. Phase 3 **US1**: stop and validate. This is a demo-able bilingual shell with fixture data.

### Safe to deploy publicly (preview)

4. US2, then **US3**. The dashboard must not be deployed with real access before US3 is done.
5. US4 so the preview isn't empty.
6. T080 deploy (with approval).

### Then

7. US5 (appearance). It can be built in parallel with US2–US4 if there's time.
8. Polish gates, the full quickstart run, and closing the feature.

### Task counts

| Phase | Tasks |
|---|---|
| Setup | 11 (T001–T011) |
| Foundational (incl. spike gate) | 14 (T012–T025) |
| US1 | 12 (T026–T037) |
| US2 | 9 (T038–T046) |
| US3 | 14 (T047–T060) |
| US4 | 4 (T061–T064) |
| US5 | 8 (T065–T072) |
| Polish | 10 (T073–T082) |
| **Total** | **82** |

## Polish and repairs (2026-12-25, `feat/visual-review`)

- [X] T083 Lock on the fifth wrong code even after a correct password, in `src/auth/lockout.ts` [83e4dd1]
- [X] T084 Stretch short pages (404) to the bottom of the window in `src/styles/globals.css` and `src/app/(frontend)/[locale]/layout.tsx` [cf60e80]
- [X] T085 Print without paper washes or painted buttons, with answers open [cf60e80]

## Faster answers from the Worker (2026-12-28, `017-server-response`)

- [X] T086 Ask for the page once: keep Payload's colour-scheme hint (`Critical-CH`) on `/admin` only, in `src/lib/dashboard-headers.ts` and `next.config.ts` [1518246]
- [X] T087 Prerender `/work`, `/contact` and `/faq`; `src/proxy.ts` sends their query strings to the twins under `src/app/(frontend)/[locale]/with-query/` [1518246, 74f2859]
- [X] T088 Leave the dashboard's code out of the deployed Worker (`scripts/drop-dashboard.mjs`) and stop a deploy with a page that is not ready-made (`scripts/check-prerendered.mjs`); bundle uploaded minified (`wrangler.jsonc`): 23.8 MB to 11.5 MB [1518246, a68eda3]
- [X] T089 Check filters, prepared messages and cached pages on the production build (`scripts/local-checks/server-response.cjs`, run by `lighthouse.yml`) [b6b571e]
