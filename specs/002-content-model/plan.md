# Implementation Plan: Portfolio Content Model & Public Pages

**Branch**: `002-content-model` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-content-model/spec.md`

## Summary

Feature 002 adds the full bilingual portfolio content model inside Feature 001's owner-only, 2FA-protected Payload dashboard (8 collections: `skill-groups`, `skills`, `projects`, `timeline-entries`, `services`, `process-steps`, `testimonials`, `faq-entries`; 2 globals: `about-profile`, `privacy-policy`) and delivers clean, server-rendered, semantic HTML public pages in English (LTR) and Egyptian Arabic (RTL) for Home overview, Work + combinable filters, 9-part Case Study detail, About, Services, print-friendly Resume, FAQ, and Privacy.

All technical choices reuse Feature 001's proven $0 Cloudflare Workers Free architecture (local-admin mode, D1, KV incremental cache, HMAC-signed `/api/revalidate`), zero extra client JavaScript, publish-gated bilingual validation (`bothOnPublish` / `bothIfAnyOnPublish`), and non-destructive baseline seeding ([research.md](research.md)).

## Technical Context

**Language/Version**: TypeScript 5.9 on Node **24.24.0 LTS** (`.nvmrc`), pnpm **11.29.0**.

**Primary Dependencies**:
- `next` 16.5.1 (App Router, `cacheComponents: true`, `proxy.ts`)
- `payload` 3.95.0 (`@payloadcms/next`, `@payloadcms/ui`, `@payloadcms/db-d1-sqlite`, `@payloadcms/translations`)
- `@opennextjs/cloudflare` 1.20.20 + `wrangler` 4.17x
- `next-intl` 4.17.1 (`/en`, `/ar`)
- Tailwind CSS 4 (logical properties enforced by `scripts/check-logical-css.ts`)

**Storage**:
- Cloudflare **D1** (SQLite via Drizzle migrations) for the 8 new collections and 2 new globals alongside Feature 001's `users`, `auth-events`, and `site-settings`.
- **No R2** (requires a payment method); images/videos/CV PDFs use site-hosted `/` paths or verified `https://` URLs.
- Cloudflare **KV** + D1 tag cache + SQLite Durable Object queue for OpenNext incremental caching and signed tag revalidation.

**Testing**:
- `vitest` 5.1.2 (`pnpm test:unit` for pure validators/filters/mappers; `pnpm test:int` against isolated Miniflare D1).
- `@playwright/test` 1.65.2 + `@axe-core/playwright` 4.14.1 (`pnpm test:e2e` across EN/AR, 320–1920 px, Daylight/Lamp-on, no-JS, print, and admin publish gate).
- `@lhci/cli` 0.16.1 for mobile CWV verification; `pnpm check:parity` + `pnpm lint` (`check-logical-css.ts`).

**Target Platform**:
- Cloudflare Workers Free (`workerd`) for the public site; local-admin mode (`DASHBOARD_ENABLED=true`) for `/admin` against local Miniflare D1 or remote production D1 (`pnpm dashboard`). Builds/deploys run in GitHub Actions Ubuntu runners.

**Project Type**: Full-stack Next.js App Router + Payload CMS web application in a single repository.

**Performance Goals**:
- Mobile p75: LCP ≤ 2.5 s (text LCP), INP ≤ 200 ms, CLS ≤ 0.1.
- Zero new client-side JavaScript bundles on public pages (`CLIENT_NAMESPACES` stays `['unavailable']`).
- Dashboard publish/update visible on the live site within ≤ 60 s via HMAC-signed tag revalidation.

**Constraints**:
- $0/month running cost (Workers Free 10 ms CPU / 50 D1 queries per invocation; max ≤ 7 cached `depth: 0` D1 queries per public page).
- Bilingual parity enforced on publish (drafts may be partial; published items require both EN and AR).
- No fabricated metrics, clients, or testimonials (`testimonials` hidden when `< 2` published).
- Preview deployments stay `noindex` (`X-Robots-Tag` + `SITE_INDEXABLE`).

**Scale/Scope**: 8 collections + 2 globals, 7 static localized routes + dynamic `/work/[slug]`, single owner editor, portfolio traffic (< 1k visits/day).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| # | Principle | How this plan complies | Pre | Post |
|---|---|---|---|---|
| I | Content first, mascot as enhancement | All Home sections and all 7+ public routes render full semantic server-rendered HTML with zero mascot coupling and full usability with JavaScript disabled (`FR-003`) | ✅ | ✅ |
| II | Bilingual parity | Every UI string lives in `messages/en.json` + `messages/ar.json` (checked by `pnpm check:parity`); every published CMS record requires both `{ en, ar }` on publish; CSS logical properties checked by `pnpm lint`; visuals/screenshots never mirrored in RTL; `<bdi>`/`dir="ltr"` for mixed-direction technical text | ✅ | ✅ |
| III | Dashboard-driven content | Projects, Skill Groups, Skills, Timeline, Services, Process Steps, Testimonials, FAQs, About/Resume Profile, and Privacy Policy are all Payload-managed (`FR-015`, `FR-017`); adding/reordering items needs zero code or artwork changes | ✅ | ✅ |
| IV | Zero-cost stack | Reuses Workers Free, D1, KV, DO, and local-admin mode ($0/mo); static `/` paths or verified `https://` URLs avoid R2; free-tier limits and D1 outage fallbacks documented in [research.md §6](research.md#6-generalized-signed-revalidation--cache-tag-taxonomy-fr-019) | ✅ | ✅ |
| V | Accessible by default | WCAG 2.2 AA contrast in Daylight/Lamp-on, skip link, `<nav>` with `aria-current="page"`, ≥ 44 px targets, visible focus rings, required bilingual alt text on all images, print-friendly Resume, no-JS `<a href>` filters | ✅ | ✅ |
| VI | Performance budgets | Zero new client JS islands (`CLIENT_NAMESPACES` unchanged); `'use cache'` + `cacheTag` + `depth: 0` keeps public Worker CPU < 10 ms and mobile LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 | ✅ | ✅ |
| VII | Honest & authentic | Explicit AI-assistance role field (`roleAndAi`) in every case study; NDA anonymization supported (`isNda`); testimonials hidden when `< 2` published; empty collections render honest notices with GitHub/contact links; seed project stays `draft` | ✅ | ✅ |
| VIII | Prove risk early, keep it simple | Reuses Feature 001's proven Workers Free + local-admin + signed revalidation architecture; avoids Lexical editor and Payload `versions.drafts` table bloat; keeps studio hero/props (003), contact form (004), mascot (005–006), audio (007), FAQ search (008), and analytics (009) strictly out of scope | ✅ | ✅ |

## Project Structure

### Documentation (this feature)

```text
specs/002-content-model/
├── spec.md                       # Feature specification + 5 session clarifications
├── plan.md                       # This file
├── research.md                   # Phase 0 architecture & Next 16.5 / D1 decisions
├── data-model.md                 # Phase 1 schema for 8 collections + 2 globals
├── quickstart.md                 # End-to-end validation guide
├── checklists/
│   └── requirements.md           # Spec quality checklist (16/16 passing)
└── contracts/
    ├── routes.md                 # Public routes, proxy allowlist, filters, /api/revalidate
    └── public-content.md         # Public TypeScript view models & invariants
```

### Source Code (repository root)

```text
content/
└── seed/
    ├── site-settings.json        # Existing (Feature 001)
    └── portfolio-content.json    # Baseline bilingual profile, privacy, skills, process, 1 draft project

messages/
├── en.json                       # Expanded navigation, Home, Work, Case Study, About, Services, Resume, FAQ, Privacy keys
└── ar.json                       # Full Egyptian Arabic parity keys

src/
├── fields/
│   ├── bilingualText.ts          # Extended with bothOnPublish / bothIfAnyOnPublish
│   └── validators.ts             # Extended with validateSlug, validateAssetRef, validateHttpsUrl, publish helpers
├── hooks/
│   ├── revalidateContent.ts      # Reusable collection & global cache-tag invalidation hooks
│   └── revalidateSiteSettings.ts # Delegates to revalidateContent.ts
├── collections/
│   ├── Users.ts                  # Existing (001)
│   ├── AuthEvents.ts             # Existing (001)
│   ├── SkillGroups.ts
│   ├── Skills.ts
│   ├── Projects.ts
│   ├── TimelineEntries.ts
│   ├── Services.ts
│   ├── ProcessSteps.ts
│   ├── Testimonials.ts
│   └── FaqEntries.ts
├── globals/
│   ├── SiteSettings.ts           # Existing (001)
│   ├── AboutProfile.ts
│   └── PrivacyPolicy.ts
├── migrations/                   # New D1 migration(s) for 8 collections + 2 globals
├── payload.config.ts             # Registers new collections & globals
├── payload-types.ts              # Regenerated via pnpm generate:types
├── lib/
│   ├── metadata.ts               # Shared canonical, hreflang alternates & robots metadata helper
│   ├── work-filters.ts           # Pure category/skill query parser & buildWorkHref()
│   └── content/                  # Cached ('use cache') depth: 0 readers + *Safe wrappers & pure mappers
│       ├── shared.ts
│       ├── projects.ts
│       ├── skills.ts
│       ├── timeline.ts
│       ├── services.ts
│       ├── testimonials.ts
│       ├── faq.ts
│       ├── about.ts
│       └── privacy.ts
├── seed/
│   ├── run-seed.ts               # Calls seedContent() after SiteSettings + Users
│   └── seed-content.ts           # Idempotent non-destructive baseline content seeder
├── proxy.ts                      # Expands PUBLIC_PAGES + single-segment /work/<slug> allowlist
├── app/
│   ├── api/revalidate/route.ts   # Generalized ALLOWED_TAGS validation (single tag or tags[])
│   ├── sitemap.ts                # Lists 7 static routes + published /work/<slug> when indexable
│   └── (frontend)/[locale]/
│       ├── page.tsx              # Expanded Home overview
│       ├── work/
│       │   ├── page.tsx          # Work index + Suspense filterable list
│       │   └── [slug]/page.tsx   # 9-part Case Study detail + pre-stream notFound()
│       ├── about/page.tsx
│       ├── services/page.tsx
│       ├── resume/page.tsx       # Print-friendly web CV + optional PDF links
│       ├── faq/page.tsx
│       └── privacy/page.tsx
├── components/
│   ├── SiteHeader.tsx            # Updated with primary nav links + active state
│   ├── SiteFooter.tsx            # Updated with Privacy link
│   ├── ContactLinks.tsx          # Existing (001), reused on Home/Services/empty states
│   └── portfolio/                # Pure Server Components (cards, badges, empty states, case-study sections)
└── styles/
    └── globals.css               # Existing tokens + @media print rules for /resume

tests/
├── unit/                         # Validators, bilingual publish gate, work-filters, mappers, parity
├── int/                          # Draft/publish gate, collections/globals, seed idempotency, multi-tag revalidate
└── e2e/                          # Public routes, filtering + no-JS, language switch, NDA/testimonials, axe, layout, admin publish
```

**Structure Decision**: Extends Feature 001's single Next.js + Payload repository structure in `src/`, `messages/`, `content/seed/`, and `tests/`. No separate workspace or package is added.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None — all Constitution gates pass | — | — |
