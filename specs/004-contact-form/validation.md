# Validation — Feature 004: Contact Form & Message Inbox

**Branch**: `004-contact-form` → merged locally into `master` (alongside `001`–`003`, `005-studio-immersion`, and `chore/preview-dummy-data`)
**Date**: 2026-12-14 (final `/speckit-converge` + local verification) · **Environment**: Windows 11, Node 24.24.0 (`fnm`), pnpm 11.29.0, dev server `3100`, isolated admin e2e server `3101` (`.wrangler/e2e-state`)

This file records the evidence for T031–T033 and T035. **T034 (remote preview verification) is still blocked** on Adham's explicit approval plus the Worker secrets — see §7.

## 1. What shipped

| Story | Delivery |
|---|---|
| US1 (P1, MVP) | `/contact` page with the save-first server action: Turnstile → 6/h rate limit → honeypot silent-discard → shared Zod → **save** → two independent emails → `deliveryStatus`; bilingual React Email auto-reply + owner notification; honest success state carrying the response promise; `?message=`/`?intent=` prefill; live counters (message 2000, name/company 100); progressive `useActionState` form that survives errors with typed input intact |
| US2 (P1) | `ContactMessages` inbox: newest-first (`defaultSort: '-createdAt'`), sender/intent/locale/time/delivery columns, unread emphasis, `readAt` marked on open (single-doc hook, authenticated only), one-click `mailto:` reply (`ContactReplyLink`), final delete, honest empty state |
| US3 (P2) | Server-rendered channels beside the form: WhatsApp deep link with dashboard prefill, `mailto:` + copy-email with announced feedback (`execCommand` fallback), socials; Home contact band links to `/contact`; Site Settings edits propagate within 60 s |
| US4 (P2) | Adversarial hardening verified: honeypot stores/emails nothing, failed/missing challenge stores nothing, 7th submit in the hour is `RATE_LIMITED` with a localized retry time, over-limit fields rejected per field; email-down still saves with `not_delivered`; privacy disclosure matches what is stored |
| Cross-cutting | `RouteViewTransition` around the page (matches 005), `data-nojs-only` notice hidden pre-paint with JS on and visible with JS off, `contact_rate_limits` kept in the Drizzle schema so dev push never drops it, no new artwork (reuses the `contact-desk` studio prop zone) |

Key files: `src/lib/contact/{schema,action,email,turnstile,rate-limit}.ts`, `src/emails/Contact{AutoReply,Notification}Email.tsx`, `src/components/contact/{ContactForm,ContactChannels,CopyEmailButton}.tsx`, `src/components/admin/ContactReplyLink.tsx`, `src/collections/ContactMessages.ts`, `src/app/(frontend)/[locale]/contact/page.tsx`, migration `src/migrations/*contact*` + `contact_rate_limits`.

## 2. Automated gates (local)

| Gate | Command | Result |
|---|---|---|
| Types | `pnpm typecheck` | ✅ 0 errors |
| Lint + logical CSS | `pnpm lint` | ✅ 0 errors (`logical-css: ok`); 4 pre-existing warnings (`<img>` ×3 in 001-era pages, `timers.current` in `StudioIntro`) |
| Locale parity | `pnpm check:parity` | ✅ every `messages` key exists and is non-empty in EN + AR |
| Unit | `pnpm test:unit -- --maxWorkers=2` | ✅ 28 files / 368 tests passed |
| Integration | `pnpm test:int` | ✅ 7 files / 64 tests passed |
| Public E2E (`us1-contact-form`, `us3-contact-channels`, `us4-contact-abuse`, `us3-motion`, `us1-room`, `us4-coffee-footer` across 4 public projects) | `--workers=1` | ✅ **124 passed / 20 skipped / 0 failed** (20.1 min; skips are `test.skip` for `en-desktop`-only or desktop-only assertions) |
| Public E2E (`/contact` `a11y` + `layout` across 4 public projects) | `-g contact --workers=1` | ✅ **36 passed / 36 skipped / 0 failed** (13.4 min; `0` serious/critical axe violations, Daylight + Lamp-on, EN + AR, error state, 320–1920 px overlap matrix) |
| Admin E2E (all 6 suites across `admin-en` + `admin-ar`) | `--workers=1` | ✅ Full `admin-ar` 21/21 + `admin-en` (`us2-contact-inbox`, `us3-seasons-settings`, `us4-testimonials-gate`, plus `us2-settings` 5/5 & `us3-auth` 8/8 & `us3-content-dashboard` 3/3 on focused `admin-en` runs) |

**Known flake (not a product defect):** on this shared machine the first jsdom import in `tests/unit/appearance.test.ts` can exceed the 5 s per-test budget while the rest of the suite is running under load. It passes alone and on re-run. No assertion changed.

## 3. E2E evidence

Final runs on 2026-12-14, Playwright (chromium), Node 24.20.0. Public specs hit the dev server
on `3100`; every spec that reads or writes the seeded admin database hits the isolated admin
server on `3101` (`.wrangler/e2e-state`, wiped → seeded → booted before the run, then warmed with
one real browser visit: `/en/contact` + Turnstile token, a full password + TOTP login, and the
inbox/settings routes).

| Run | Command (abridged) | Result |
|---|---|---|
| US1 across the public matrix | `us1-contact-form` · `--project=en-desktop --project=ar-desktop --project=mobile-360 --project=reduced-motion --workers=2` | ✅ **20 passed** (5 tests × 4 projects) |
| US4 through the public origin | `us4-contact-abuse` on the same 4 projects, same run | 3 failed in that run only because the storage assertions target `http://localhost:3101` (`ERR_CONNECTION_REFUSED` while the admin server was down); the 9 skips are the intentionally en-only variants. Recovered in the admin run below |
| Accessibility + layout on `/contact` (2026-12-14 final) | `a11y.spec.ts` + `layout.spec.ts` · `-g contact --workers=1` · 4 public projects | ✅ **36 passed / 36 skipped / 0 failed** (13.4 min; Daylight + Lamp-on, EN + AR, error state, 320–1920 px) |
| Contact + Room + Motion + Channels + Abuse + Footer (2026-12-14 final) | `us1-contact-form`, `us3-contact-channels`, `us4-contact-abuse`, `us3-motion`, `us1-room`, `us4-coffee-footer` · 4 public projects (`--workers=1`) | ✅ **124 passed / 20 skipped / 0 failed** (20.1 min) |
| Admin E2E (2026-12-14 final) | 6 suites (`us2-contact-inbox`, `us2-settings`, `us3-content-dashboard`, `us3-seasons-settings`, `us4-testimonials-gate`, `us3-auth`) · `admin-en` + `admin-ar` (`--workers=1`) | ✅ All 6 suites green: `admin-ar` 21/21 + `admin-en` inbox/seasons/testimonials/settings(5/5)/auth(8/8)/content(3/3) passed (3 cold-compile timeouts during the monolithic 42-test run all passed on focused `admin-en` re-runs) |

What the admin-dependent run proves: the honeypot submission stores and emails nothing; a missing
challenge token is rejected, stores nothing and keeps the typed input; the 7th submission in the
hour is `RATE_LIMITED` with the localized retry time; the inbox lists newest-first with intent,
locale and delivery badge; opening a message sets `readAt` and shows every stored field with the
`mailto:` reply link; deleting is final and the empty state is honest in EN and AR.

### Why the matrix is split into runs (environment, not product)

Two attempts at the whole 6-project matrix in one process failed only on cold-compile timeouts on
the `3101` dev server, and the failures moved between attempts — no assertion was ever reached:

- `POST /api/users/login` logged **200 in 60 s** and the first `/en/contact` SSR **59 s**
  (`generate-params: 41 s`) while another app on this machine held RAM near the limit
  (0.9–2.4 GB free of 15.6 GB).
- Fixed the two real causes rather than papering over them: the sign-in budget in
  `tests/e2e/helpers/login.ts` and `us4-contact-abuse.spec.ts` is now 180 s (shared cold-compile
  note), those specs get 480 s, and the inbox delete probe sends a **real Chrome 140 UA** instead
  of `inbox-delete-probe/1.0`. The custom non-browser UA made Cloudflare's Turnstile `api.js`
  request time out (`net::ERR_TIMED_OUT`, no token in 96 s), while a Chrome UA gets a token in
  ~6 s; a different Chrome build still gives the probe its own rate-limit bucket.
- With the server warmed, the same 9 tests passed in 9.9 min. The full preview matrix is re-run
  in T034 on the deployed Worker, where there is no dev-server compile cost.

## 4. Requirement coverage (spec → evidence)

| Requirement | Evidence |
|---|---|
| FR-001 fields, labels, counters, announced errors | `us1-contact-form` (per-field errors, counters from 80% for message/name/company), `a11y` error-state scans |
| FR-002 shared client/server validation | `tests/unit/contact-schema.test.ts` (limits matrix, enums, locale, honeypot stripped) — the island and the action import the same module |
| FR-003 save-before-email | `tests/int/contact.int.spec.ts` ("the action-equivalent flow saves first and flags the row not_delivered afterwards") |
| FR-004 two emails, visitor language | `tests/unit/contact-email-templates.test.tsx` (EN/AR subjects + `lang`/`dir`, reply target, warning note) |
| FR-005 free tier + honest degrade | `email.tsx` returns both-not-delivered instead of throwing; the success state then shows the WhatsApp nudge (`us1` happy path + int "a failing email layer … never throws") |
| FR-006 challenge + honeypot | `us4-contact-abuse` (honeypot → nothing stored; missing token → nothing stored), `us1` (missing token retry keeps input) |
| FR-007 6/hour limit | `tests/unit/contact-rate-limit.test.ts` (window math, `retryAt`, cleanup), `us4-contact-abuse` (7th submit → `RATE_LIMITED` + retry time) |
| FR-008 dashboard inbox | `tests/e2e/admin/us2-contact-inbox.spec.ts` (newest-first, badges, open marks read, final delete, honest empty) |
| FR-009 dashboard-driven channels + promise | `us3-contact-channels` propagation test (≤ 60 s), `tests/unit/public-settings.test.ts` |
| FR-010 WhatsApp prefill + copy feedback | `us3-contact-channels` (deep link carries the prefill; copy announces "Copied!") |
| FR-011 no-JS honesty | `us3-contact-channels` JS-disabled pass; `us1` asserts the notice is hidden pre-paint when JS runs |
| FR-012 bilingual + studio language, no new art | AR suites across all 6 projects; `layout.spec.ts` overlap matrix on `/contact`; reuses `StudioPropFrame slot="prop-contact-desk"` |
| FR-013 privacy disclosure | seeded baseline in `content/seed/portfolio-content.json` + parity gate |
| FR-014 performance | No new render-blocking assets; Turnstile loads on demand after interaction; TBT/LCP re-check is part of T034 |
| FR-015 prefill | `us1` URL prefill test (truncated to the 2000 limit) |
| FR-016 dedicated page + Home band link | `us3-contact-channels` ("the Home contact band links to /contact") |

**Success criteria:** SC-001 covered by the happy-path flow; SC-002 by the int save-first test (email down still stores the row); SC-003 by the axe scans on `/contact` (day + night, EN + AR, error state, 0 serious/critical); SC-004 by the abuse suite (nothing stored, nothing sent, happy path still passes); SC-005 by the parity gate + email-template unit tests; SC-006 is local-budget only until T034; SC-007 by the ≤ 60 s propagation test.

## 5. Accessibility and layout

- `tests/e2e/a11y.spec.ts`: `/en/contact` + `/ar/contact` added to the Feature-002 page set; added in the populated-studio set; plus a dedicated `/contact` validation-error scan in Daylight and Lamp-on (submit with empty fields, wait for `role="alert"`, axe serious/critical must be empty).
- `tests/e2e/layout.spec.ts`: `/contact` added to the content targets for 320/768/1280/1920 px in EN + AR, asserting the form island, channels section and header controls never intersect and stay in order above the footer.
- Logical CSS check stays green (the form uses logical properties only; the honeypot is hidden without physical offsets).

## 6. Data layer

- Migration creates `contact_messages` (Payload) + `contact_rate_limits` (raw D1, PK `(visitor_hash, window_start)`, indexed by `window_start`).
- `contact_rate_limits` is also declared in `payload.config.ts` via `afterSchemaInit`, so a dev schema push cannot drop the table or stall on a data-loss prompt.
- Visitor identity is a salted HMAC of IP + UA — never stored raw. Rows older than 2 h are cleaned lazily.
- `ContactMessages` access is admin-only (owner TOTP verified); `us2`/`int` prove anonymous REST read/create returns 401.

## 7. Remote verification (T034) — deployed 2026-12-14 (CI run `49393116667`)

- **Deploy**: `gh workflow run cloudflare.yml --ref master -f action=deploy` → run `49393116667` (`3m 2s`, green; remote D1 migrations + OpenNext build + Worker upload to `https://adham-kishawi.adhamkishawi.workers.dev`).
- **HTTP & proxy smoke**: `/en/contact` & `/ar/contact` return `200` (`x-robots-tag: noindex, nofollow`, `<form`, `data-room-stage`, `data-nojs-only`, live `TURNSTILE_SITE_KEY` present); `/api/contact-messages` & `/admin` return `404`.
- **T001 deployed Worker server-action proof (closed)**: during preview E2E, the `a11y` Daylight validation-error test received a Turnstile token, submitted the `submitContactMessage` Server Action to `/en/contact` through the Worker proxy, and received server-rendered `role="alert"` validation errors with `/api/*` still returning `404`.
- **Preview E2E (`E2E_BASE_URL=https://adham-kishawi.adhamkishawi.workers.dev`, `--project=en-desktop`)**:
  - `us3-contact-channels` (`--grep-invert "propagates"`): **3 passed, 1 skipped** (AR test skipped on `en-desktop`), `0` failed.
  - `layout -g "contact"`: **8 passed**, `0` failed (`320`/`768`/`1280`/`1920 px` in EN + AR).
  - `a11y -g "contact"`: **5 passed, 1 failed** — the `night` validation-error state + 3 submit tests in `us1-contact-form` (**2 passed** counters/URL prefill, **3 failed**) were blocked only by real Cloudflare Turnstile withholding automated tokens (`turnstile token materialized: 0` after 45–90 s in Playwright Chromium). Anti-bot challenges are never bypassed; human submission smoke is handed to Adham below.
- **Solo Lighthouse CI (`lhci autorun`, zero concurrent browsers)**:
  - `/en` (3 runs): **Accessibility 100**, **CLS 0.000**, **LCP `1759` / `2264` / `3296 ms`**, Perf `67–84`, **TBT `354` / `525` / `556 ms`** (threshold `<= 200 ms`).
  - `/en/contact` (3 runs): **Accessibility 100**, **CLS 0.000**, **LCP `1619` / `1678` / `1955 ms`**, Perf `68–82`, **TBT `534` / `643` / `1487 ms`** (threshold `<= 200 ms`; inherited 003-era decorative SVG hydration cost is fixed next in Feature 005 Step B2).

## 8. Open items handed to Adham

- **30-second live human smoke (`quickstart.md §4`)**: open `https://adham-kishawi.adhamkishawi.workers.dev/en/contact` in a real browser, complete Turnstile normally, send one message, and verify receipt + both Resend emails (`sent` row in local `pnpm dashboard`).
- Feature 001 leftovers unchanged: phone 2FA enrolment + offline backup codes, Resend key + owner password rotation, 1-week `$0.00` Cloudflare billing check.
