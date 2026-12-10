# Implementation Plan: Site Foundation

**Branch**: `001-site-foundation` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-site-foundation/spec.md`

## Summary

This feature delivers the bilingual site shell (`/en` LTR and `/ar` RTL, with the browser language deciding the first visit), a private Payload dashboard where Adham edits all site settings (owner-only, 2FA, lockout, email reset, EN/AR admin UI), seeded settings, and the Daylight / Lamp-on appearance with a change event for later features. It is all one Next.js 16.5 + Payload 3.95 app on Cloudflare Workers Free with D1, R2 and the OpenNext cache, at $0.

The biggest risk is the 10 ms CPU limit on Workers Free for dashboard requests. The **first task is a spike** that measures it. If it fails, we switch to **local-admin mode**: same code, still $0, and the dashboard runs on Adham's machine against the production database ([research.md §1](research.md)).

## Technical Context

**Language/Version**: TypeScript 5.x on Node **24.24.0 LTS** (pinned; Payload needs `^24.22.3`). Package manager **pnpm 11.29.0** (pinned via corepack).

**Primary Dependencies**:
- `next` 16.5.1 (App Router, `proxy.ts`)
- `payload` + `@payloadcms/next`, `ui`, `db-d1-sqlite`, `storage-r2`, `email-resend`, `translations`: 3.95.x
- `@opennextjs/cloudflare` 1.20.20
- `wrangler` 4.17x
- `next-intl` 4.17.1
- `payload-totp` 3.0.7 (+ custom backup codes; fallback `otpauth` 9.6)
- Tailwind CSS (logical properties)

Versions and reasons: [research.md](research.md).

**Storage**:
- Cloudflare **D1** for Payload data: SiteSettings, users, auth-events.
- **KV** for the OpenNext incremental cache. **No R2** (it needs a payment method on file; decided 2026-12-09), so no Media collection in 001; static images go in `public/`.
- **D1** tag cache and a **Durable Object** (SQLite) revalidation queue.
- Visitors: `NEXT_LOCALE` cookie and `localStorage.appearance` only ([data-model.md §3](data-model.md)).

**Testing**:
- Vitest 5.1.2: unit tests, and integration tests against local Miniflare D1.
- @playwright/test 1.65.2 + @axe-core/playwright 4.14.1: e2e in EN/AR, mobile 360 px, reduced motion.
- @lhci/cli 0.16.1: Core Web Vitals budgets.
- Locale-parity script.

**Target Platform**:
- Cloudflare Workers **Free** (workerd runtime), served at a workers.dev preview URL until launch.
- Builds and deploys run in WSL Ubuntu or CI. Development runs on Windows.

**Project Type**: Web application, a single Next.js app with Payload embedded (public site and admin in one Worker).

**Performance Goals**:
- At p75 mobile: LCP ≤ 2.5 s (text LCP), INP ≤ 200 ms, CLS ≤ 0.1.
- Settings change visible publicly in ≤ 60 s.
- Appearance transition ≤ 500 ms (instant with reduced motion).

**Constraints**:
- $0/month (FR-024).
- Workers Free: 10 ms CPU per request, 50 D1 queries per invocation, 100k requests per day.
- Public pages served from cache.
- No flash of the wrong appearance or language.
- Readable without JavaScript (FR-009). Without JS, the appearance falls back to `prefers-color-scheme` through a CSS media query.

**Scale/Scope**: One owner account, about 2 public pages per locale plus 404, 1 settings global, 1 auth-event log. Portfolio traffic is well under 1k visits a day.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| # | Principle | How this plan complies | Pre | Post |
|---|---|---|---|---|
| I | Content first, mascot as enhancement | No mascot in 001. Everything is server-rendered HTML that works without JS (FR-009). `appearancechange` and `getAppearance()` let the mascot attach later without coupling ([contracts/appearance-events.md](contracts/appearance-events.md)) | ✅ | ✅ |
| II | Bilingual parity | `/en` and `/ar` with correct `lang`/`dir`; Tailwind logical properties. SiteSettings uses **required `{en, ar}` pairs** (blocks one-language saves). Admin UI in EN/AR. A parity script fails the build on a missing message key | ✅ | ✅ |
| III | Dashboard-driven content | Name, role, intro, contact, social, availability and active season all come from the SiteSettings global. Interface labels (switch names, 404 text) live in locale message files; see Complexity Tracking | ✅ | ✅ |
| IV | Zero-cost stack | Workers, D1, KV, DO and Resend are all within free tiers, and their limits and failure behaviour are documented in [research.md §1](research.md). **R2 needs a payment method on file** (no charge inside the free tier). Workers Paid ($5) only with Adham's approval | ✅ | ✅ |
| V | Accessible by default | `<button aria-pressed>` lamp switch with ≥ 44 px target and visible focus. Language switch is a real link. The admin uses Payload's accessible UI. axe has to show 0 serious or critical issues. Reduced motion makes the switch instant | ✅ | ✅ |
| VI | Performance budgets | Text LCP; cached HTML from KV; one inline head script (~15 lines) and no theme library; fonts self-hosted and subset, with `font-display: swap`. Lighthouse CI gate | ✅ | ✅ |
| VII | Honest & authentic | Only Adham's real data (seed file). `ownerIntro` and availability text get his approval before seeding. No photos from `references/` are used | ✅ | ✅ |
| VIII | Prove risk early, keep it simple | **Task 1 is the Payload-on-Workers-Free spike** (decisions §6 item 1), and the auth/2FA spike comes next. No theme library, no GraphQL, no extra services. Mascot, hero, seasons visuals and contact form stay out of scope | ✅ | ✅ |
| — | Stack constraint: changes go in 00-decisions | Payload 3.95 pin, Workers Free + local-admin fallback, no next-themes, WSL build: recorded in `docs/rnd/00-decisions.md` §4/§6 in the same change | ✅ | ✅ |
| — | Quality gates 1–5 | Typecheck, lint and unit tests (locale resolution, appearance resolution, settings validators, WhatsApp URL builder, parity check); Playwright in EN/AR, mobile and reduced motion; axe; Lighthouse; parity | ✅ | ✅ |

**Result**: PASS, before and after design. There are no violations, and one interpretation (below) needs Adham to confirm it.

## Project Structure

### Documentation (this feature)

```text
specs/001-site-foundation/
├── spec.md
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1, how to run and validate
├── contracts/
│   ├── routes.md
│   ├── public-settings.schema.json
│   └── appearance-events.md
├── checklists/requirements.md
└── tasks.md             # created by /speckit-tasks
```

### Source Code (repository root)

```text
package.json             # engines node 24.24, packageManager pnpm@11.29.0
.nvmrc
next.config.ts           # withPayload + next-intl plugin + OpenNext dev init
open-next.config.ts      # KV incremental cache, D1 tag cache, DO queue
wrangler.jsonc           # D1, KV, DO, WORKER_SELF_REFERENCE bindings; vars (CANONICAL_HOST)
.dev.vars.example        # secret names only (PAYLOAD_SECRET, RESEND_API_KEY, REVALIDATE_SECRET, ...)
messages/
├── en.json              # interface labels (switches, 404, skip link, meta)
└── ar.json
content/seed/site-settings.json            # exists: Adham's real data
src/
├── payload.config.ts    # D1 adapter, Resend email (no upload storage), i18n {en, ar}, graphQL off, plugins (payload-totp last)
├── proxy.ts             # next-intl for public paths, x-pathname for /admin, X-Robots-Tag by host
├── app/
│   ├── (frontend)/
│   │   ├── [locale]/
│   │   │   ├── layout.tsx       # <html lang dir data-appearance data-season>, inline appearance script, fonts
│   │   │   ├── page.tsx         # home: name, role, intro, contact, social, availability
│   │   │   └── not-found.tsx
│   ├── robots.ts                # app root (metadata route); Allow until launch
│   ├── sitemap.ts               # only when SITE_INDEXABLE=true
│   ├── (payload)/               # Payload admin + REST routes (from template)
│   └── api/revalidate/route.ts  # HMAC-signed, local-admin mode only
├── collections/
│   ├── Users.ts         # auth (5 tries / 15 min), access.create false, preferredAdminLanguage, 2FA fields
│   └── AuthEvents.ts    # append-only, owner-read, 90-day retention
├── globals/
│   └── SiteSettings.ts  # {en, ar} pairs, validators, afterChange → revalidateTag
├── auth/
│   ├── backup-codes.ts  # generate, SHA-256 hash, verify-and-consume
│   └── events.ts        # salted IP hash, log helpers
├── i18n/
│   ├── routing.ts       # locales, localePrefix 'always', localeCookie maxAge 1y
│   └── request.ts
├── lib/
│   ├── settings.ts      # 'use cache' + cacheTag('site-settings') → PublicSiteSettings
│   ├── whatsapp.ts      # E.164 + prefill → wa.me URL
│   └── appearance.ts    # getAppearance / setAppearance / appearancechange
├── components/
│   ├── LampSwitch.tsx   # client: aria-pressed button
│   └── LanguageSwitch.tsx
├── styles/tokens.css    # Daylight / Lamp-on CSS variables
└── seed/seed.ts         # owner account + SiteSettings from content/seed (never overwrites)
scripts/
└── check-locale-parity.ts
tests/
├── unit/                # whatsapp, appearance resolution, validators, parity
├── int/                 # Payload on Miniflare D1: settings save/validation, lockout, backup codes, seed idempotency
└── e2e/                 # Playwright + axe: US1–US5 in EN/AR, mobile, reduced motion
lighthouserc.json
```

**Structure decision**: a single Next.js app in `src/`, following Payload's `with-cloudflare-d1` 3.x template layout. There are two root layouts, `(frontend)/[locale]` and `(payload)`, joined by one `proxy.ts`. Nothing is split into separate packages: one Worker, one database, one owner (YAGNI).

## Risks and spikes

| Risk | Spike / check | If it fails |
|---|---|---|
| Admin requests exceed 10 ms CPU or 50 D1 queries on Workers Free | **Task 1**: deploy template + SiteSettings, run `wrangler tail` on login, dashboard and settings edit | Local-admin mode ([research §1](research.md)); Workers Paid only with Adham's approval |
| `payload-totp` can't be extended with backup codes | **Task 2**: auth spike locally | Fully custom 2FA with `otpauth` ([research §3](research.md)) |
| Admin language cookie can't be set from auth hooks | Check during the auth spike | Client component on the account page ([research §4](research.md)) |
| OpenNext build breaks on Windows | Build only in WSL or CI | — |
| Tag revalidation unreliable | Integration and e2e test "visible within 60 s" | Time-based `revalidate: 60` |

## Complexity Tracking

There are no constitution violations. One interpretation is recorded here so Adham can confirm or reject it:

| Item | Why | Simpler / stricter alternative rejected because |
|---|---|---|
| Interface labels (lamp/language switch names, 404 text, skip link, meta defaults) live in `messages/en.json` + `messages/ar.json`, not in Payload | They are interface text, not content. They change with code, not with Adham's news. A parity check keeps both languages complete | Putting every label in Payload adds D1 reads to every page and a large admin form, with no editing benefit in 001. Any visitor-facing content (name, role, intro, links, availability, season) is still in Payload as Principle III requires |
