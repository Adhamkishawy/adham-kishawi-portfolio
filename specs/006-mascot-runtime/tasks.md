---
description: "Task list for feature 006 — mascot runtime"
---

# Tasks: Mascot Runtime — Cut-Out Rig, DOM Perches & Progressive Presence

**Input**: Design documents from `/specs/006-mascot-runtime/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/mascot-runtime.md`, `quickstart.md`

**Tests**: Included — Constitution Gate V & VI mandate Vitest unit tests for pure kinematics/perch math/store/parity plus Playwright verification across EN desktop, AR RTL desktop, mobile 360, reduced motion, JS-off, `@media print`, and `axe-core` a11y scans.

**Organization**: Organized by user story (`US1`–`US4`) with foundational spikes and tests-first gates leading each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Parallelizable (different files, no unresolved dependencies)
- **[Story]**: User story label (`US1`, `US2`, `US3`, `US4`)

---

## Phase 1: Setup (Shared Infrastructure & i18n Parity)

- [X] T001 Add bilingual `mascot.*` UI labels (`restAdham`, `callAdham`, `statusResting`, `statusActive`, `stageLabel`) to `messages/en.json` and `messages/ar.json` and verify `pnpm check:parity`

---

## Phase 2: Foundational (Spikes S1/S2 & Pure Core Logic — Tests-First)

**Purpose**: Prove rig performance (`< 4 ms` per frame) and DOM perch/focus geometry mathematically before mounting UI components.

- [X] T002 [P] Write tests-first unit spec `tests/unit/mascot-rig.test.ts` validating `MascotRigState.pose`, `MascotRigState.mood`, `MascotRigState.season`, `MascotRigState.facing`, `MascotRigState.clockMs`, `MascotRigState.walkPhase`, `MascotRigState.blinkFactor`, `MascotRigState.gazeX`, `MascotRigState.gazeY`, `MascotRigState.sunglassesMode`, `MascotRigState.holdingMug`, and `MascotRigState.yawnProgress` (`specs/006-mascot-runtime/data-model.md` §1) plus a 1,000-frame FK timing benchmark `< 10 ms` total (Spike S1)
- [X] T003 [P] Write tests-first unit spec `tests/unit/mascot-perches.test.ts` validating `PerchAnchor.id`, `PerchAnchor.x1`, `PerchAnchor.x2`, `PerchAnchor.y`, `PerchAnchor.width`, `PerchAnchor.height`, `PerchAnchor.priority`, `FocusClearanceRect`, `MascotPlacement.mode`, `MascotPlacement.x`, `MascotPlacement.y`, and `MascotPlacement.shiftedFromFocus` (`specs/006-mascot-runtime/data-model.md` §2), including EN/AR recalculation, viewport clamping, and WCAG 2.4.11 non-obscuration (Spike S2)
- [X] T004 [P] Write tests-first unit spec `tests/unit/mascot-store.test.ts` validating `MascotPreferences.resting` (`localStorage['mascot:v1']` JSON parsing, unknown-key preservation, storage-blocked resilience), `MascotSessionFlags.yawnedNight` (`sessionStorage['mascot:yawned']`), and `MascotRuntimeMode` resolution with `MotionGate` (`specs/006-mascot-runtime/data-model.md` §3)
- [X] T005 [P] Implement `src/lib/mascot/rig.ts` — cut-out bone hierarchy, FK joint transforms, smooth pose interpolation, blink/breathe/walk/yawn/gaze tracks enforcing `data-model.md` §1 (`MascotRigState.pose`, `mood`, `season`, `facing`, `clockMs`, `walkPhase`, `blinkFactor`, `gazeX`, `gazeY`, `sunglassesMode`, `holdingMug`, `yawnProgress`)
- [X] T006 [P] Implement `src/lib/mascot/perches.ts` — DOM perch geometry measurement helper, priority viewport selector, responsive dock switch, and WCAG 2.4.11 focus-clearance solver enforcing `data-model.md` §2 (`PerchAnchor.*`, `FocusClearanceRect`, `MascotPlacement.*`)
- [X] T007 [P] Implement `src/lib/mascot/mascot-store.ts` — client external store (`useSyncExternalStore` compatible) for `MascotPreferences.resting` (`localStorage['mascot:v1']`), `MascotSessionFlags.yawnedNight`, and `MascotRuntimeMode` (`data-model.md` §3)
- [X] T008 [P] Implement `src/lib/mascot/concept-c-parts.ts` — modular Concept-C silhouette geometry & palette tokens (`concepts/concept-c-mascot-pop.png`) with optional raster sheet slot manifest override
- [X] T009 Implement `src/lib/mascot/canvas-renderer.ts` — DPR-aware zero-allocation HTML5 2D canvas renderer for Concept-C bone parts, worn vs collar-clipped silver sunglasses, coffee mug, Night warm amber rim highlight, and season swatch hook

**Checkpoint**: Unit suites `mascot-rig`, `mascot-perches`, and `mascot-store` pass with Spike S1 `< 4 ms` proof and Spike S2 focus/RTL proof green.

---

## Phase 3: User Story 1 — Animated Mascot Companion on Desktop Studio Perches (Priority: P1) 🎯 MVP

**Goal**: Desktop visitors see the idle-deferred animated mascot companion standing/tracking across registered `[data-perch]` anchors & `[data-coffee-anchor]`, stepping aside from keyboard focus (WCAG 2.4.11) with zero CLS and `< 4 ms` frames (`FR-001`–`FR-006`, `FR-013`).

**Independent Test**: Run `tests/e2e/us6-mascot-perches.spec.ts` in EN and AR desktop; verify headline paints before mascot loads, scroll targets `[data-mascot-perch]`, cursor gaze updates, Tab focus shifts mascot clear of active element, and `[data-mascot-frame-ms] < 4`.

- [X] T010 [P] [US1] Write Playwright spec `tests/e2e/us6-mascot-perches.spec.ts` testing idle-deferred mount, `aria-hidden="true"`, pointer passthrough, `[data-perch]` scrolling targets, EN/AR coordinate integrity, Tab focus avoidance (`[data-mascot-focus-shifted]`), zero CLS/overflow, and `< 4 ms` frame budget (`contracts/mascot-runtime.md`)
- [X] T011 [US1] Implement `src/components/mascot/MascotCanvasIsland.tsx` — shared `gsap.ticker` loop paused when tab hidden or resting, ResizeObserver + `document.fonts.ready` + pathname/locale perch cache invalidation (zero rAF layout reads), `focusin`/`focusout` listener, pointer gaze tracking, and canvas `<canvas>` host
- [X] T012 [US1] Implement `src/components/mascot/MascotRuntimeLoader.tsx` (`load` + `requestIdleCallback` deferred dynamic import + `MotionGate` + `MascotRuntimeMode` coordination) and `src/components/mascot/MascotStage.tsx` (SSR prop bridge passing server `mascot.*` strings)
- [X] T013 [US1] Mount `<MascotStage />` in `src/app/(frontend)/[locale]/layout.tsx` and add `[data-mascot-stage]` fixed layer, `view-transition-name: mascot` rules, print suppression (`@media print`), and JS-off hide CSS in `src/styles/globals.css`

**Checkpoint**: MVP desktop animated runtime works cleanly in EN + AR without disturbing layout or performance budgets.

---

## Phase 4: User Story 2 — Visitor Rest/Hide Control & Calm Static Fallbacks (Priority: P1)

**Goal**: Visitors can pause/hide ("Rest Adham" / "ريّح أدهم") and restore ("Call Adham" / "نادي أدهم") persistently across reloads/locales, while reduced-motion/save-data/ambient-pause visitors get a calm static portrait (`0` ticks) and JS-off/print omit all mascot markup (`FR-008`–`FR-010`, `FR-012`).

**Independent Test**: Run `tests/e2e/us6-mascot-rest-fallback.spec.ts` verifying toggle persistence, ≥ 44×44 px hit box, keyboard Enter/Space operation, reduced-motion static portrait (`0` ticks), ambient-pause sync, JS-off absence, and print cleanliness.

- [X] T014 [P] [US2] Write Playwright spec `tests/e2e/us6-mascot-rest-fallback.spec.ts` across `en-desktop`, `ar-desktop`, `mobile-360`, and `reduced-motion` verifying Rest/Call persistence, static portrait fallback (`[data-mascot-mode="static"]`), `AmbientEffectsToggle` sync, JS-off absence, and `@media print` hiding
- [X] T015 [US2] Implement `src/components/mascot/MascotStaticPortrait.tsx` (calm Concept-C SVG/static portrait honoring mood & season with zero continuous animation) and `src/components/mascot/MascotToggle.tsx` (`button[data-mascot-toggle][aria-pressed]`, `min-h-11 min-w-11`, logical `start-4 bottom-4` placement, localized EN/AR strings)

---

## Phase 5: User Story 3 — Mobile Corner Companion Dock (Priority: P2)

**Goal**: Mobile/coarse viewports render a compact inline-end corner dock with no DOM platforming over content, zero overlap with CTAs/forms/footer links, and clean fast-scroll tucking (`FR-007`).

**Independent Test**: Run `tests/e2e/us6-mascot-mobile.spec.ts` at `360×740` in EN and AR confirming `data-mascot-perch="dock"`, zero overlap with primary CTAs/inputs/footer links, tuck on fast scroll, and `0px` horizontal overflow.

- [X] T016 [P] [US3] Write Playwright spec `tests/e2e/us6-mascot-mobile.spec.ts` verifying mobile corner dock bounds, zero overlap with hero CTAs / contact submit / `[data-coffee-anchor]` / `MascotToggle`, fast-scroll tucking, and `0px` overflow in EN and AR
- [X] T017 [US3] Wire compact mobile dock sizing (`112×140` CSS px at `bottom-4 end-4`), fast-scroll tuck transform/state, and safe spacing clear of `MascotToggle` across `MascotCanvasIsland.tsx`, `MascotStaticPortrait.tsx`, and `src/styles/globals.css`

---

## Phase 6: User Story 4 — Mood & Season Rig Reactions (Priority: P2)

**Goal**: Mascot reflects Daylight (worn silver sunglasses) vs Lamp-on (collar-clipped sunglasses, coffee mug, warm amber rim highlight, single first-switch yawn under full motion) and `<html data-season>` across both dynamic canvas and static portrait (`FR-011`, `SC-004`).

**Independent Test**: Run `tests/e2e/us6-mascot-mood-season.spec.ts` + `axe-core` contrast/a11y checks verifying `day -> night` attribute/rig transitions, one-per-visit yawn reset rules, season attribute propagation, and 0 serious/critical a11y violations.

- [X] T018 [P] [US4] Write Playwright spec `tests/e2e/us6-mascot-mood-season.spec.ts` testing `appearancechange` Day ↔ Night rig & static portrait swaps, once-per-session yawn flag (`[data-mascot-pose="yawn"]`), `[data-mascot-season]`, and `axe-core` compliance in EN/AR Day/Night
- [X] T019 [US4] Wire `appearancechange` event subscription (`src/lib/appearance.ts`) and `<html data-season>` MutationObserver into `MascotCanvasIsland.tsx` and `MascotStaticPortrait.tsx` (`contracts/mascot-runtime.md` §4)

---

## Phase 7: Polish, Verification & Convergence

- [X] T020 Run full verification (`pnpm typecheck`, `pnpm lint`, `pnpm check:parity`, Vitest unit tests, Playwright `us6-mascot-*.spec.ts` + regression `layout.spec.ts` & `a11y.spec.ts` across all 4 public projects) and record evidence in `specs/006-mascot-runtime/validation.md` and `AGENTS.md`
- [X] T021 Execute `speckit-converge` on Feature `006-mascot-runtime` and confirm clean local commit history (no push/deploy)

---

## Dependencies & Execution Order

- **Phase 1 (T001)** → independent, lands localized keys immediately.
- **Phase 2 (T002–T009)** → `T002`, `T003`, `T004` tests-first; `T005`, `T006`, `T007`, `T008` in parallel; `T009` combines `T005` + `T008`.
- **Phase 3 (T010–T013)** → depends on Phase 1 & Phase 2 (`US1` MVP).
- **Phase 4 (T014–T015)** → integrates with `MascotRuntimeLoader` (`T012`).
- **Phase 5 (T016–T017)** → extends `T011`/`T015` for `< 1024px`/coarse mobile dock.
- **Phase 6 (T018–T019)** → extends `T011`/`T015` for `appearancechange` & `data-season`.
- **Phase 7 (T020–T021)** → after all stories complete.
