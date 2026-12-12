# Data Model: 002 Portfolio Content Model & Public Pages

**Branch**: `002-content-model` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

Extends the Payload CMS 3.95 + Cloudflare D1 schema from [../001-site-foundation/data-model.md](../001-site-foundation/data-model.md).

---

## 1. Shared Conventions

### 1.1 Access Control & Public Isolation
- Every collection and global uses `access: { read: verifiedOnly, create: verifiedOnly, update: verifiedOnly, delete: verifiedOnly }` (or `read/update` for globals) via `ownerVerified({ req })`. Unauthenticated REST requests are rejected (403) and `/api/**` returns 404 on the public Worker (`src/proxy.ts`).
- Public Next.js server components read data **only** through `'use cache'` functions using `payload.find(..., { depth: 0, overrideAccess: true })` / `findGlobal(...)` and **always filter collections by `status: { equals: 'published' }`**.

### 1.2 Draft vs. Published Lifecycle (`FR-018`)
- Every collection includes:
  - `status`: `select`, required, default `'draft'`, options:
    - `draft` (`Draft` / `مسودة`)
    - `published` (`Published` / `منشور`)
  - `sortOrder`: `number`, required, default `0` (ascending display order on public pages; tie-breaker `updatedAt` desc or `createdAt` desc).
- **Validation rule (`bilingualText`)**:
  - `required: 'both'` — always requires both `{ en, ar }` (used on site-wide globals `AboutProfile`, `PrivacyPolicy`).
  - `required: 'bothIfAny'` — optional, but if either locale is non-empty, both are required.
  - `required: 'bothOnPublish'` — allows saving a `draft` with empty or single-language text; **blocks setting `status: 'published'`** if either `en` or `ar` is empty, returning a bilingual field error naming the missing language.
  - `required: 'bothIfAnyOnPublish'` — allows partial text in `draft`; when `status === 'published'`, requires both `en` and `ar` if either side is filled.

### 1.3 Shared Field Validators (`src/fields/validators.ts`)
- `validateSlug`: required, lowercase ASCII kebab-case `/^[a-z0-9]+(?:-[a-z0-9]+)*$/`, trimmed + lowercased in `beforeValidate`.
- `validateHttpsUrl`: optional unless noted; if non-empty, must parse via `new URL()` with `protocol === 'https:'` and non-empty hostname.
- `validateAssetRef`: optional unless noted; accepts either:
  - A safe site-hosted relative path starting with a single `/` (e.g., `/images/work/proj-1.webp`, `/cv/adham-kishawi-en.pdf`), rejecting `//`, `..`, whitespace, or control characters, **OR**
  - A valid `https://` URL.
- **Image alt pairing (`FR-025`)**: whenever an image `src` is non-empty (on publish for collections, always for globals), its paired `alt { en, ar }` must have both languages filled.

### 1.4 Cache Revalidation Hooks (`FR-019`)
- Every collection registers `afterChange` and `afterDelete` hooks calling `revalidateContentTags(tags)`.
- Every global registers `afterChange` calling `revalidateContentTags(tags)`.
- Each save drops local Next.js cache (`revalidateTag(tag, { expire: 0 })`) and, when `PUBLIC_SITE_URL` + `REVALIDATE_SECRET` are set, sends one HMAC-signed POST to `/api/revalidate` with `{ tags }`.

---

## 2. Collections (8)

### 2.1 `skill-groups`
- **Cache tag**: `skills` · **Admin label**: `Skill Groups` / `مجموعات المهارات`
- **Fields**:
  - `slug`: `text`, unique, required (`validateSlug`)
  - `name`: `bilingualText` (`maxLength: 80`, `bothOnPublish`)
  - `sortOrder`: `number`, default `0`
  - `status`: `select` (`'draft' | 'published'`, default `'draft'`)

### 2.2 `skills`
- **Cache tag**: `skills` · **Admin label**: `Skills` / `المهارات`
- **Fields**:
  - `slug`: `text`, unique, required (`validateSlug`) — drives `/work?skill=<slug>` (`Q4`)
  - `name`: `bilingualText` (`maxLength: 60`, `bothOnPublish`)
  - `group`: `relationship` → `skill-groups`, required on publish (verified in hook/validate when `status === 'published'`)
  - `sortOrder`: `number`, default `0`
  - `status`: `select` (`'draft' | 'published'`, default `'draft'`)
- **Anti-pattern guard (`FR-016`)**: zero percentage, score, or proficiency bar fields.

### 2.3 `projects` (Projects & Case Studies)
- **Cache tag**: `projects` · **Admin label**: `Projects & Case Studies` / `المشاريع ودراسات الحالة`
- **Identity & Listing**:
  - `slug`: `text`, unique, required (`validateSlug`) — shared between `/en/work/<slug>` and `/ar/work/<slug>` (`FR-009`)
  - `category`: `select`, required (`client` | `product` | `open-source`)
  - `featured`: `checkbox`, default `false` (Home displays up to 3 featured published projects ordered by `sortOrder`)
  - `sortOrder`: `number`, default `0`
  - `status`: `select` (`'draft' | 'published'`, default `'draft'`)
  - `title`: `bilingualText` (`maxLength: 100`, `bothOnPublish`)
  - `summary`: `bilingualText` (`maxLength: 240`, `textarea: true`, `bothOnPublish`) — card summary on Home & Work
  - `outcomeHeadline`: `bilingualText` (`maxLength: 140`, `bothOnPublish`) — crisp one-line outcome shown on cards (`FR-004`, `FR-002`)
- **TL;DR Card (`FR-007` part 1 & `FR-008` NDA)**:
  - `isNda`: `checkbox`, default `false`
  - `clientOrContext`: `bilingualText` (`maxLength: 80`, `bothOnPublish`) — e.g., client name or anonymized label `"Confidential fintech client"` / `"عميل سري في مجال التكنولوجيا المالية"`
  - `year`: `text`, required on publish (`maxLength: 20`, e.g. `"2026"` or `"2025–2026"`)
  - `duration`: `bilingualText` (`maxLength: 60`, `bothOnPublish`) — e.g. `"6 weeks"` / `"٦ أسابيع"`
  - `role`: `bilingualText` (`maxLength: 80`, `bothOnPublish`)
  - `teamSize`: `bilingualText` (`maxLength: 60`, `bothOnPublish`)
  - `skills`: `relationship` → `skills`, `hasMany: true` (stack chips; clicking any skill links to `/work?skill=<slug>`)
  - `liveUrl`: `text`, optional (`validateHttpsUrl`; normally blank for NDA)
  - `repoUrl`: `text`, optional (`validateHttpsUrl`; normally blank for NDA)
  - `metrics`: `array`, `maxRows: 3`, optional (`FR-007` part 1, `Q1`):
    - `value`: `bilingualText` (`maxLength: 40`, `bothOnPublish` — e.g. `"4.1s → 1.3s"`)
    - `label`: `bilingualText` (`maxLength: 80`, `bothOnPublish` — e.g. `"Mobile LCP"`)
    - `source`: `bilingualText` (`maxLength: 80`, `bothIfAnyOnPublish` — source / timeframe)
- **Core Narrative (Required on Publish, `Q1`)**:
  - `contextProblem`: `bilingualText` (`maxLength: 2000`, `textarea: true`, `bothOnPublish`) — part 2
  - `roleAndAi`: `bilingualText` (`maxLength: 2000`, `textarea: true`, `bothOnPublish`) — part 3 (explicitly documents Adham's role + what AI tools did, Principle VII)
  - `outcome`: `bilingualText` (`maxLength: 2000`, `textarea: true`, `bothOnPublish`) — part 6 (qualitative proof and/or verified metrics explanation)
- **Optional Narrative & Visuals (Hidden cleanly when empty, `Q1`)**:
  - `decisions`: `array`, `maxRows: 4`, optional — part 4:
    - `decision`: `bilingualText` (`maxLength: 140`, `bothOnPublish`)
    - `alternatives`: `bilingualText` (`maxLength: 400`, `textarea: true`, `bothOnPublish`)
    - `rationale`: `bilingualText` (`maxLength: 500`, `textarea: true`, `bothOnPublish`)
  - `diagramSrc`: `text`, optional (`validateAssetRef`) — optional architecture/flow diagram inside part 4
  - `diagramAlt`: `bilingualText` (`maxLength: 160`, `bothIfAnyOnPublish` — required on publish if `diagramSrc` is set)
  - `hardPart`: `bilingualText` (`maxLength: 2000`, `textarea: true`, `bothIfAnyOnPublish`) — part 5
  - `hardPartSnippet`: `textarea`, optional (`maxLength: 2500`, language-neutral code/before-after excerpt rendered LTR)
  - `hardPartSnippetCaption`: `bilingualText` (`maxLength: 140`, `bothIfAnyOnPublish`)
  - `learnings`: `bilingualText` (`maxLength: 1500`, `textarea: true`, `bothIfAnyOnPublish`) — part 7
  - `visuals`: `array`, `maxRows: 6`, optional — part 8:
    - `kind`: `select` (`'image' | 'video'`, default `'image'`)
    - `layout`: `select` (`'standard' | 'mobile' | 'rtl-ltr'`, default `'standard'`)
    - `src`: `text`, required per row (`validateAssetRef`)
    - `alt`: `bilingualText` (`maxLength: 160`, `bothOnPublish` when row `kind === 'image'`)
    - `caption`: `bilingualText` (`maxLength: 220`, `bothIfAnyOnPublish`)

### 2.4 `timeline-entries` (Experience & Education)
- **Cache tag**: `timeline` · **Admin label**: `Experience & Education` / `الخبرة والتعليم`
- **Fields**:
  - `entryType`: `select`, required (`'experience' | 'education'`)
  - `organization`: `bilingualText` (`maxLength: 100`, `bothOnPublish`)
  - `title`: `bilingualText` (`maxLength: 100`, `bothOnPublish`) — role or degree
  - `timeframe`: `bilingualText` (`maxLength: 60`, `bothOnPublish`) — e.g. `"2024 – Present"` / `"٢٠٢٤ – الآن"`
  - `location`: `bilingualText` (`maxLength: 80`, `bothIfAnyOnPublish`)
  - `highlights`: `array`, `maxRows: 5`:
    - `text`: `bilingualText` (`maxLength: 220`, `bothOnPublish`)
  - `sortOrder`: `number`, default `0` (newest first)
  - `status`: `select` (`'draft' | 'published'`, default `'draft'`)

### 2.5 `services`
- **Cache tag**: `services` · **Admin label**: `Services` / `الخدمات`
- **Fields**:
  - `title`: `bilingualText` (`maxLength: 100`, `bothOnPublish`)
  - `idealFor`: `bilingualText` (`maxLength: 180`, `bothOnPublish`) — target audience/fit
  - `summary`: `bilingualText` (`maxLength: 500`, `textarea: true`, `bothOnPublish`)
  - `deliverables`: `array`, `maxRows: 6`:
    - `item`: `bilingualText` (`maxLength: 140`, `bothOnPublish`)
  - `startingPrice`: `bilingualText` (`maxLength: 60`, `bothIfAnyOnPublish`) — **Q2**: optional bilingual label (e.g., `"Starting at $500"` / `"يبدأ من ١٥٬٠٠٠ جنيه"`), hidden cleanly when blank
  - `timelineEstimate`: `bilingualText` (`maxLength: 60`, `bothIfAnyOnPublish`)
  - `featuredOnHome`: `checkbox`, default `true`
  - `sortOrder`: `number`, default `0`
  - `status`: `select` (`'draft' | 'published'`, default `'draft'`)

### 2.6 `process-steps`
- **Cache tag**: `services` · **Admin label**: `Process Steps` / `خطوات العمل`
- **Fields**:
  - `stepNumber`: `number`, required, min `1`
  - `title`: `bilingualText` (`maxLength: 80`, `bothOnPublish`)
  - `description`: `bilingualText` (`maxLength: 400`, `textarea: true`, `bothOnPublish`)
  - `sortOrder`: `number`, default `0`
  - `status`: `select` (`'draft' | 'published'`, default `'draft'`)

### 2.7 `testimonials`
- **Cache tag**: `testimonials` · **Admin label**: `Testimonials` / `آراء العملاء`
- **Fields**:
  - `authorName`: `bilingualText` (`maxLength: 80`, `bothOnPublish`)
  - `authorRole`: `bilingualText` (`maxLength: 100`, `bothOnPublish`)
  - `companyOrContext`: `bilingualText` (`maxLength: 100`, `bothIfAnyOnPublish`)
  - `quote`: `bilingualText` (`maxLength: 600`, `textarea: true`, `bothOnPublish`)
  - `resultHighlight`: `bilingualText` (`maxLength: 120`, `bothIfAnyOnPublish`)
  - `relatedProject`: `relationship` → `projects`, optional
  - `sortOrder`: `number`, default `0`
  - `status`: `select` (`'draft' | 'published'`, default `'draft'`)
- **Honesty invariant (`FR-021`)**: public readers return testimonials **only when `count >= 2` published entries exist**; otherwise `[]`.

### 2.8 `faq-entries`
- **Cache tag**: `faq` · **Admin label**: `FAQ Entries` / `الأسئلة الشائعة`
- **Fields**:
  - `topic`: `select`, required (`'hiring' | 'freelance' | 'pricing' | 'technical' | 'general'`)
  - `question`: `bilingualText` (`maxLength: 180`, `bothOnPublish`)
  - `answer`: `bilingualText` (`maxLength: 1500`, `textarea: true`, `bothOnPublish`)
  - `aliases`: `array`, `maxRows: 10`, optional — alternative English/Arabic/Franco-Arabic phrasings stored for Feature 008 "Ask me" search (`FR-013`):
    - `phrase`: `text`, required per row (`maxLength: 140`)
  - `featuredOnServices`: `checkbox`, default `false`
  - `sortOrder`: `number`, default `0`
  - `status`: `select` (`'draft' | 'published'`, default `'draft'`)

---

## 3. Globals (2)

### 3.1 `about-profile`
- **Cache tag**: `about-profile` · **Admin label**: `About & Resume Profile` / `الملف الشخصي والسيرة الذاتية`
- **Fields**:
  - `heroHeadline`: `bilingualText` (`maxLength: 140`, `both`) — positioning headline on Home
  - `primaryCtaHiring`: `bilingualText` (`maxLength: 50`, `both`) — e.g. `"For hiring teams"` / `"لشركات التوظيف"`
  - `primaryCtaClient`: `bilingualText` (`maxLength: 50`, `both`) — e.g. `"Start a project"` / `"ابدأ مشروعك"`
  - `story`: `bilingualText` (`maxLength: 2500`, `textarea: true`, `both`)
  - `photoSrc`: `text`, optional (`validateAssetRef`) — Adham's real public photo (`/images/...` or `https://...`)
  - `photoAlt`: `bilingualText` (`maxLength: 160`, `bothIfAny` — required whenever `photoSrc` is set)
  - `values`: `array`, `maxRows: 6`:
    - `title`: `bilingualText` (`maxLength: 80`, `both`)
    - `description`: `bilingualText` (`maxLength: 240`, `textarea: true`, `both`)
  - `spokenLanguages`: `array`, `maxRows: 4`:
    - `language`: `bilingualText` (`maxLength: 50`, `both`)
    - `level`: `bilingualText` (`maxLength: 50`, `both`)
  - `resumeSummary`: `bilingualText` (`maxLength: 600`, `textarea: true`, `both`)
  - `cvPdfEn`: `text`, optional (`validateAssetRef`)
  - `cvPdfAr`: `text`, optional (`validateAssetRef`)

### 3.2 `privacy-policy`
- **Cache tag**: `privacy-policy` · **Admin label**: `Privacy Policy` / `سياسة الخصوصية`
- **Fields**:
  - `lastUpdated`: `text`, required (`maxLength: 20`, `YYYY-MM-DD`)
  - `intro`: `bilingualText` (`maxLength: 600`, `textarea: true`, `both`)
  - `sections`: `array`, `minRows: 1`, `maxRows: 10`:
    - `heading`: `bilingualText` (`maxLength: 100`, `both`)
    - `body`: `bilingualText` (`maxLength: 2000`, `textarea: true`, `both`)

---

## 4. Reuse of Feature 001 `SiteSettings`

No schema changes to `SiteSettings`. Public pages continue reading `getPublicSettingsSafe(locale)` for:
- `owner.name`, `owner.role`, `owner.intro`
- `contact.email`, `contact.phone`, `contact.whatsappUrl`
- `social` (`linkedin`, `github`, `facebook`, `instagram`)
- `availability.status`, `availability.note` (displayed on Home badge, Services CTA, and About/Contact bands)
- `activeSeason`

---

## 5. Derived Public Rules & D1 Query Budget

- **Featured Projects on Home**: top 3 published projects where `featured === true`, ordered by `sortOrder` asc.
- **Next / Previous Case Study (`FR-007` part 9)**: computed across the ordered list of all published projects (`sortOrder` asc); returns `prev` and `next` (null at ends or when only 1 project exists).
- **Testimonials Gate (`FR-021`)**: if fewer than 2 published testimonials exist, public queries return `[]`, omitting the testimonials section everywhere.
- **Home Empty Bands (`Q5`)**: Home omits any optional band (featured projects, services strip, testimonials, skills summary) with zero eligible published items.
- **Dedicated Page Empty States (`Q5`)**: `/work`, `/services`, `/faq`, and `/resume` (when timeline + skills are empty) render an honest localized notice ("Content is being prepared") plus direct links to GitHub (when configured in `SiteSettings`) and active contact channels.
- **D1 Queries per Request (budget ≤ 50)**:
  - Cached functions run `depth: 0` queries and join `skills` / `skill-groups` / `projects` in memory:
    - Home: ≤ 7 queries (`projects`, `services`, `testimonials`, `skill-groups`, `skills` + cached `about-profile` & `site-settings`).
    - Work / Case Study: ≤ 3 queries (`projects`, `skill-groups`, `skills`).
    - About / Resume: ≤ 3 queries (`timeline-entries`, `skill-groups`, `skills` + cached `about-profile`).
    - Services: ≤ 3 queries (`services`, `process-steps`, `faq-entries`).
    - FAQ / Privacy: 1 query each.

---

## 6. Seed Data (`content/seed/portfolio-content.json`)

- Executed by `runSeed` (`pnpm seed` / `pnpm seed:remote`), guarded per record type:
  - `about-profile`: seeded only if `heroHeadline.en` is empty.
  - `privacy-policy`: seeded only if `sections` is empty.
  - `skill-groups` & `skills`: seeded only if `skill-groups` count is `0`.
  - `process-steps`: seeded only if `process-steps` count is `0`.
  - `projects`: if `projects` count is `0`, seeds **one clearly-marked `status: 'draft'` case-study template** so the dashboard has a concrete structure example while 0 unverified projects appear publicly (`FR-020`, Principle VII).
  - Never overwrites or updates existing records on re-run.
