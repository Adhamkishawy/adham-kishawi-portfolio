---

description: "Task list for 002 Portfolio Content Model & Public Pages"
---

# Tasks: Portfolio Content Model & Public Pages

**Input**: Design documents from `specs/002-content-model/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Required. The constitution's quality gates require unit tests for pure logic, integration tests on isolated Miniflare D1, Playwright checks in EN (LTR) and AR (RTL), mobile (360 px), reduced motion, and no-JS mode, an automated `axe` scan, Lighthouse CI mobile CWV checks, and a locale-parity check. Write tests first in each story and confirm they fail before implementing.

**Organization**: Tasks are grouped by user story so each story can be built and verified independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to (`US1`–`US5`; omitted in Setup, Foundational, and Polish phases)
- Exact file paths follow [plan.md](plan.md#source-code-repository-root)
- `[data-model.md](data-model.md) Entity.field` cites the canonical field definition without repeating unchanged constraint prose

**Rules for every task**: zero user-facing strings in one locale only (Principle II); CSS logical properties only (`pnpm lint`); zero client JS added on public pages; never push or deploy without Adham's explicit approval.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm Feature 001 baseline health and prepare bilingual message catalogs and print CSS rules.

- [X] T001 Verify Feature 001 baseline checks (`pnpm typecheck`, `pnpm lint`, `pnpm check:parity`, `pnpm test:unit`) pass on branch `002-content-model` before making changes
- [X] T002 [P] Add Feature 002 UI copy namespaces (`nav`, `work`, `caseStudy`, `about`, `services`, `resume`, `faq`, `privacy`, `emptyStates`, `home` additions) with Egyptian Arabic tone for conversational copy and clear Arabic for UI labels in `messages/en.json` and `messages/ar.json`
- [X] T003 [P] Add `@media print` rules for `/resume` (hide header nav, switches, and footer; print contrast and `break-inside: avoid` using CSS logical properties only) in `src/styles/globals.css`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core fields, validators, signed tag revalidation, Payload collections & globals, D1 migration, proxy allowlist, shared header/footer nav, and metadata helpers that MUST complete before user stories.

**⚠️ CRITICAL**: No user story work begins until Phase 2 is complete.

- [X] T004 [P] Write unit tests for publish-gated bilingual validation (`bothOnPublish`, `bothIfAnyOnPublish`) in `tests/unit/bilingual-text.test.ts`
- [X] T005 [P] Write unit tests for `validateSlug`, `validateAssetRef`, and `validateHttpsUrl` in `tests/unit/content-validators.test.ts`
- [X] T006 Extend `src/fields/bilingualText.ts` to support `required: 'bothOnPublish' | 'bothIfAnyOnPublish'` checking `data?.status === 'published'` and naming the missing locale in EN/AR per `data-model.md` §1.2
- [X] T007 Extend `src/fields/validators.ts` with `validateSlug`, `validateAssetRef`, `validateHttpsUrl`, and publish-aware required/paired-alt validators per `data-model.md` §1.3
- [X] T008 Extract reusable HMAC-signed cache-tag invalidation helpers (`revalidateContentTags`, `makeRevalidateCollectionHooks`, `makeRevalidateGlobalHook`) in `src/hooks/revalidateContent.ts` and refactor `src/hooks/revalidateSiteSettings.ts` to delegate to it
- [X] T009 Generalize `src/app/api/revalidate/route.ts` to accept `{ tag }` or `{ tags: string[] }` validated against `ALLOWED_TAGS` per `contracts/routes.md` §6, and expand `tests/int/revalidate.int.spec.ts` for multi-tag and 401 unknown-tag cases
- [X] T010 [P] Create `src/collections/SkillGroups.ts` with `verifiedOnly` access, `skills` revalidation hooks, and fields per `data-model.md`: `SkillGroups.slug`, `SkillGroups.name`, `SkillGroups.sortOrder`, `SkillGroups.status`
- [X] T011 [P] Create `src/collections/Skills.ts` with `verifiedOnly` access, `skills` revalidation hooks, zero percentage fields, and fields per `data-model.md`: `Skills.slug`, `Skills.name`, `Skills.group`, `Skills.sortOrder`, `Skills.status`
- [X] T012 [P] Create `src/collections/Projects.ts` with `verifiedOnly` access, `projects` revalidation hooks, and all fields per `data-model.md`: `Projects.slug`, `Projects.category`, `Projects.featured`, `Projects.sortOrder`, `Projects.status`, `Projects.title`, `Projects.summary`, `Projects.outcomeHeadline`, `Projects.isNda`, `Projects.clientOrContext`, `Projects.year`, `Projects.duration`, `Projects.role`, `Projects.teamSize`, `Projects.skills`, `Projects.liveUrl`, `Projects.repoUrl`, `Projects.metrics`, `Projects.metrics.value`, `Projects.metrics.label`, `Projects.metrics.source`, `Projects.contextProblem`, `Projects.roleAndAi`, `Projects.outcome`, `Projects.decisions`, `Projects.decisions.decision`, `Projects.decisions.alternatives`, `Projects.decisions.rationale`, `Projects.diagramSrc`, `Projects.diagramAlt`, `Projects.hardPart`, `Projects.hardPartSnippet`, `Projects.hardPartSnippetCaption`, `Projects.learnings`, `Projects.visuals`, `Projects.visuals.kind`, `Projects.visuals.layout`, `Projects.visuals.src`, `Projects.visuals.alt`, `Projects.visuals.caption`
- [X] T013 [P] Create `src/collections/TimelineEntries.ts` with `verifiedOnly` access, `timeline` revalidation hooks, bilingual `sortOrder` help text (`0 = newest / top of timeline`), and all fields per `data-model.md`: `TimelineEntries.entryType`, `TimelineEntries.organization`, `TimelineEntries.title`, `TimelineEntries.timeframe`, `TimelineEntries.location`, `TimelineEntries.highlights`, `TimelineEntries.highlights.text`, `TimelineEntries.sortOrder`, `TimelineEntries.status`
- [X] T014 [P] Create `src/collections/Services.ts` with `verifiedOnly` access, `services` revalidation hooks, and all fields per `data-model.md`: `Services.title`, `Services.idealFor`, `Services.summary`, `Services.deliverables`, `Services.deliverables.item`, `Services.startingPrice`, `Services.timelineEstimate`, `Services.featuredOnHome`, `Services.sortOrder`, `Services.status`
- [X] T015 [P] Create `src/collections/ProcessSteps.ts` with `verifiedOnly` access, `services` revalidation hooks, and all fields per `data-model.md`: `ProcessSteps.stepNumber`, `ProcessSteps.title`, `ProcessSteps.description`, `ProcessSteps.sortOrder`, `ProcessSteps.status`
- [X] T016 [P] Create `src/collections/Testimonials.ts` with `verifiedOnly` access, `testimonials` revalidation hooks, and all fields per `data-model.md`: `Testimonials.authorName`, `Testimonials.authorRole`, `Testimonials.companyOrContext`, `Testimonials.quote`, `Testimonials.resultHighlight`, `Testimonials.relatedProject`, `Testimonials.sortOrder`, `Testimonials.status`
- [X] T017 [P] Create `src/collections/FaqEntries.ts` with `verifiedOnly` access, `faq` revalidation hooks, and all fields per `data-model.md`: `FaqEntries.topic`, `FaqEntries.question`, `FaqEntries.answer`, `FaqEntries.aliases`, `FaqEntries.aliases.phrase`, `FaqEntries.featuredOnServices`, `FaqEntries.sortOrder`, `FaqEntries.status`
- [X] T018 [P] Create `src/globals/AboutProfile.ts` with `verifiedOnly` access, `about-profile` revalidation hook, and all fields per `data-model.md`: `AboutProfile.heroHeadline`, `AboutProfile.primaryCtaHiring`, `AboutProfile.primaryCtaClient`, `AboutProfile.story`, `AboutProfile.photoSrc`, `AboutProfile.photoAlt`, `AboutProfile.values`, `AboutProfile.values.title`, `AboutProfile.values.description`, `AboutProfile.spokenLanguages`, `AboutProfile.spokenLanguages.language`, `AboutProfile.spokenLanguages.level`, `AboutProfile.resumeSummary`, `AboutProfile.cvPdfEn`, `AboutProfile.cvPdfAr`
- [X] T019 [P] Create `src/globals/PrivacyPolicy.ts` with `verifiedOnly` access, `privacy-policy` revalidation hook, and all fields per `data-model.md`: `PrivacyPolicy.lastUpdated`, `PrivacyPolicy.intro`, `PrivacyPolicy.sections`, `PrivacyPolicy.sections.heading`, `PrivacyPolicy.sections.body`
- [X] T020 Register all 8 collections and 2 globals in `src/payload.config.ts`, generate the D1 migration with `pnpm payload migrate:create` into `src/migrations/`, apply it with `pnpm payload migrate`, and regenerate `src/payload-types.ts` via `pnpm generate:types`
- [X] T021 [P] Create shared cached server-side content helpers (`CONTENT_CACHE_LIFE`, locale text extraction, blank-line paragraph splitter, `sortOrder` comparator, once-per-outage `*Safe` error wrapper) in `src/lib/content/shared.ts` and write unit tests for `*Safe` outage fallback in `tests/unit/content-shared.test.ts`
- [X] T022 [P] Write unit tests for route matching in `tests/unit/proxy-routes.test.ts` and update `PUBLIC_PAGES` + single-segment `/work/<slug>` allowlist in `src/proxy.ts` per `contracts/routes.md` §2
- [X] T023 [P] Create shared localized metadata helper (`canonical`, `hreflang` alternates, `SITE_INDEXABLE` robots flag) in `src/lib/metadata.ts` per `contracts/routes.md` §5
- [X] T024 Update `src/components/SiteHeader.tsx` to render primary `<nav>` links (Home, Work, About, Services, Resume, FAQ) with `aria-current="page"`, ≥ 44 px targets, logical CSS, and active `path` (preserving query string) passed to `LanguageSwitch` per `contracts/routes.md` §3
- [X] T025 [P] Update `src/components/SiteFooter.tsx` to render the localized Privacy link (`/privacy`) alongside `ContactLinks` per `contracts/routes.md` §3

**Checkpoint**: Foundation ready — all collections, globals, migrations, validators, revalidation hooks, proxy allowlist, and shared navigation are in place. User stories can begin.

---

## Phase 3: User Story 1 - Visitor browses projects and reads a case study (Priority: P1) 🎯 MVP

**Goal**: Deliver the expanded Home overview (positioning, availability badge, two primary CTAs, intent anchor navigation, up to 3 featured case studies, grouped skills summary, contact band), filterable Work index (`/work?category=...&skill=...`), and 9-part Case Study detail page (`/work/[slug]`) in EN (LTR) and AR (RTL) with zero client JS.

**Independent Test**: Publish three bilingual featured projects and linked skills; open `/en` and `/ar` Home overview, navigate to `/work`, combine category + skill filters with JavaScript disabled, switch language preserving active filters, open a Case Study, switch language on `/work/[slug]`, and verify draft/unknown slugs return HTTP 404.

### Tests for User Story 1 ⚠️

> **Write these tests FIRST and verify they FAIL before implementing US1.**

- [X] T026 [P] [US1] Write unit tests for `parseWorkFilters` and `buildWorkHref` (canonical param order, single category + single skill, toggle-off, invalid params) in `tests/unit/work-filters.test.ts`
- [X] T027 [P] [US1] Write unit tests for project/skill mappers (featured cap of 3, next/prev case-study links, optional section omission, `PublicProjectCard` and `PublicCaseStudy` contract) in `tests/unit/projects-mapper.test.ts`
- [X] T028 [P] [US1] Write Playwright E2E tests for Home overview, `/work` combinable category + skill filters with and without JS, language switch preserving active filters and case-study slug, 9-part Case Study layout, skill-link navigation to `/work?skill=<slug>`, and non-mirrored visuals + mixed-direction `<bdi>`/`dir="ltr"` in `tests/e2e/us1-work-case-study.spec.ts`

### Implementation for User Story 1

- [X] T029 [P] [US1] Create pure Work filter parser and URL builder (`parseWorkFilters`, `buildWorkHref`, `buildWorkSearchQuery`) in `src/lib/work-filters.ts` per `contracts/routes.md` §4
- [X] T030 [P] [US1] Create cached published skill readers (`getPublishedSkillGroups`, `getPublishedSkills` + `*Safe`) in `src/lib/content/skills.ts` per `contracts/public-content.md`
- [X] T031 [US1] Create cached published project readers (`getPublishedProjects`, `getFeaturedProjects`, `getPublishedProjectBySlug`, `getPublishedProjectSlugs` + `*Safe`, `depth: 0` + in-memory skill join) in `src/lib/content/projects.ts` per `contracts/public-content.md` (depends on T030)
- [X] T032 [P] [US1] Create cached About & Resume profile reader (`getPublicAboutProfile` + `*Safe`) in `src/lib/content/about.ts` per `contracts/public-content.md`
- [X] T033 [P] [US1] Create `src/components/portfolio/Paragraphs.tsx` and `src/components/portfolio/BidiText.tsx` (`<bdi>` / `dir="ltr"` for mixed-direction metrics and snippets)
- [X] T034 [P] [US1] Create `src/components/portfolio/AvailabilityBadge.tsx` and `src/components/portfolio/SkillBadgeList.tsx` (grouped skill links to `/work?skill=<slug>`, zero percentage bars)
- [X] T035 [P] [US1] Create `src/components/portfolio/ProjectCard.tsx` and `src/components/portfolio/WorkFilterBar.tsx` (shareable `<a href>` category + skill filters, zero client JS)
- [X] T036 [P] [US1] Create `src/components/portfolio/CaseStudyView.tsx` implementing the fixed 9-part skimmable template (required core sections + optional decisions/diagram/hard-part/learnings/visuals hidden cleanly when empty, non-mirrored images, `<pre dir="ltr"><code>`, next/prev links + CTA)
- [X] T037 [US1] Expand Home overview in `src/app/(frontend)/[locale]/page.tsx` with positioning headline, availability badge, 2 primary CTAs, plain intent anchor links, up to 3 featured case studies, grouped skills summary, and closing contact band (reserving clean conditional slots for Services in US2 and Testimonials in US4)
- [X] T038 [US1] Create filterable Work index page (`generateMetadata`, prerendered shell + `<Suspense>` reading `searchParams`, `SiteHeader` receiving active query path for `LanguageSwitch`, empty-filter reset prompt) in `src/app/(frontend)/[locale]/work/page.tsx`
- [X] T039 [US1] Create Case Study detail page (pre-stream `params` + `getPublishedProjectBySlug`, `notFound()` for draft/unknown slugs, `generateMetadata`, `generateStaticParams`, `CaseStudyView`, `LanguageSwitch` path `/work/<slug>`) in `src/app/(frontend)/[locale]/work/[slug]/page.tsx`
- [X] T040 [US1] Run US1 unit and Playwright tests (`pnpm test:unit`, `tests/e2e/us1-work-case-study.spec.ts`) and verify passing on both EN and AR

**Checkpoint**: User Story 1 (MVP) is complete and independently testable — visitors can skim Home, filter Work with or without JS, read 9-part Case Studies, and switch languages seamlessly.

---

## Phase 4: User Story 2 - Visitor evaluates background, services, resume, FAQ, and privacy (Priority: P1)

**Goal**: Deliver About (`/about`), Services (`/services`), print-friendly Resume (`/resume` using shared timeline/skills + optional EN/AR CV PDF downloads), topic-grouped FAQ (`/faq`), Privacy (`/privacy`), the Home Services summary strip, and complete `sitemap.ts` entries in EN (LTR) and AR (RTL).

**Independent Test**: Publish timeline, services, process steps, FAQs, profile, and privacy policy; navigate across all routes via Header/Footer in EN and AR, verify optional bilingual service pricing, verify Resume print layout hides chrome and links skills to `/work?skill=<slug>`, and verify language switching preserves every route.

### Tests for User Story 2 ⚠️

> **Write these tests FIRST and verify they FAIL before implementing US2.**

- [X] T041 [P] [US2] Write unit tests for `timeline`, `services` (including optional `startingPrice` omission), `process-steps`, `faq` topic grouping, and `privacy-policy` mappers in `tests/unit/content-mappers.test.ts`
- [X] T042 [P] [US2] Write Playwright E2E tests covering Header/Footer links, `/about`, `/services`, `/resume` (shared records, optional EN/AR CV PDFs, print media styles, skill links), `/faq`, `/privacy`, and EN/AR language switching across all 7 routes in `tests/e2e/us2-pages.spec.ts`

### Implementation for User Story 2

- [X] T043 [P] [US2] Create cached timeline reader (`getPublishedTimeline` + `*Safe`) in `src/lib/content/timeline.ts` per `contracts/public-content.md`
- [X] T044 [P] [US2] Create cached services and process-steps reader (`getPublishedServices`, `getPublishedProcessSteps` + `*Safe`) in `src/lib/content/services.ts` per `contracts/public-content.md`
- [X] T045 [P] [US2] Create cached FAQ reader (`getPublishedFaqGroups`, `getServicesFaqEntries` + `*Safe`) in `src/lib/content/faq.ts` per `contracts/public-content.md`
- [X] T046 [P] [US2] Create cached Privacy Policy reader (`getPublicPrivacyPolicy` + `*Safe`) in `src/lib/content/privacy.ts` per `contracts/public-content.md`
- [X] T047 [P] [US2] Create `src/components/portfolio/TimelineList.tsx`, `src/components/portfolio/ServiceCard.tsx`, `src/components/portfolio/ProcessList.tsx`, and `src/components/portfolio/FaqList.tsx`
- [X] T048 [US2] Wire the Services summary strip (from `getPublishedServicesSafe`) into `src/app/(frontend)/[locale]/page.tsx`
- [X] T049 [P] [US2] Create About page (story, optional non-mirrored real photo with alt, working values, spoken languages, compact experience timeline, education) in `src/app/(frontend)/[locale]/about/page.tsx`
- [X] T050 [P] [US2] Create Services page (published service offers with optional bilingual `startingPrice`, numbered process steps, service-featured FAQs, contact CTA) in `src/app/(frontend)/[locale]/services/page.tsx`
- [X] T051 [P] [US2] Create print-friendly Resume page (shared profile, experience, education, clickable grouped skills, optional EN/AR ATS PDF download links) in `src/app/(frontend)/[locale]/resume/page.tsx`
- [X] T052 [P] [US2] Create FAQ page (published entries grouped by topic) in `src/app/(frontend)/[locale]/faq/page.tsx`
- [X] T053 [P] [US2] Create Privacy page (last-updated date and bilingual privacy disclosures) in `src/app/(frontend)/[locale]/privacy/page.tsx`
- [X] T054 [US2] Update `src/app/sitemap.ts` to output all 7 static localized routes and all published `/work/<slug>` routes with `hreflang` alternates when `SITE_INDEXABLE=true` and `CANONICAL_HOST` are set per `contracts/routes.md` §5, and run `tests/unit/content-mappers.test.ts` + `tests/e2e/us2-pages.spec.ts`

**Checkpoint**: All 7 static routes and `/work/[slug]` are live in EN and AR with full Header/Footer navigation and zero client JS.

---

## Phase 5: User Story 3 - Adham creates, edits, orders, and publishes all content from the private dashboard (Priority: P1)

**Goal**: Ensure Adham can create, edit, reorder, save incomplete drafts, enforce bilingual + asset + alt-text validation on publish, and trigger immediate signed cache revalidation from `/admin` in both English and Arabic.

**Independent Test**: Run isolated admin integration and Playwright E2E tests: save an English-only draft project (stays 404 publicly), attempt publish without Arabic (blocked naming Arabic), complete Arabic and publish (appears live in both languages within 1 minute), and confirm unauthenticated REST reads/writes are rejected.

### Tests for User Story 3 ⚠️

> **Write these tests FIRST and verify they FAIL before finalizing US3.**

- [X] T055 [P] [US3] Write integration tests covering draft partial save vs. publish bilingual blocking, invalid URL/asset/slug rejection, missing paired image alt rejection, `verifiedOnly` REST 403 enforcement, and tag revalidation hooks across all 8 collections and 2 globals in `tests/int/content-publish-gate.int.spec.ts`
- [X] T056 [P] [US3] Write Admin E2E test (isolated fake owner on port 3101) exercising draft save → public 404 → blocked publish error naming Arabic → complete publish → live update + `sortOrder`/`featured` ordering on `/en/work` and `/ar/work/<slug>` in `tests/e2e/admin/us3-content-dashboard.spec.ts`

### Implementation for User Story 3

- [X] T057 [US3] Tighten cross-field publish hooks and admin UX (`useAsTitle`, `defaultColumns`, bilingual field descriptions including `TimelineEntries.sortOrder` newest-first guidance, `Skills.group` required on publish, paired alt checks on `Projects.diagramAlt`, `Projects.visuals.alt`, `AboutProfile.photoAlt`, and `Projects.liveUrl`/`Projects.repoUrl` validation) across `src/collections/*.ts` and `src/globals/*.ts`
- [X] T058 [US3] Regenerate admin import map if needed (`pnpm generate:importmap`), verify `/admin` renders all 8 collections and 2 globals in EN and AR RTL, and verify `tests/int/content-publish-gate.int.spec.ts` + `tests/e2e/admin/us3-content-dashboard.spec.ts` pass

**Checkpoint**: Complete dashboard authoring lifecycle (draft → bilingual publish gate → signed revalidation) is verified end-to-end.

---

## Phase 6: User Story 4 - Honest handling of real, sparse, or NDA content (Priority: P2)

**Goal**: Enforce authentic rendering with zero fabricated data: hide testimonials whenever `< 2` real entries are published, support NDA anonymization and omitted optional fields cleanly, omit empty Home bands, and render honest bilingual empty states with GitHub/contact links on empty dedicated pages.

**Independent Test**: Verify 0 or 1 published testimonial hides the Home testimonials section while 2+ reveals it; verify NDA case study without live/repo URLs or optional sections renders cleanly; verify 0-entry collections omit Home bands and render honest empty notices on `/work`, `/services`, `/faq`, and `/resume`.

### Tests for User Story 4 ⚠️

> **Write these tests FIRST and verify they FAIL before implementing US4.**

- [X] T059 [P] [US4] Write unit tests for honesty rules (`< 2` vs `>= 2` testimonials threshold, NDA project redaction, missing CV links omission, empty Home band omission) in `tests/unit/honesty-rules.test.ts`
- [X] T060 [P] [US4] Write Playwright E2E tests for 0/1 vs. ≥ 2 testimonials, NDA case study rendering, empty Work filter reset state, empty dedicated page notices with GitHub/contact links, and HTTP 404 on draft/unknown `/work/<slug>` in `tests/e2e/us4-honesty-empty-states.spec.ts`

### Implementation for User Story 4

- [X] T061 [US4] Create cached testimonials reader enforcing the `>= 2` published threshold and optional published `relatedProject` join in `src/lib/content/testimonials.ts` per `contracts/public-content.md`
- [X] T062 [P] [US4] Create `src/components/portfolio/TestimonialStrip.tsx` and `src/components/portfolio/EmptyCollectionNotice.tsx` (bilingual notice + GitHub and contact links)
- [X] T063 [US4] Wire conditional `TestimonialStrip` and empty-band omission into `src/app/(frontend)/[locale]/page.tsx`, and wire `EmptyCollectionNotice` into `src/app/(frontend)/[locale]/work/page.tsx`, `src/app/(frontend)/[locale]/services/page.tsx`, `src/app/(frontend)/[locale]/faq/page.tsx`, and `src/app/(frontend)/[locale]/resume/page.tsx`
- [X] T064 [US4] Run `tests/unit/honesty-rules.test.ts` and `tests/e2e/us4-honesty-empty-states.spec.ts` and verify all scenarios pass

**Checkpoint**: Sparse, NDA, and empty-collection states behave honestly with zero fabricated data or broken controls.

---

## Phase 7: User Story 5 - Repeatable initial content setup that never overwrites edits (Priority: P2)

**Goal**: Provide idempotent baseline seeding (`pnpm seed` / `pnpm seed:remote`) for structural bilingual records (`about-profile`, `privacy-policy`, starter `skill-groups` + `skills`, `process-steps`) and a clearly-marked **draft** template case study (`status: 'draft'`), never overwriting existing dashboard edits.

**Independent Test**: Run `runSeed` on an empty Miniflare D1 database and verify baseline structural records exist while 0 unverified projects appear publicly; edit records in the database, re-run `runSeed`, and verify all edits remain intact.

### Tests for User Story 5 ⚠️

> **Write this test FIRST and verify it FAILS before implementing US5.**

- [X] T065 [P] [US5] Write integration test verifying fresh baseline seed creation (including `status: 'draft'` template project staying hidden publicly) and non-destructive re-run preservation of edited records in `tests/int/seed-content.int.spec.ts`

### Implementation for User Story 5

- [X] T066 [P] [US5] Create `content/seed/portfolio-content.json` with baseline bilingual `about-profile`, `privacy-policy`, starter `skill-groups` + `skills`, `process-steps`, and 1 `status: 'draft'` template project per `data-model.md` §6
- [X] T067 [US5] Create idempotent non-destructive `seedContent` helper (`context: { skipRevalidate: true }`, checking empty state per entity before writing) in `src/seed/seed-content.ts`
- [X] T068 [US5] Integrate `seedContent` into `src/seed/run-seed.ts` and `src/seed/seed.ts` (logging only `created` / `kept` status per entity), and verify `tests/int/seed-content.int.spec.ts` + `tests/int/seed.int.spec.ts` pass

**Checkpoint**: Fresh environment seeding and repeat runs are idempotent and preserve all owner edits.

---

## Phase 8: Polish & Cross-Cutting Quality Gates

**Purpose**: Verify WCAG 2.2 AA accessibility, responsive layouts (320–1920 px), preview `noindex` + HTTP 404 behavior, mobile Core Web Vitals budgets, and CI/preview readiness.

- [X] T069 [P] Expand `tests/e2e/a11y.spec.ts` to scan all 7 static routes and a published Case Study in EN/AR and Daylight/Lamp-on with `@axe-core/playwright` (0 serious/critical issues)
- [X] T070 [P] Expand `tests/e2e/layout.spec.ts` to assert zero horizontal overflow or overlap across 320/768/1280/1920 px viewports in EN and AR across all Feature 002 routes
- [X] T071 [P] Expand `tests/e2e/preview-noindex.spec.ts` to verify `X-Robots-Tag: noindex, nofollow`, robots meta, and real HTTP 404 on `/en/work/nonexistent` and `/ar/work/nonexistent`
- [X] T072 [P] Update `lighthouserc.json` to include representative Feature 002 routes (`/en/work`, `/ar/work`, `/en/about`, `/en/services`, `/en/resume`) within CWV budgets
- [X] T073 Run full local quality gate suite (`pnpm typecheck`, `pnpm lint`, `pnpm check:parity`, `pnpm test:unit`, `pnpm test:int`, `pnpm test:e2e`) per `quickstart.md` §3
- [X] T074 Run manual CI build check (`gh workflow run cloudflare.yml -f action=build` targeting `002-content-model`); only after Adham's explicit approval, run preview deploy + remote D1 migration + `pnpm seed:remote` + preview E2E (`E2E_BASE_URL`) and Lighthouse CI verification
- [X] T075 Update `AGENTS.md` status (keeping under ~150 lines) and record final verification evidence in `specs/002-content-model/validation.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — starts immediately.
- **Phase 2 (Foundational)**: Depends on Phase 1 (`T001`–`T003`) — **BLOCKS** all user stories (`US1`–`US5`).
- **Phase 3 (US1 — P1 MVP)**: Depends on Phase 2 completion.
- **Phase 4 (US2 — P1)**: Depends on Phase 2 completion; integrates Services strip into Home (`T048` runs after `T037` to avoid conflicts on `page.tsx`).
- **Phase 5 (US3 — P1)**: Depends on Phase 2 collections/globals (`T010`–`T020`); E2E test `T056` runs after `US1` public pages (`T038`, `T039`) exist.
- **Phase 6 (US4 — P2)**: Depends on Phase 2; `T063` wires into Home (`T037`/`T048`) and section pages (`T038`, `T050`–`T052`).
- **Phase 7 (US5 — P2)**: Depends on Phase 2 collections/globals (`T010`–`T020`).
- **Phase 8 (Polish)**: Depends on Phases 3–7 completion.

### User Story Dependencies

- **US1 (P1)**: Independent after Phase 2 — delivers the core MVP portfolio (Home, Work + filters, Case Study detail).
- **US2 (P1)**: Independent after Phase 2 except `T048` attaching the Services strip to Home after `T037`.
- **US3 (P1)**: Independent at integration layer (`T055`, `T057`); dashboard-to-public E2E (`T056`) validates against `US1` routes.
- **US4 (P2)**: Independent at unit/reader layer (`T059`, `T061`); UI integration (`T063`) layers onto `US1`/`US2` pages.
- **US5 (P2)**: Independent after Phase 2 (`T020`).

### Within Each User Story

1. Write tests first (`[P]`) and confirm they fail before implementation.
2. Implement pure utilities / cached readers before UI components.
3. Implement UI components (`[P]`) before wiring route pages.
4. Run story verification before proceeding.

### Parallel Opportunities

- **Phase 1**: `T002` (messages) and `T003` (print CSS) run in parallel after `T001`.
- **Phase 2**: `T004` + `T005` in parallel; then `T010`–`T019` (all 8 collections + 2 globals) in parallel; `T021` + `T022` + `T023` + `T025` in parallel once `T020` completes.
- **Phase 3 (US1)**: `T026` + `T027` + `T028` in parallel; `T029` + `T030` + `T032` in parallel; `T033` + `T034` + `T035` + `T036` in parallel.
- **Phase 4 (US2)**: `T041` + `T042` in parallel; `T043`–`T047` in parallel; `T049`–`T053` (About, Services, Resume, FAQ, Privacy pages) in parallel.
- **Phase 8**: `T069`–`T072` run in parallel before full gate run `T073`.

---

## Parallel Example: Foundational Collections & Globals (Phase 2)

```text
# After T006 (bilingualText), T007 (validators), and T008 (revalidateContent) complete:
T010 [P] src/collections/SkillGroups.ts
T011 [P] src/collections/Skills.ts
T012 [P] src/collections/Projects.ts
T013 [P] src/collections/TimelineEntries.ts
T014 [P] src/collections/Services.ts
T015 [P] src/collections/ProcessSteps.ts
T016 [P] src/collections/Testimonials.ts
T017 [P] src/collections/FaqEntries.ts
T018 [P] src/globals/AboutProfile.ts
T019 [P] src/globals/PrivacyPolicy.ts
```

## Parallel Example: User Story 1

```text
# Write US1 tests first in parallel:
T026 [P] [US1] tests/unit/work-filters.test.ts
T027 [P] [US1] tests/unit/projects-mapper.test.ts
T028 [P] [US1] tests/e2e/us1-work-case-study.spec.ts

# Build US1 UI Server Components in parallel:
T033 [P] [US1] src/components/portfolio/Paragraphs.tsx + BidiText.tsx
T034 [P] [US1] src/components/portfolio/AvailabilityBadge.tsx + SkillBadgeList.tsx
T035 [P] [US1] src/components/portfolio/ProjectCard.tsx + WorkFilterBar.tsx
T036 [P] [US1] src/components/portfolio/CaseStudyView.tsx
```

---

## Implementation Strategy

### MVP First (Phase 1 + Phase 2 + User Story 1)

1. Complete Phase 1 (Setup: `T001`–`T003`).
2. Complete Phase 2 (Foundational: `T004`–`T025`).
3. Complete Phase 3 (US1: `T026`–`T040`).
4. **STOP & VALIDATE**: Verify Home overview, `/work` combinable filters (with and without JS), 9-part Case Study detail, language switching, and draft 404 isolation independently.

### Incremental Delivery

1. Setup + Foundational → Content schema, D1 migration, validation, and navigation shell ready.
2. Add **US1 (MVP)** → Home + Work + Case Study live and independently verified.
3. Add **US2** → About, Services, Resume, FAQ, Privacy, and sitemap live.
4. Add **US3** → Dashboard draft/publish gate and admin-to-live revalidation verified end-to-end.
5. Add **US4** → Sparse testimonials, NDA handling, and honest empty states verified.
6. Add **US5** → Non-destructive baseline seeding verified.
7. Finish **Phase 8** → Full axe a11y, 320–1920 px layout, CWV Lighthouse CI, CI build, and approved preview validation.

---

## Notes

- `[P]` = different files, no incomplete dependencies.
- `[US#]` maps every story task back to [spec.md](spec.md).
- Keep `pnpm lint` (including `scripts/check-logical-css.ts`), `pnpm check:parity`, and `pnpm typecheck` green after every phase.
- Never commit secrets or push/deploy without Adham's explicit approval.

## Polish and repairs (2026-12-25, `feat/visual-review`)

- [X] T076 Rebuild the inner pages in the Home language: painted intros, two-column sections, ruled lists [745edb9, 37ba1ef]
- [X] T077 Plain menu for phones without JavaScript in `src/components/SiteHeader.tsx`, with an e2e test in `us1-work-case-study.spec.ts`
- [X] T078 Refuse to publish a single key decision: `validateDecisionCount` in `src/fields/validators.ts`, with unit tests
- [X] T079 Show one way back, not two, on an only case study in `CaseStudyView.tsx` [c58f0b2]
