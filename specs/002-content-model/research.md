# Research: 002 Portfolio Content Model & Public Pages

**Date**: 2026-12-10 · **Feature**: [spec.md](spec.md) · **Plan**: [plan.md](plan.md)

Builds directly on Feature 001's locked stack (`Next.js 16.5.1`, `Payload CMS 3.95.0`, `Cloudflare Workers Free` via `@opennextjs/cloudflare 1.20.20`, `D1`, `KV` cache + `DO` queue, `next-intl 4.17.1`, `Tailwind CSS 4`, **local-admin mode** — see [../001-site-foundation/research.md](../001-site-foundation/research.md) and [../001-site-foundation/spike-results.md](../001-site-foundation/spike-results.md)). Next.js 16.5 caching and `notFound()` behavior were verified against `node_modules/next/dist/docs/`.

---

## 1. Draft vs. Published Lifecycle & Bilingual Publish Gate (FR-018, Q1)

- **Decision**:
  - Model publishing status on every collection with an explicit `status` select field (`'draft' | 'published'`, default `'draft'`) instead of Payload's `versions: { drafts: true }`.
  - Extend `src/fields/bilingualText.ts` with publish-gated validation modes:
    - `both` / `bothIfAny` (existing Feature 001 modes, always enforced — used by globals such as `SiteSettings`, `AboutProfile`, and `PrivacyPolicy`).
    - `bothOnPublish`: allows empty/partial `{ en, ar }` while `data?.status !== 'published'`, and blocks save when `data?.status === 'published'` with a field-level bilingual message naming the missing language (`English` / `الإنجليزي` or `Arabic` / `العربي`).
    - `bothIfAnyOnPublish`: optional field; while `draft`, either side may be empty; when `published`, if either locale is non-empty, both locales are required.
  - For nested arrays/groups (e.g., `projects.metrics`, `projects.decisions`, `projects.visuals`, `services.startingPrice`, `timeline-entries.highlights`), validate paired `{ en, ar }` fields with `bothOnPublish` / `bothIfAnyOnPublish` and attach row/field validators checking non-empty URLs/assets when `status === 'published'`.
- **Rationale**:
  - Payload's built-in `versions: { drafts: true }` creates an extra `_<collection>_v` shadow table per collection, doubles D1 migration surface, and performs extra version-lookup queries on writes/reads against Cloudflare D1 (which caps invocations at 50 queries).
  - Explicit `status` + `{ en, ar }` field pairs guarantee `FR-018` ("save incomplete drafts privately; block publish and name the missing language") and keep public queries to one simple `where: { status: { equals: 'published' } }` filter at `depth: 0`.
- **Alternatives considered**:
  - Payload `versions: { drafts: true }` (extra version tables, harder cross-locale `{ en, ar }` draft-vs-publish validation, higher D1 query overhead).
  - Payload `localized: true` + `required: true` (already rejected in 001 `research.md §4` because Payload only validates the active admin locale per save).

---

## 2. Normalized Skill Groups & Skills Relationship (FR-016, Q4)

- **Decision**:
  - Split skills into two normalized collections:
    - `skill-groups`: `slug`, `name { en, ar }`, `sortOrder`, `status`.
    - `skills`: `slug` (unique, URL-safe), `name { en, ar }`, `group` (relationship → `skill-groups`), `sortOrder`, `status`.
  - `projects` references `skills` via `skills` (`relationship`, `hasMany: true`).
  - Zero numeric percentage, bar, or proficiency-level fields exist anywhere in the schema (enforcing `FR-016` and `docs/rnd/00-decisions.md §2`).
- **Rationale**:
  - Gives every skill a canonical URL slug for `/work?skill=<slug>` (`Q4`) so clicking a skill badge on Home, Resume, or a Case Study navigates cleanly to `/work?skill=<slug>`.
  - Avoids duplicate/drifted technology tags across case studies, keeps Skill Groups and Resume synchronized when a skill label changes, and enables single-query `depth: 0` reads in D1 joined in memory inside cached server readers.
- **Alternatives considered**:
  - Embedding skills as an array inside `skill-groups` (Payload cannot target an array sub-row from `projects` with a foreign-key relationship, forcing brittle text matching).
  - Free-text tag strings on `projects` (impossible to keep grouped skill lists and `/work?skill=` slugs consistent).

---

## 3. Structured Bilingual Text vs. Rich-Text Editor

- **Decision**:
  - Use `bilingualText({ textarea: true })` (rendered into clean semantic `<p>` paragraphs split on blank lines) and structured repeatable arrays (deliverables, values, highlights, key decisions, privacy sections) plus plain text code snippets (`<pre dir="ltr"><code>`) instead of `@payloadcms/richtext-lexical`.
- **Rationale**:
  - Avoids Lexical JSON AST serialization and tree walking on Workers Free, preserves trivial side-by-side `{ en, ar }` editing and validation, eliminates any `dangerouslySetInnerHTML` XSS risk, and ships 0 bytes of client JS.
- **Alternatives considered**:
  - `@payloadcms/richtext-lexical` (heavier payload, requires custom side-by-side EN/AR validation, unnecessary for a fixed 9-part skimmable case-study template).

---

## 4. Zero-Cost Visuals & CV PDF References without R2 (FR-025, Q3)

- **Decision**:
  - Add pure validators in `src/fields/validators.ts`:
    - `validateAssetRef`: accepts empty (when optional), a safe site-hosted relative path starting with `/` (single leading `/`, rejecting `//`, `..`, whitespace, control chars, `?` traversal oddities, or non-path schemes), OR a valid `https://` URL (`new URL()` parseable with `protocol === 'https:'` and non-empty hostname).
    - `validateHttpsUrl`: accepts empty (when optional) or a valid `https://` URL (for live demos, repositories, and verified references).
    - `validateSlug`: enforces `/^[a-z0-9]+(?:-[a-z0-9]+)*$/` (lowercase ASCII kebab-case shared between EN and AR).
  - Whenever an image reference (`photoSrc` or `visuals[].src`) is populated, bilingual `alt { en, ar }` is required on publish (`bothIfAny` / `bothOnPublish`).
  - Render images with native `<img>` tags (`decoding="async"`, `loading="lazy"` below the fold, `aspect-video` or intrinsic container aspect ratio to prevent layout shifts `CLS ≤ 0.1`), never mirrored in RTL (`dir="ltr"` / no `scale-x-[-1]` on visuals).
- **Rationale**:
  - Honors Constitution IV (`No R2`: requires a card) and Q3 (both `/...` static assets and verified `https://` links), keeps Next.js from needing external image-proxy bindings or `remotePatterns` rebuilds for every new screenshot, and guarantees accessible alt text in both locales.
- **Alternatives considered**:
  - R2 object storage (rejected: requires payment method on file).
  - `next/image` with static-only `remotePatterns` (blocks Adham from adding a new `https://` image host from the dashboard without a code change/redeploy).

---

## 5. Next.js 16.5 `cacheComponents: true` with `/work` Filters & `/work/[slug]` 404 (FR-005, FR-009, Q4)

- **Decision**:
  - **Edge route allowlist (`src/proxy.ts`)**:
    - Expand `PUBLIC_PAGES` to `['/', '/work', '/about', '/services', '/resume', '/faq', '/privacy']`.
    - Allow single-segment case-study routes matching `/^\/work\/[a-z0-9]+(?:-[a-z0-9]+)*$/` through `proxy.ts` to `/[locale]/work/[slug]/page.tsx`. Any deeper `/work/a/b` or malformed slug still rewrites immediately to `/<locale>/page-not-found` with HTTP 404 + `x-portfolio-not-found: 1`.
  - **`/[locale]/work/page.tsx` (combinable category + skill filter without client JS)**:
    - Export `instant = false` and await `searchParams` directly in `WorkPage` (using cached `'use cache'` project and skill readers) without `<Suspense>` fallback streaming, so filtered HTML and query-preserving `LanguageSwitch` links render immediately with JavaScript disabled (avoiding React `$RC(...)` hidden chunks).
    - Parse `category` (`'client' | 'product' | 'open-source'`) and `skill` (slug) defensively; ignore unrecognized values cleanly rather than erroring.
    - Render category chips and skill chips as real `<a href>` links built by a pure URL helper (`buildWorkHref(locale, { category, skill })`) so filtering combines up to one category + one skill and works identically with JavaScript disabled.
    - Pass the normalized active `/work?...` path into `SiteHeader` / `LanguageSwitch` so switching between English and Arabic preserves active filters (`SC-004`).
  - **`/[locale]/work/[slug]/page.tsx` (dynamic slug + draft isolation + real 404)**:
    - Per `node_modules/next/dist/docs/app/api-reference/functions/not-found.md` and `incremental-static-regeneration-cache-components.md`: await `params` and the cached published-project lookup **outside** `<Suspense>` (since `partialPrefetching` is not enabled) so calling `notFound()` when a slug is unknown or `status === 'draft'` aborts pre-stream and returns **HTTP 404** with `[locale]/not-found.tsx` (plus `noindex`).
    - Implement `generateStaticParams` returning published project slugs (from D1 if available at build time, falling back gracefully to `[]` if D1 bindings are absent during local offline builds — verifying during CI build that empty `generateStaticParams` with `cacheComponents: true` builds cleanly, and verifying on the Workers preview that `/en/work/nonexistent` returns HTTP 404; if OpenNext 1.20.20 wraps dynamic `notFound()` in a 200 response on the Worker, mark with `not-found` status helper if needed).
- **Rationale**:
  - Aligns 100% with Next.js 16.5 `cacheComponents: true` semantics, ships zero client JS for filtering, prevents draft leaks, and maintains real HTTP 404 semantics.
- **Alternatives considered**:
  - Client-side JavaScript filter state (fails FR-003 no-JS and FR-005 shareable filtered URLs).
  - Reading `params` inside `<Suspense>` on `/work/[slug]` (would flush an HTTP 200 shell before `notFound()` runs).

---

## 6. Generalized Signed Revalidation & Cache-Tag Taxonomy (FR-019)

- **Decision**:
  - Extend `src/app/api/revalidate/route.ts` to accept either `{ tag: string }` (preserving full backward compatibility with Feature 001 tests/clients) or `{ tags: string[] }`, validated against a closed `ALLOWED_TAGS` allowlist:
    `site-settings`, `projects`, `skills`, `timeline`, `services`, `testimonials`, `faq`, `about-profile`, `privacy-policy`.
  - Extract reusable `src/hooks/revalidateContent.ts` (`makeRevalidateCollectionHooks(tags)` for `afterChange` + `afterDelete`, and `makeRevalidateGlobalHook(tags)` for `afterChange`), replacing the single-purpose hook body in `src/hooks/revalidateSiteSettings.ts`.
  - All public content readers (`src/lib/content/*.ts`) use `'use cache'`, `cacheTag(...)`, `cacheLife({ stale: 60, revalidate: 60, expire: 3600 })`, and `depth: 0` Payload Local API queries, wrapped in `*Safe` helpers (never caching thrown errors, mirroring `src/lib/settings.ts`).
- **Rationale**:
  - Reuses Feature 001's HMAC-SHA256 local-admin cache invalidation mechanism end-to-end: saves in the local dashboard immediately drop the live Worker's KV/D1 cache for only the affected tags, and a 60-second `cacheLife` acts as an automatic safety net.
- **Free-tier limits this feature depends on (Principle IV)**:

  | Service | Free Limit | Feature 002 Usage & Fallback |
  |---|---|---|
  | Cloudflare Workers Free | 100k req/day, 10 ms CPU/req, 128 MB | Public pages render RSC from OpenNext cache (< 10 ms CPU); dashboard runs in local-admin mode (`DASHBOARD_ENABLED=true`). |
  | Cloudflare D1 | 500 MB storage, 50 queries/invocation, 5M reads/day | Every public page uses ≤ 6 `depth: 0` cached queries. On temporary D1 outage, `*Safe` readers return `null`/safe empty state and never cache errors; cached HTML keeps serving. |
  | Cloudflare KV (OpenNext incremental cache) | 100k reads/day, 1k writes/day, 1 GB | Well within portfolio traffic; `cacheLife` 60 s caps stale lag if KV write fails. |
  | Cloudflare Durable Objects (SQLite queue) | 100k req/day, 13,000 GB-s/day | Handles tag revalidation queue cleanly within free tier. |

---

## 7. Zero Client JS Budget, RTL Logical CSS, Mixed-Direction Text & Print Resume (FR-003, FR-012, FR-022–FR-024)

- **Decision**:
  - **Zero new client components**: every Feature 002 route (`/work`, `/work/[slug]`, `/about`, `/services`, `/resume`, `/faq`, `/privacy`, and the expanded Home overview) and its UI components are pure Server Components. `CLIENT_NAMESPACES` in `src/app/(frontend)/[locale]/layout.tsx` remains `['unavailable']`.
  - **Navigation & Accessibility**:
    - `SiteHeader` renders a `<nav aria-label={...}>` with semantic links (`Home`, `Work`, `About`, `Services`, `Resume`, `FAQ`), `aria-current="page"` on the active route, `≥ 44px` interactive targets, visible focus rings, and wraps cleanly at 320 px.
    - `SiteFooter` adds the `Privacy` link alongside `ContactLinks`.
    - All layout classes use Tailwind CSS logical properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `border-s-*`), verified by `pnpm lint` (`scripts/check-logical-css.ts`).
  - **Mixed-direction text (FR-023)**: wrap inline Latin technical identifiers, version numbers, metrics (`4.1s -> 1.3s`), and `<pre dir="ltr"><code>` snippets with `<bdi>` / `dir="ltr"` inside Arabic RTL prose.
  - **Print-friendly Resume (FR-012)**: add `@media print` utility rules in `src/styles/globals.css` hiding site header navigation, language/lamp switches, and footer links, setting high-contrast ink-on-white print typography, and avoiding mid-entry page breaks (`break-inside: avoid`).
- **Rationale**:
  - Feature 001's Lighthouse mobile check showed TBT is sensitive to React runtime size; shipping zero extra client JS keeps LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1, and ensures 100% functionality with scripts disabled (`FR-003`).
- **Alternatives considered**:
  - Client-side tabs/accordions for FAQ or Work filters (unnecessary client JS; native `<details>`/`<summary>` or clean grouped headings + `<a href>` filters give accessible zero-JS behavior).

---

## 8. Idempotent Non-Destructive Seed Extension (FR-020, US5)

- **Decision**:
  - Add `content/seed/portfolio-content.json` and `src/seed/seed-content.ts`, invoked from `src/seed/run-seed.ts` after `SiteSettings` and `Users`.
  - Per collection/global, seed runs **only if empty**:
    - `about-profile`: created only if `heroHeadline.en` is empty (seeded with Adham's known positioning, bilingual hiring/client CTA labels, intro/values/languages baseline, no fake photo/CV paths).
    - `privacy-policy`: created only if `sections` is empty (baseline bilingual privacy disclosures covering strictly necessary preferences, planned contact form, and cookieless analytics).
    - `skill-groups` + `skills`: seeded only when `totalDocs === 0` (starter Frontend / Backend / Tooling groups & core stack skills).
    - `process-steps`: seeded only when `totalDocs === 0` (4 standard discovery → build → launch → handoff steps).
    - `projects`: if `totalDocs === 0`, seeds **one clearly-marked unpublished draft template** (`status: 'draft'`) so the schema is demonstrated in the dashboard while **0 unverified projects appear publicly**.
    - `testimonials`, `services`, `timeline-entries`, `faq-entries`: remain empty unless/until Adham enters real entries (or optionally starter FAQ/service structures stay `draft` if included — never `published` with unverified claims).
- **Rationale**:
  - Satisfies `FR-020` and Constitution VII (Honest & Authentic): fresh setups look coherent and editable immediately, re-running `pnpm seed` never overwrites Adham's edits, and nothing unverified ever leaks onto public pages.
