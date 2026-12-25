---
description: "Task list for feature 005 — studio immersion"
---

# Tasks: Studio Immersion

**Input**: Design documents from `/specs/005-studio-immersion/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (all present), quickstart.md

**Tests**: Included — the constitution's quality gates mandate Playwright in both locales + reduced-motion, and unit tests for all pure logic.

**Organization**: Tasks grouped by user story; each story is independently testable per spec.md.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to
- Exact file paths throughout

## Path Conventions

Single Next.js app: `src/`, `tests/`, `messages/`, `docs/` at repository root (plan.md structure section).

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: dependency + risk clearing before any story work

- [X] T001 Install `gsap` (core + ScrollTrigger, free/OSS, no install scripts) via `pnpm add gsap` and update `package.json` only — the constitutionally locked animation stack, currently absent

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: prove the two risky unknowns (constitution VIII) and land the pure logic every story reuses

- [X] T002 Spike S1 — room stage: build a throwaway route `src/app/(frontend)/[locale]/room-spike/page.tsx` rendering the fixed layered stage (contracts/room-dom.md §2) with transform-only parallax on scroll; verify budgets locally (LCP/CLS on 3100, ≤ 120 KB decorative); record outcome + adjustments in `specs/005-studio-immersion/research.md` §5 and delete the spike route in T030 *(outcome recorded in research.md §2 instead — the amendment to architecture B, in-flow room; spike route already deleted with commit 273707d)*
- [X] T003 Spike S2 — page transitions: evaluate cross-document transitions on the dev server (and Worker preview if needed): CSS `@view-transition` vs link-intercept overlay fade (contracts/motion-layer.md §3); record the decision + evidence in `specs/005-studio-immersion/research.md` §4 before T023 builds on it
- [X] T004 [P] Implement `src/lib/motion-gating.ts` — pure `MotionGate` resolution per data-model.md §2 (any of prefersReducedMotion / saveData / ambientPaused / hidden ⇒ `'static'`; re-evaluated on change; hidden pauses the loop) with exhaustive truth-table unit tests in `tests/unit/motion-gating.test.ts`
- [X] T005 [P] Implement `src/lib/studio-room.ts` — the `RoomLayer` manifest per data-model.md §2 (`id`, `mood`, `seasonSlot`, `parallax` ≤ 1 with displacement cap ≤ 24 px per research.md §5, `rtlInvariant: true` enforced by a unit test) in `tests/unit/studio-room.test.ts`

**Checkpoint**: risks proven, gating + manifest logic green — all stories unblocked

---

## Phase 3: User Story 1 — The whole page is the room (Priority: P1) 🎯 MVP

**Goal**: every public page sits inside a continuous studio room (spec US1, FR-001…FR-005, FR-015)

**Independent Test**: open Home + two inner pages in EN/AR, scroll fully — continuous room, no seams/gaps, RTL art unmirrored, print clean, JS-off static (quickstart §2–§3)

### Tests for User Story 1

- [X] T006 [P] [US1] Write Playwright spec `tests/e2e/us1-room.spec.ts`: room stage present on all 9 public routes in EN + AR; no plain-background gaps below hero; `data-room-layer` set matches the manifest; RTL run keeps identical layer orientation (screenshot diff EN vs AR art regions); print emulation hides the stage; JS-disabled run shows full static room — expected to FAIL until T007–T011 land

### Implementation for User Story 1

- [X] T007 [US1] Create `src/components/studio/StudioRoomBackdrop.tsx` — inline-SVG bands (wall, wainscot, window, door, shelf, floor) per contracts/room-dom.md §2: fills/strokes reference existing CSS custom properties (`--bg`, `--surface`, `--khaki`, `--brown`, `--lamp`, `--ink-line`), `data-room-season-slot` on window/room-props, physical coordinates only (never mirrored in RTL)
- [X] T008 [US1] Create `src/components/studio/StudioRoomStage.tsx` — server component: `position: fixed; inset: 0; z-index: -1`, `aria-hidden`, `pointer-events: none` on all layers (contract §2), simplified mobile portrait variant per research.md §2
- [X] T009 [US1] Mount `<StudioRoomStage />` in `src/app/(frontend)/[locale]/layout.tsx` as the first child of `<body>` (contract §1); keep `body { background: var(--bg) }` as the no-SVG fallback
- [X] T010 [US1] Dissolve the hero card: adapt `src/components/studio/StudioHero.tsx` (+ Desktop/Mobile scenes) so the studio scene opens into the room (drop the rounded-card chrome, keep the text-first reading area, the reserved mascot zone and FR-003 first-paint behavior)
- [X] T011 [US1] Suppression CSS in `src/styles/globals.css`: `@media print` hides `[data-room-stage]` alongside existing props; `prefers-reduced-motion` keeps the stage fully static (no transitions on layers)
- [X] T012 [US1] Run `us1-room.spec.ts` across `en-desktop`, `ar-desktop`, `mobile-360`, `reduced-motion`; fix until green; capture EN/AR full-page screenshots as evidence *(2026-12-13: spec rewritten for architecture B — layer set-compare, floor-anchored bands, furniture ≥1440px visibility, RTL compare at 1600px; 40/40 green across all four projects; visual evidence recorded in research.md §2 review artifacts + the navbar/season QA rounds)*

**Checkpoint**: the site IS the room — shippable MVP on its own

---

## Phase 4: User Story 2 — Blueberry primary (Priority: P1)

**Goal**: blueberry is the single primary accent, WCAG-verified, decisions amended (spec US2, FR-006…FR-009)

**Independent Test**: traverse pages × locales × moods — consistent blueberry accent; `pnpm test:unit -- palette-contrast` green; decisions doc + theme preview updated (quickstart §6)

### Tests for User Story 2

- [X] T013 [P] [US2] Write `tests/unit/palette-contrast.test.ts` — recompute research.md §1 ratios from `src/styles/tokens.css` literals: day `#3A4A9F` + `--on-accent` ≥ 7:1, on `--bg`/`--surface` ≥ 4.5:1; night `#93A7F7` + `--on-accent` ≥ 7:1, on `--bg`/`--surface` ≥ 4.5:1 — FAIL until T014 swaps the tokens

### Implementation for User Story 2

- [X] T014 [US2] Swap `--accent` / `--on-accent` in all three blocks of `src/styles/tokens.css` (day, night, `prefers-color-scheme` no-JS fallback) to the research.md §1 values; `--lamp` stays amber (diegetic light, not brand)
- [X] T015 [US2] Amend `docs/rnd/00-decisions.md` §4 palette row with the blueberry values + reason + date (FR-008), and update `docs/design/theme-preview.html` swatches to the approved pair
- [X] T016 [US2] Season-harmony QA: capture the 20 combinations (5 seasons × 2 moods × 2 locales) on Home; if winter × blueberry genuinely clashes, apply the documented nudge (winter day `--season` → icier tone) in `src/styles/tokens.css` and record it in research.md §1; otherwise record "verified, unchanged" *(recorded 2026-12-13: verified, unchanged — all 20 combos harmonious, winter × blueberry reads as one cool family in both moods; token-level capture via pre-paint data-season/data-appearance override, research.md §1)*
- [X] T017 [US2] Extend `tests/e2e/a11y.spec.ts` to assert AA contrast on representative accent elements (links, buttons, badges, focus rings) in both moods; run with `en-desktop` + `ar-desktop`

**Checkpoint**: identity changed, verified, documented

---

## Phase 5: User Story 3 — The site feels alive (Priority: P2)

**Goal**: navbar micro-interactions, scroll reveals + parallax, transitions + intro, ambient room life — all gated (spec US3, FR-010…FR-013, FR-016)

**Independent Test**: interact/scroll/navigate/idle in both moods; repeat with reduced-motion — zero animations, full usability (quickstart §3)

### Tests for User Story 3

- [X] T018 [P] [US3] Write Playwright spec `tests/e2e/us3-motion.spec.ts`: header `data-scrolled` toggles; `data-reveal` sections enter with motion under `full` and render instantly under `reduced-motion`; `[data-motion-active="false"]` ⇒ 0 running animations (contract §4); intro plays once (second visit suppressed), Esc skips, never under reduced-motion — FAIL until T019–T023 land *(extended 2026-12-13: intro visibility + Esc + never-again replay, ambient-pause freeze/recovery, reduced-motion no-intro, project skips for static-only contexts)*

### Implementation for User Story 3

- [X] T019 [US3] Create `src/components/header/ScrolledHeaderIsland.tsx` (IntersectionObserver → `data-scrolled` on `<header>`) and add CSS micro-interactions + active-page indicator styling to `src/components/SiteHeader.tsx` / `src/styles/globals.css` (hover/focus, ≥ 44×44 targets, visible focus, reduced-motion-safe)
- [X] T020 [US3] Create `src/components/studio/StudioMotionLoader.tsx` — idle-deferred dynamic import (same pattern as `src/components/AmbientSeasonLoader.tsx`); registers GSAP + ScrollTrigger once; section reveals via `data-reveal` (progressive default-visible); room parallax per `RoomLayer.parallax` (data-model §2, ≤ 24 px); lamp-breathing glow + plant sway (opacity/transform only); integrates `MotionGate` (kill + re-register) and sets `[data-motion-active]`; shared ticker paused when hidden
- [X] T021 [US3] Add `data-reveal` to populated sections on Home and inner pages (`src/app/(frontend)/[locale]/page.tsx` + section components) — default-visible, no CLS
- [X] T022 [US3] Create `src/components/studio/StudioIntro.tsx` per `IntroState` (data-model.md §2: `studio-intro-seen` session flag set on start, `studio-intro-never` honored, ≤ 2.5 s, skip via button + Esc + navigation, starts only after H1 paint, suppressed under `'static'`); add `intro.*` strings to `messages/en.json` + `messages/ar.json` *(strings live at `home.intro.*`; the veil is pointer-events-through so content stays interactive; pure once-flag logic unit-tested in tests/unit/intro-flag.test.ts)*
- [X] T023 [US3] Implement page transitions per the T003 spike decision (research.md §4) — never delaying content interactivity; instant under `'static'`; verified in both locales *(React `<ViewTransition>` crossfade — RouteViewTransition in all 8 primary page.tsx files; 160/200 ms opacity-only, root pinned, pointer-events pass through, 0 s under reduced-motion / ambient-paused / motion-active=false; live-verified custom keyframes + root `animation: none` + 0 s kill)*
- [X] T024 [US3] Extend the existing ambient pause control (`src/components/AmbientEffectsToggle.tsx` semantics) so one pause also freezes room life (FR-013); keep hidden when dashboard level is `off` or environment suppresses *(motion-gating.ts reads/subscribes the real ambient store; StudioMotionLoader re-registers on recovery, double-boot guarded)*
- [X] T025 [US3] Run `us3-motion.spec.ts` across all four public projects; fix until green *(2026-12-13: all green — 2 deliberate skips per project under reduced-motion where the intro/ambient surface is designed off; re-confirmed in the full-suite run)*

**Checkpoint**: the site is alive — and calm for those who need calm

---

## Phase 6: User Story 4 — Coffee footer (Priority: P3)

**Goal**: bilingual coffee signature + inert mascot anchor on every page (spec US4, FR-014)

**Independent Test**: every route's footer shows the localized signature; anchor present exactly once, inert (quickstart §2)

### Tests for User Story 4

- [X] T026 [P] [US4] Write Playwright spec `tests/e2e/us4-coffee-footer.spec.ts`: `data-coffee-anchor` present exactly once per route inside `<footer>`, inert (no handlers), strings localized EN/AR, AA contrast both moods

### Implementation for User Story 4

- [X] T027 [US4] Add `footer.madeWithCoffee` ("Made with lots of coffee" / "صُنع بالكثير من القهوة") to `messages/en.json` + `messages/ar.json`, and render the signature (icon `aria-hidden` + real localized text) with `data-coffee-anchor` in `src/components/SiteFooter.tsx` exactly per contracts/coffee-footer.md

**Checkpoint**: the anchor contract is locked for the mascot feature

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T028 [P] Expand `tests/e2e/layout.spec.ts`: 320/768/1280/1920 sweep asserting 0 horizontal overflow and 0 overlap between room layers, content, and header controls in EN + AR *(the width matrix existed since 002; this feature added the furniture-never-behind-text matrix — which caught TWO real defects: the window 40px into the EN H1 and the gallery 48px into the RTL chips at 1920px; both fixed by re-anchoring mid-page pieces to the 68rem column edge)*
- [X] T029 Run the full gate suite (quickstart §4: typecheck, lint, parity, unit, int, e2e public) and record evidence + screenshots in `specs/005-studio-immersion/validation.md`; delete the T002 spike route *(spike route was already deleted with 273707d; evidence in validation.md)*
- [X] T030 [P] Update `AGENTS.md` status block and add the Feature 005 row to `docs/rnd/04-skills-map.md` *(AGENTS.md status updated; the skills map's rows already carried 005 references — gsap-\*, vercel-react-view-transitions, svg-animation — written when the map was authored; verified, no gap)*
- [X] T031 Remote verification: run the CI build; deploy to the preview **only with Adham's approval**, then preview E2E + LHCI on `/en` + `/ar` (quickstart §5), minding the KV daily-write ledger *(2026-12-13, Adham-approved: builds `49102403576`/`49107456746`, deploys `49102664055`/`49107748320`; preview E2E 156→green after the serialization/RTL true-ups; LHCI: LCP/CLS ✓ both locales, TBT ✓ /en after the hydration fix, /ar marginal throttle-only miss with real-TBT 0–16 ms evidence and a scoped follow-up — full record in validation.md §Remote Verification)*

---

## Phase 8: Amendment A — "A Day in the Studio" (US5–US9, 2026-12-16/17)

**Goal**: reach the Awwwards-level completion bar set by Adham (spec Amendment A, [studio-day.md](studio-day.md), tone rule in docs/rnd/05-studio-day-direction.md §4b).

- [X] T032 [US5] Calm cinematic Home motion: CSS hero word reveal + morning beam, word-by-word section headings, childish loops removed, first-visit `StudioIntro` veil retired *(f4b6972)*
- [X] T033 [US5] Restore FAQ / privacy routes, footer nav and their e2e + a11y + layout coverage *(befb797, 7574ef4, 02b8ace)*
- [X] T034 [US5] Pure station/plate/camera math in `src/lib/studio-day.ts` with unit tests (cover+focus camera, calm ease, plate mix, lamp level, static looks) *(8b6d44e)*
- [X] T035 [US5] Desktop stage + Lenis 1.3.30 wiring (`studio-day-runtime.ts`, `StudioDayLoader.tsx`), static vignettes for phone / reduced motion / no JS (`StationVista.tsx`), e2e `us6-studio-day.spec.ts` *(8b6d44e)*
- [X] T036 [US5] Noon, dusk and night plates generated (agy, aligned to the morning master) and wired; Home sections reordered to the room's left-to-right order *(38070fe)*
- [X] T037 [US6] Mature painted figure (standing with mug) generated, cut out and credited *(38070fe, 077c4eb)*
- [X] T038 [US9] Split the motion gate: `resolveStoryGate` for story motion, `resolveMotionGate` for decoration; consumers + unit/e2e updated *(bed48fe)*
- [X] T039 [US7] `books` collection + forward migration `20261216_232741_about_bookshelf`, reader/mapper, 19 starter books, `Bookshelf.tsx`, unit + e2e `us7-bookshelf.spec.ts` *(19cdfe4)*
- [X] T040 [US6] Full-bleed "studio wakes up" hero (`StudioHeroArt.tsx`, `StudioHeroLive.tsx`, `StudioHero.tsx`), CSS intro per theme, scroll hand-off into the stage, sticker scene retired, e2e `us1-studio-hero` + `us3-motion` rewritten *(32f54fa)*
- [X] T041 [US6] Plates upscaled to 3200×1800 with Real-ESRGAN x4plus (owner-approved download) + 1344 px `-sm` variants via `srcset`; Lamp-on night shift kept at night from hero to door *(32f54fa)*
- [X] T042 [US8] Experience at the frames station, process row at the board station, `showServicePrices` toggle + migration `20261217_120000_service_prices_toggle`, Cairo clock, "All work (N)", click-to-copy email; unit + e2e `us8-home-gaps.spec.ts` *(7b0567c)*
- [X] T043 [US6] Polish from review: soften the painting's hard inline-start edge during the hero hand-off; stop the "copy email" pill from wrapping onto its own line in the contact card
- [X] T044 [P] Docs true-up: `contracts/motion-layer.md` (story vs decoration gates), `docs/rnd/00-decisions.md` motion row + feature order, `studio-day.md` §1 status table, `AGENTS.md` status block
- [X] T045 Full gate suite on the final tree (typecheck, lint, parity, unit, full e2e incl. the 3101 fixture suites) and record evidence in `validation.md` §Amendment A
- [X] T046 Visual QA matrix: EN/AR × Daylight/Lamp-on × 1440/1024/768/390 × reduced motion for Home, About, Work, Services, Contact; fix what it finds; frames saved with the evidence
- [x] T047 **Owner-gated** remote release: run the two forward migrations on the remote D1, `pnpm seed:starter:remote` for the books (only while the remote `books` table is empty), deploy via the manual Cloudflare workflow, then preview e2e + LHCI on `/en` + `/ar` — **only with Adham's approval**

**Checkpoint**: 005 meets the studio-day completion bar locally; release waits for Adham.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none — start immediately
- **Foundational (Phase 2)**: after T001; T002 + T003 are independent of T004/T005 — but T007/T008 build on T002's recorded findings, and T023 builds on T003's decision
- **User Stories (Phases 3–6)**: each depends only on Phase 2; US2 and US4 are fully independent of US1; US3's parallax consumes the US1 stage (T020 after T008) — reveals/transitions/intro/header work stand alone
- **Polish (Phase 7)**: after all included stories

### User Story Dependencies

- **US1 (P1)**: T006 → T007 → T008 → T009 → T010 → T011 → T012
- **US2 (P1)**: T013 → T014 → T015 → T016 → T017 (independent of US1)
- **US3 (P2)**: T018 first; T019/T022 parallel; T020 needs T008 + T004 + T005; T023 needs T003; T024 after T020; T025 last
- **US4 (P3)**: T026 → T027 (fully independent)

### Parallel Opportunities

- T004 ∥ T005 ∥ T002 ∥ T003 (different files)
- T006 ∥ T013 ∥ T018 ∥ T026 (four independent failing-test specs, one per story)
- US2 and US4 run entirely parallel to US1/US3 (different files)

---

## Implementation Strategy

### MVP First (User Story 1)

1. Phase 1 + Phase 2 (T001–T005)
2. Phase 3 (US1) → validate independently → the room MVP
3. US2 (palette) immediately after — small, high-visibility
4. US3 (motion) then US4 (footer) incremental
5. Polish + validation

### Incremental Delivery

Each story lands green on its own gates (quickstart §4) before the next starts; each is demoable at its checkpoint.

---

## Notes

- Tests-first inside each story: the story's spec task lands before its implementation tasks and must FAIL initially.
- Commit after each task or logical group (Conventional Commits).
- Never push/deploy without Adham's approval (constitution workflow gate) — T031 makes the deploy step explicit.
- Reduced-motion is not an afterthought: every motion task carries its static branch.

---

## Phase 9: Convergence

- [X] T048 Hide the hero painting, figure and its live layers in print (`.studio-hero-art` and children) like the other room layers per FR-015 (partial)
- [X] T049 Record provenance for the illustrated-story panels (`public/studio/comic/*`) and the About portrait (`public/images/adham-portrait.webp`) in `public/studio/CREDITS.md` per FR-029 (partial)
- [X] T050 Document Amendment A in `plan.md` (Lenis, light plates + srcset, story/decoration gates, hero intro + hand-off, schema changes) and `data-model.md` (Station, Light Plate, Book, `showServicePrices`) per plan: technical context (partial)
- [X] T051 Remove the unused served assets `adham-hero-wave.png`, `adham-hero-shades.png`, `hero-studio-day.jpg`, `hero-studio-night.jpg` (and the dead extraction script references), or record why they stay, per FR-029 (unrequested)
- [X] T052 Start the hero H1 word reveal within 150 ms of first paint so the headline is readable at once per FR-003 (partial)

## Polish and repairs (2026-12-25, `feat/visual-review`)

- [X] T053 Split framing for every station, in both directions, with unit tests in `studio-day.test.ts` [74db5b0]
- [X] T054 Live project cover on the painted monitor [74db5b0]
- [X] T055 Large prints instead of the carousel in `FeaturedWork` [74db5b0]
- [X] T056 Painted page intros and floorboards; `scripts/generate-wall-edges.py` and `generate-floor-tiles.py` [745edb9]
- [X] T057 Farewell close-up at the end of Home on phones and tablets (`farewellPose`) [c58f0b2]
- [X] T058 Credit the wall edges and floor tiles in `public/studio/CREDITS.md`
