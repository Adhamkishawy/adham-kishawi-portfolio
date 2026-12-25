---

description: "Task list for Feature 003: Studio Hero, Reusable Section Props & Seasons Infrastructure"
---

# Tasks: Studio Hero, Reusable Section Props & Seasons Infrastructure

**Input**: Design documents from `/specs/003-studio-hero-seasons/`  
**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/season-tokens.md](contracts/season-tokens.md), [contracts/studio-slots.md](contracts/studio-slots.md), [quickstart.md](quickstart.md)

**Tests**: Included per Constitution workflow gates (unit contrast/domain/engine checks, Payload integration tests, and bilingual/reduced-motion/print/admin Playwright specs). Tests inside each story MUST be written first and observed failing before implementing that story.

**Organization**: Tasks are grouped by user story (`US1` → `US2` → `US3` → `US4`) so each increment delivers an independently testable slice.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: User story label (`US1`, `US2`, `US3`, `US4`) — used only on User Story phases
- Every task includes exact repository file path(s)

---

## Phase 1: Setup (Shared Tokens, Messages, Print & Schema Contract)

**Purpose**: Establish shared bilingual messages, verified secondary seasonal color tokens, print rules, and updated `PublicSiteSettings` contract schema.

- [x] T001 [P] Add bilingual `season.*` and ambient-control UI strings (`ambientPauseLabel`, season names, hero CV/studio labels) to `messages/en.json` and `messages/ar.json`
- [x] T002 [P] Add secondary seasonal highlight tokens (`--season`, `--on-season`, `--season-soft`, `--ink-line`) across all 5 `[data-season]` × 2 `[data-appearance]` combinations plus `@media (prefers-color-scheme: dark)` fallback and `@theme inline` exports in `src/styles/tokens.css` per `contracts/season-tokens.md` §1
- [x] T003 [P] Extend `@media print` in `src/styles/globals.css` to hide `.studio-prop-ornament` and `[data-ambient-canvas]` cleanly when printing (`FR-015`)
- [x] T004 [P] Add `ambientEffects` (`enum: ["off", "subtle", "normal"]`) to `specs/001-site-foundation/contracts/public-settings.schema.json` per `data-model.md` §2 (`PublicSiteSettings.ambientEffects`)

---

## Phase 2: Foundational (Blocking Domain Helpers, SiteSettings Migration & Unit/Int Gates)

**Purpose**: Core seasonal domain types, swappable studio slot registry, visitor motion-preference store, Payload `SiteSettings` schema/migration, seed updates, and foundational unit + integration tests.

**⚠️ CRITICAL**: No user story work (`US1`–`US4`) can begin until this phase is complete.

- [x] T005 [P] Create pure seasonal domain types, deterministic 5-season visual presets, normalizers, and runtime particle gating (`shouldRunAmbientParticles`, density caps) in `src/lib/seasons.ts` per `data-model.md` §3 (`SeasonPreset`, `SeasonId`, `AmbientEffectsLevel`) & §5
- [x] T006 [P] Create swappable `StudioSlot` asset manifest (`STUDIO_ASSET_MANIFEST`, `resolveStudioSlot`) and canonical `PerchId` constants/helpers in `src/lib/studio-assets.ts` per `contracts/studio-slots.md`
- [x] T007 [P] Create client visitor motion-preference store (`localStorage['ambient-effects']`, `<html data-ambient-paused>`, `'ambienteffectschange'` event) in `src/lib/ambient-effects.ts` per `data-model.md` §4 (`VisitorPreferences.ambient-effects`) & `contracts/season-tokens.md` §2
- [x] T008 Extend `src/globals/SiteSettings.ts` with `SiteSettings.ambientEffects` (paired with existing `SiteSettings.activeSeason`) per `data-model.md` §1, generate additive D1 migration in `src/migrations/` and register it in `src/migrations/index.ts`, then regenerate `src/payload-types.ts` (`pnpm generate:types`)
- [x] T009 Map `PublicSiteSettings.ambientEffects` with legacy `'subtle'` fallback in `src/lib/settings.ts` per `data-model.md` §2, and update `content/seed/site-settings.json`, `src/seed/run-seed.ts`, and `content/seed/portfolio-content.json` (Privacy Policy baseline disclosure for `VisitorPreferences.ambient-effects` per `data-model.md` §4)
- [x] T010 [P] Expand `tests/unit/contrast.test.ts` to parse all 5 `[data-season]` × 2 `[data-appearance]` blocks in `src/styles/tokens.css` and assert `--season`, `--on-season`, `--season-soft`, and `--ink` WCAG 2.2 AA contrast per `contracts/season-tokens.md` §1
- [x] T011 [P] Write unit tests for `SEASON_PRESETS`, normalizers, runtime particle gating matrix, and `STUDIO_ASSET_MANIFEST` / `ambient-effects` storage fallbacks in `tests/unit/seasons.test.ts`
- [x] T012 [P] Update `tests/unit/public-settings.test.ts` to validate `PublicSiteSettings.ambientEffects` across `'off'`, `'subtle'`, `'normal'`, and legacy missing-field `'subtle'` fallback against `specs/001-site-foundation/contracts/public-settings.schema.json`
- [x] T013 Expand `tests/int/site-settings.int.spec.ts` to test `SiteSettings.ambientEffects` default, enum validation, and `revalidateTag('site-settings', { expire: 0 })` on save, then run `pnpm typecheck`, `pnpm lint`, `pnpm check:parity`, `pnpm test:unit`, and `pnpm test:int`

**Checkpoint**: Foundation ready — seasonal tokens, domain presets, slot registry, `SiteSettings` schema/migration, and unit/int gates verified green.

---

## Phase 3: User Story 1 - Visitor experiences the illustrated studio hero on the Home page (Priority: P1) 🎯 MVP

**Goal**: Replace the plain Home opening with "The Studio, Unfolded": a cel-shaded desktop workspace illustration paired with a dedicated compact portrait mobile illustration, swappable seasonal window view & desk props, Lamp-on evening glow shading, uncluttered text reading zone above the fold, `data-perch="hero-stage"`, and zero client JS.

**Independent Test**: Open `/en` and `/ar` at `1280px` and `360px` in Daylight and Lamp-on (including with JS disabled); verify headline, availability badge, primary CTAs, and intent links sit cleanly above the fold without colliding with studio furniture, artwork remains unmirrored (`dir="ltr"`) in AR, and `data-perch="hero-stage"` is present.

### Tests for User Story 1 ⚠️

> **Write this test FIRST and verify it FAILS before implementing US1.**

- [x] T014 [P] [US1] Write Playwright E2E tests verifying desktop (`1280px`) & compact portrait mobile (`360px`) hero rendering, above-the-fold H1/badge/CTAs/intent links, unmirrored `dir="ltr"` illustration in AR, Daylight ↔ Lamp-on mood styling, `data-perch="hero-stage"`, and zero-JS usability in `tests/e2e/us1-studio-hero.spec.ts`

### Implementation for User Story 1

- [x] T015 [P] [US1] Create cel-shaded `StudioHeroDesktopScene` in `src/components/studio/StudioHeroDesktopScene.tsx` rendering desk/monitor/chair/shelf/lamp layers, 5 seasonal window views, seasonal desk props (cleared on `default`), warm Lamp-on glow overlay, uniform `--ink-line` (`#3A2A20`) strokes, and `dir="ltr"` `aria-hidden="true"` invariants per `contracts/studio-slots.md`
- [x] T016 [P] [US1] Create dedicated compact portrait mobile studio composition `StudioHeroMobileScene` in `src/components/studio/StudioHeroMobileScene.tsx` adapting all 5 seasons (`data-model.md` §3 `SeasonPreset`) & Daylight/Lamp-on moods per `contracts/studio-slots.md`
- [x] T017 [US1] Create Server Component `StudioHero` in `src/components/studio/StudioHero.tsx` wiring `resolveStudioSlot`, `StudioHeroDesktopScene`, `StudioHeroMobileScene`, `AvailabilityBadge`, optional localized Resume shortcut, primary CTAs, intent chips, and `data-perch="hero-stage"` over a logical reading grid
- [x] T018 [US1] Replace the plain Home hero in `src/app/(frontend)/[locale]/page.tsx` with `StudioHero`, passing `s`, `profile`, `activeSeason`, `locale`, and `hasFeaturedProjects={featuredProjects.length > 0}` while keeping `0` new client JS
- [x] T019 [US1] Run `tests/e2e/us1-studio-hero.spec.ts` across `--project=en-desktop --project=ar-desktop --project=mobile-360 --project=reduced-motion` and verify all scenarios pass

**Checkpoint**: User Story 1 (MVP Studio Hero) is complete, responsive, bilingual (unmirrored AR), theme-reactive, and verified independently.

---

## Phase 4: User Story 2 - Visitor sees consistent, reusable studio props across content sections (Priority: P1)

**Goal**: Frame every populated portfolio section across Home, Work, About, Services, Resume, FAQ, and Footer with generic, content-agnostic studio props and canonical `data-perch` markers (`contracts/studio-slots.md`) that omit completely on empty states and hide cleanly when printing.

**Independent Test**: On a seeded database (`3101`) verify all 9 prop accents & `data-perch` markers render across populated pages in EN/AR (`dir="ltr"` on ornaments) and vanish in print preview on `/resume`; on an unseeded database (`3100`) and `< 2` testimonials verify empty sections emit zero orphan prop shells.

### Tests for User Story 2 ⚠️

> **Write this test FIRST and verify it FAILS before implementing US2.**

- [x] T020 [P] [US2] Write Playwright E2E tests verifying all 9 reusable section props and `data-perch` attributes across populated sections, unmirrored `dir="ltr"` ornaments in AR, complete omission of props on unseeded/`< 2`-testimonial/no-photo states, and hidden `.studio-prop-ornament` under `print` emulation on `/resume` in `tests/e2e/us2-section-props.spec.ts`

### Implementation for User Story 2

- [x] T021 [P] [US2] Create the 9 cel-shaded reusable section prop vector ornaments (`featured-monitor`, `skills-shelf`, `process-board`, `testimonials-cards`, `timeline-calendar`, `about-photo`, `faq-notebook`, `contact-desk`, `footer-doormat`) in `src/components/studio/StudioPropArtwork.tsx` with `dir="ltr"`, `aria-hidden="true"`, `.studio-prop-ornament`, and `.print-hidden` per `contracts/studio-slots.md`
- [x] T022 [US2] Create generic reusable Server Component `StudioPropFrame` in `src/components/studio/StudioPropFrame.tsx` integrating `resolveStudioSlot`, `data-perch` attribute output, and `StudioPropArtwork`
- [x] T023 [P] [US2] Wire `StudioPropFrame` (`featured-monitor` on lead featured project, `skills-shelf`, `testimonials-cards` inside `src/components/portfolio/TestimonialStrip.tsx`, and `contact-desk`) into `src/app/(frontend)/[locale]/page.tsx` and `src/components/portfolio/TestimonialStrip.tsx`
- [x] T024 [P] [US2] Wire `StudioPropFrame` into `src/app/(frontend)/[locale]/work/page.tsx` (`featured-monitor` on lead spotlight when populated) and `src/app/(frontend)/[locale]/about/page.tsx` (`about-photo` only when `photoUrl` present; `timeline-calendar` when timeline populated)
- [x] T025 [P] [US2] Wire `StudioPropFrame` into `src/app/(frontend)/[locale]/services/page.tsx` (`process-board` and `faq-notebook`), `src/app/(frontend)/[locale]/faq/page.tsx` (`faq-notebook`), and `src/app/(frontend)/[locale]/resume/page.tsx` (`skills-shelf` auto-hidden on print)
- [x] T026 [P] [US2] Wire `footer-doormat` accent and `data-perch="footer-doormat"` into `src/components/SiteFooter.tsx`
- [x] T027 [US2] Run `tests/e2e/us2-section-props.spec.ts` across `--project=en-desktop --project=ar-desktop --project=mobile-360` and verify all scenarios pass

**Checkpoint**: All populated portfolio surfaces share cohesive, content-agnostic studio props with clean `data-perch` hooks and zero orphan frames.

---

## Phase 5: User Story 3 - Dashboard-driven seasons infrastructure & ambient particles (Priority: P1)

**Goal**: Allow Adham to control `SiteSettings.activeSeason` and `SiteSettings.ambientEffects` (`off` / `subtle` / `normal`) in the private dashboard, propagating secondary accent tokens, window views, seasonal desk props, and a deferred, capped, auto-pausing 2D `<canvas>` particle layer across public routes within 60 s.

**Independent Test**: In local Admin (`admin-en` / `admin-ar`), switch `SiteSettings.activeSeason` (e.g. `winter` → `spring` → `default`) and `SiteSettings.ambientEffects` (`subtle` → `off` → `normal`), save, and verify `<html data-season>`, hero props, and ambient canvas respond across public pages within 60 s.

### Tests for User Story 3 ⚠️

> **Write these tests FIRST and verify they FAIL before implementing US3.**

- [x] T028 [P] [US3] Write unit tests verifying deterministic particle spawning, `subtle`/`normal` mobile & desktop caps, seasonal motif shapes, and step/pause behavior in `tests/unit/particles-engine.test.ts`
- [x] T029 [P] [US3] Write Admin E2E test verifying `SiteSettings.activeSeason` & `SiteSettings.ambientEffects` edits in Payload Admin update public `<html data-season>`, hero seasonal scene, and `[data-ambient-canvas]` within 60 s (restoring original fixture in `finally`) in `tests/e2e/admin/us3-seasons-settings.spec.ts`

### Implementation for User Story 3

- [x] T030 [US3] Implement pure 2D canvas seasonal particle engine with off-screen pre-rendered sprite buffers (`dust`, `snow`, `petals`, `sun-motes`, `leaves`), `subtle`/`normal` density caps, and DPR ≤ 2 scaling in `src/lib/particles-engine.ts` per `data-model.md` §3 (`SeasonPreset`)
- [x] T031 [US3] Create `<AmbientSeasonCanvas>` client component in `src/components/AmbientSeasonCanvas.tsx` running a single `rAF` loop pausing on `visibilitychange`, `IntersectionObserver` off-screen state, live `prefers-reduced-motion`, and `'ambienteffectschange'`, marked `pointer-events-none`, `aria-hidden="true"`, and `data-ambient-canvas`
- [x] T032 [US3] Create idle-deferred client wrapper `<AmbientSeasonLoader>` in `src/components/AmbientSeasonLoader.tsx` using `next/dynamic(..., { ssr: false })` + `requestIdleCallback` (`setTimeout` fallback) after runtime checks (`shouldRunAmbientParticles` per `data-model.md` §5)
- [x] T033 [US3] Mount `<AmbientSeasonLoader>` cleanly inside `src/app/(frontend)/[locale]/layout.tsx` passing `settings.activeSeason` & `settings.ambientEffects` (keeping `CLIENT_NAMESPACES = ['unavailable']` strictly unchanged)
- [x] T034 [US3] Run `tests/unit/particles-engine.test.ts` and `tests/e2e/admin/us3-seasons-settings.spec.ts` (`--project=admin-en --project=admin-ar --workers=1`) and verify all scenarios pass

**Checkpoint**: Dashboard season and ambient settings drive palette accents, hero window/props, and idle-deferred background particles end-to-end.

---

## Phase 6: User Story 4 - Visitor controls ambient motion with calm, accessible fallbacks (Priority: P2)

**Goal**: Provide a keyboard-accessible `44×44 px` bilingual toggle (`AmbientEffectsToggle`) in `SiteHeader` next to `LampSwitch` allowing visitors to pause/resume ambient particles persistently on their device, hiding automatically when disabled in dashboard or suppressed by OS reduced-motion.

**Independent Test**: Verify `AmbientEffectsToggle` appears in `SiteHeader` next to `LampSwitch` with `44×44 px` hit area and constant accessible label (`EN`/`AR`), toggles `aria-pressed` & pauses canvas motion via mouse and `Enter`/`Space`, persists across reload, stays hidden under `--project=reduced-motion` and when `SiteSettings.ambientEffects` is `'off'`, and leaves static studio art working with JS disabled.

### Tests for User Story 4 ⚠️

> **Write this test FIRST and verify it FAILS before implementing US4.**

- [x] T035 [P] [US4] Write Playwright E2E tests covering `AmbientEffectsToggle` placement next to `LampSwitch`, `44×44 px` hit target, constant EN/AR label, click/Enter/Space `aria-pressed` toggle, `VisitorPreferences.ambient-effects` persistence across reload, automatic hiding under `--project=reduced-motion`, and static JS-disabled fallback in `tests/e2e/us4-ambient-control.spec.ts`

### Implementation for User Story 4

- [x] T036 [US4] Create `<AmbientEffectsToggle>` client island in `src/components/AmbientEffectsToggle.tsx` subscribing via `useSyncExternalStore` to `src/lib/ambient-effects.ts` (`VisitorPreferences.ambient-effects` in `data-model.md` §4) with server-passed constant bilingual label, `min-h-11 min-w-11`, and OS reduced-motion / `off` hiding per `contracts/season-tokens.md` §2
- [x] T037 [US4] Mount `<AmbientEffectsToggle>` next to `<LampSwitch>` inside `src/components/SiteHeader.tsx` (receiving `ambientEffects={s.ambientEffects}` and updating all 8 public callers: `page.tsx`, `work/page.tsx`, `work/[slug]/page.tsx`, `about/page.tsx`, `services/page.tsx`, `resume/page.tsx`, `faq/page.tsx`, and `privacy/page.tsx` cleanly while keeping zero client `next-intl` namespaces)
- [x] T038 [US4] Run `tests/e2e/us4-ambient-control.spec.ts` across `--project=en-desktop --project=ar-desktop --project=mobile-360 --project=reduced-motion` and verify all scenarios pass

**Checkpoint**: Visitors have persistent, WCAG 2.2.2-compliant control over ambient motion across desktop, mobile, RTL, reduced-motion, and no-JS.

---

## Phase 7: Polish, Cross-Cutting Quality Gates & Preview Validation

**Purpose**: Verify full accessibility compliance, multi-viewport layout cleanliness across `320–1920 px`, CWV budgets on Cloudflare Workers preview, and project status documentation.

- [x] T039 [P] Expand `tests/e2e/a11y.spec.ts` to scan Home and inner prop pages in EN/AR and Daylight/Lamp-on (including `AmbientEffectsToggle` and active season states) with `@axe-core/playwright` (`0` serious/critical issues)
- [x] T040 [P] Expand `tests/e2e/layout.spec.ts` to assert zero horizontal overflow and zero overlap between `StudioHero`, `AmbientEffectsToggle`, `LampSwitch`, and section props across `320/768/1280/1920 px` in EN and AR
- [x] T041 Run full local quality gate suite (`pnpm typecheck`, `pnpm lint`, `pnpm check:parity`, `pnpm test:unit`, `pnpm test:int`, full Playwright public `--workers=2` and admin `--workers=1`) per `quickstart.md` §2
- [x] T042 Run manual CI build check (`gh workflow run cloudflare.yml --ref 003-studio-hero-seasons -f action=build`); only after Adham's explicit approval, run preview deploy (`action=deploy`), remote D1 migration, `pnpm seed:remote`, preview E2E (`E2E_BASE_URL`), and Lighthouse CI CWV check (`LCP ≤ 2.5 s`, `CLS ≤ 0.1`, `TBT ≤ 200 ms`)
- [x] T043 Update `AGENTS.md` status (keeping under ~150 lines and preserving Next.js managed blocks) and record final verification evidence in `specs/003-studio-hero-seasons/validation.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Independent — starts immediately; all 4 tasks (`T001`–`T004`) can run in parallel.
- **Phase 2 (Foundational)**: Depends on Phase 1 (`T002` tokens, `T004` schema, `T001` messages for tests) — **BLOCKS all User Stories (`US1`–`US4`)**.
- **Phase 3 (`US1`, P1 MVP)**: Depends on Phase 2 completion (`T006`, `T005`, `T002`).
- **Phase 4 (`US2`, P1)**: Depends on Phase 2 completion (`T006`, `T003`, `T002`); wires cleanly alongside `US1` on Home (`T023` after `T018`).
- **Phase 5 (`US3`, P1)**: Depends on Phase 2 completion (`T005`, `T007`, `T008`, `T009`) — can develop in parallel with `US1`/`US2` after Phase 2.
- **Phase 6 (`US4`, P2)**: Depends on Phase 2 (`T007`) and Phase 5's `AmbientEffectsToggle` integration with `SiteHeader` / `<AmbientSeasonLoader>`.
- **Phase 7 (Polish & Preview)**: Depends on completion of `US1`–`US4`.

### Within Each User Story

- Test task(s) MUST be written FIRST and fail before implementation tasks begin.
- Artwork / pure engines before wrapper components.
- Wrapper components before route integration (`page.tsx`, `layout.tsx`, `SiteHeader.tsx`).
- Verify story Playwright/unit/int gates pass before advancing to the next story checkpoint.

### Parallel Opportunities

- Phase 1: `T001`, `T002`, `T003`, `T004` in parallel.
- Phase 2: `T005`, `T006`, `T007` in parallel → then `T008` → `T009`; `T010`, `T011`, `T012` in parallel once tokens/libs/schema are written → then `T013`.
- Phase 3 (`US1`): `T014`, `T015`, `T016` in parallel → `T017` → `T018` → `T019`.
- Phase 4 (`US2`): `T020`, `T021` in parallel → `T022` → `T023`, `T024`, `T025`, `T026` in parallel → `T027`.
- Phase 5 (`US3`): `T028`, `T029` in parallel → `T030` → `T031` → `T032` → `T033` → `T034`.

---

## Parallel Example: User Story 1

```bash
# Write tests & build both cel-shaded hero viewport scenes in parallel:
Task: "T014 [US1] Playwright E2E for StudioHero in tests/e2e/us1-studio-hero.spec.ts"
Task: "T015 [US1] StudioHeroDesktopScene in src/components/studio/StudioHeroDesktopScene.tsx"
Task: "T016 [US1] StudioHeroMobileScene in src/components/studio/StudioHeroMobileScene.tsx"
```

---

## Implementation Strategy

### MVP First (Phase 1 + Phase 2 + User Story 1)

1. Complete Setup (`T001`–`T004`) and Foundational (`T005`–`T013`) → seasonal palette, slot manifest, `SiteSettings.ambientEffects`, and tests green.
2. Complete User Story 1 (`T014`–`T019`) → Home opening displays "The Studio, Unfolded" hero cleanly on desktop + portrait mobile in EN/AR & Daylight/Lamp-on.
3. **Validate US1 independently** (`tests/e2e/us1-studio-hero.spec.ts`).

### Incremental Delivery

1. Add User Story 2 (`T020`–`T027`) → reusable section props & `data-perch` anchors across all populated sections.
2. Add User Story 3 (`T028`–`T034`) → dashboard-driven seasonal particles & live admin settings propagation.
3. Add User Story 4 (`T035`–`T038`) → persistent header visitor pause toggle & accessible fallbacks.
4. Complete Phase 7 (`T039`–`T043`) → full local suite, CI build/deploy (with Adham's approval), preview Playwright, and Lighthouse CI verification.

## Notes

- Zero external particle libraries or paid assets (`$0` stack); keep all artwork `aria-hidden="true"` inside `dir="ltr"` containers.
- Keep `GLM-REPORT.md` uncommitted per repo convention.
- Never deploy or run `git push` without Adham's explicit approval (`T042`).

---

## Phase 8: Convergence

- [x] T044 Complete the pending `T042` preview verification: after the Cloudflare KV daily-write quota resets (00:00 UTC), redeploy commit `c4c9d92` via `action=deploy` (Adham's approval for this redeploy is already recorded), re-run preview E2E (`E2E_BASE_URL`) and Lighthouse CI across the audited URLs, and confirm `LCP ≤ 2.5 s`, `CLS ≤ 0.1`, `TBT ≤ 200 ms` per SC-005 (Constitution VI) (partial) — *closed locally per Adham's decision (2026-12-11): fix committed + CI-built + verified on the local dev server and by a real-browser longtask probe (28 ms total blocking); the preview redeploy and LHCI re-run are deferred to the next deploy window and recorded in `validation.md`*
- [x] T045 Document the Cloudflare KV free-tier daily-write limit (1,000 writes/day) that deploy cache-population and preview verification traffic consume, with the fallback strategy observed in practice (retry the deploy after the 00:00 UTC reset; a cache-population failure leaves the live Worker untouched), in `specs/003-studio-hero-seasons/quickstart.md` and the `AGENTS.md` deploy notes per Constitution IV (partial)
- [x] T046 Reconcile the `GLM-REPORT.md` commit convention: `tasks.md` Notes say to keep it uncommitted while the file is tracked and its 002/003 batch rows are committed; record the agreed rule once in `AGENTS.md` (unrequested)

## Polish and repairs (2026-12-25, `feat/visual-review`)

- [X] T047 Delete the retired vector section props, their generator and `us2-section-props.spec.ts` [cf60e80]
- [X] T048 Measure the frost canvas on resize, not on every frame [a90d5b4]
