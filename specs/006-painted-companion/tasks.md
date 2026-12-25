---
description: "Task list for feature 006 — Painted Companion"
---

# Tasks: Painted Companion — Adham Through the Day

**Input**: Design documents from `/specs/006-painted-companion/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/companion-layer.md, quickstart.md

**Tests**: included — the constitution's quality gates require unit tests for pure helpers and Playwright coverage in both locales, mobile and reduced motion (plan §Technical Context).

**Organization**: grouped by user story (spec.md US1–US4).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 stations · US2 static fallbacks · US3 rest · US4 breathing

---

## Phase 1: Setup (art milestone intake)

- [X] T001 Generate the five pose sources with Antigravity (`art/006-poses/adham-{tablet,reading,pinning,looking,leaving}.png`, `art/006-poses/NOTES.md`) from the approved hero figure and the consented likeness references
- [X] T002 Cut out, clean the feet zone and export the poses as WebP with alpha to `public/studio/poses/{monitor,shelf,board,frames,door}.webp` (≤ 60 KB each, 272 KB total) per research.md R6–R7
- [X] T003 [P] Record the cut-out steps (flood fill, enclosed paper, feet clean-up, WebP q68/alpha 70) and the placement boxes in `art/006-poses/NOTES.md`, and add a "Painted companion poses" section to `public/studio/CREDITS.md` (tool, date, references, owner consent) per FR-014

---

## Phase 2: Foundational (pose table + weights — blocks every story)

- [X] T004 Add `StationPose` and the `STATION_POSES` table to `src/lib/studio-day.ts` per data-model.md `StationPose.station`, `StationPose.src`, `StationPose.width`, `StationPose.height`, `StationPose.box`, `StationPose.available` (desk reuses `HERO_FIGURE`; boxes: monitor {0.2951,0.3845,0.1297,0.564}, shelf {0.3714,0.3821,0.14727,0.5664}, board {0.4324,0.3845,0.14511,0.564}, frames {0.5739,0.3845,0.12214,0.564}, door {0.725,0.3826,0.13997,0.5659}), plus `availablePoses()`
- [X] T005 Add the pure `poseWeights(q, fullRoute, available, resting)` to `src/lib/studio-day.ts` implementing the rules of data-model.md "Pose weights" (dissolve windows of research.md R2, desk fallback to `figurePresence`, unavailable → 0, resting → 005 behaviour)
- [X] T006 [P] Unit tests in `tests/unit/studio-day.test.ts`: every pose box sits on the floor line (y + h ≈ 0.9485 ± 0.003) and matches the hero body scale (±5 %); at integer `q` exactly one station weight is 1; mid-move both neighbours < 0.6; reversibility; unavailable pose → 0; resting → `{ desk: figurePresence(q) }`; short routes (no featured / no skills)
- [X] T007 Refactor `StudioFigure` in `src/components/studio/StudioHeroArt.tsx` and `buildFigure` in `src/components/studio/studio-day-runtime.ts` to take a station pose (default desk) and emit `data-pose` per contracts/companion-layer.md §Markup, with no visual change to the hero

**Checkpoint**: helper + markup ready; Home renders exactly as in 005.

---

## Phase 3: User Story 1 — Adham moves through his day (P1) 🎯 MVP

**Goal**: on the desktop stage the pose follows the camera with calm dissolves.

**Independent Test**: quickstart.md scenarios 1–2.

- [X] T008 [US1] In `src/components/studio/studio-day-runtime.ts`, build one figure layer per available pose inside `.studio-stage-camera` (room order, after the plates and lamp, `loading="lazy"`), and each frame write `opacity = poseWeights(...)[station]` (3 decimals, only when changed) per contracts/companion-layer.md §Runtime
- [X] T009 [US1] Keep the hero hand-off continuous: `shot.presence` = the desk weight, applied to the hero figure and the stage desk layer (FR-013) in `src/components/studio/studio-day-runtime.ts`
- [X] T010 [US1] Handle a pose image `error`: drop that station from the available set for the session and re-render (FR-012) in `src/components/studio/studio-day-runtime.ts`
- [X] T011 [P] [US1] Styles for stage pose layers in `src/styles/globals.css`: absolute in painting fractions (reuse `.studio-figure` rules), `pointer-events: none`, the existing night light masks apply to every layer
- [X] T012 [US1] e2e `tests/e2e/us9-companion.spec.ts` (desktop projects, EN + AR, day + night): at each station's settled scroll the matching `[data-pose]` layer in `.studio-stage` has opacity ≥ 0.95 and all others ≤ 0.05; half-way between stations both neighbours < 0.6; no horizontal overflow, no console errors

**Checkpoint**: MVP — the time-lapse works on desktop.

---

## Phase 4: User Story 2 — Calm, honest fallbacks (P1)

**Goal**: vignettes show their station's pose statically; print shows no figure.

**Independent Test**: quickstart.md scenarios 4–5.

- [X] T013 [US2] In `src/components/studio/StationVista.tsx`, render the station's pose (when available) inside each `.station-vignette` painting box via `StudioFigure` with that pose, once per vista (shared by the day and night looks), `loading="lazy"`
- [X] T014 [P] [US2] Styles in `src/styles/globals.css` so the vignette pose sits in painting fractions inside the vignette box, crops with it, and gets the night light masks; no animation in vignettes
- [X] T015 [US2] e2e in `tests/e2e/us9-companion.spec.ts`: mobile 360 and reduced-motion projects — each `[data-station-vista]` contains its own `[data-pose]`; no opacity/transform change over 3 s; JS-disabled context renders them; print emulation hides every `[data-figure]`

---

## Phase 5: User Story 3 — Rest (P2)

**Goal**: "Ambient motion" off = companion rests (005 behaviour), persisted.

**Independent Test**: quickstart.md scenario 3.

- [X] T016 [US3] In `src/components/studio/studio-day-runtime.ts`, read `resting` from `<html data-ambient-paused>` each frame and render one frame on the `ambienteffectschange` event (research.md R3, data-model.md "Rest preference")
- [X] T017 [US3] e2e in `tests/e2e/us9-companion.spec.ts`: switch "Ambient motion" off → scrolling shows only `data-pose="desk"` above 0; survives reload and `/ar`; switching on restores station poses without reload

---

## Phase 6: User Story 4 — Subtle breathing (P3)

**Goal**: slow, barely visible breathing on the stage only.

**Independent Test**: quickstart.md scenario 1 (watch a settled station).

- [X] T018 [US4] Add the breathing keyframes to `src/styles/globals.css` per contracts/companion-layer.md §CSS (scale 1 → 1.006, origin bottom centre, 6 s, ease-in-out) gated by `html:not([data-ambient-paused='true'])` and `(prefers-reduced-motion: no-preference)`, stage only
- [X] T019 [US4] e2e in `tests/e2e/us9-companion.spec.ts`: stage pose image has a running animation with duration 6 s when motion is allowed; none with ambient paused or reduced motion; none in vignettes or the hero

---

## Phase 7: Polish & Cross-Cutting

- [X] T020 [P] Docs: `docs/rnd/00-decisions.md` §3 mascot rows (painted companion replaces the cut-out rig; rest via ambient switch), `AGENTS.md` status block, feature order note
- [X] T021 Full gates: `pnpm typecheck`, `pnpm lint`, `pnpm check:parity`, `pnpm test:unit`, the us9 spec + the existing a11y and us1/us6 studio specs on all public projects; record evidence in `specs/006-painted-companion/validation.md`
- [X] T022 Visual QA: frames at each station (EN/AR × day/night × 1440/1024) and vignettes at 390, saved with the evidence; tone review against the "elegant, not childish" rule (SC-007)
- [X] T023 Performance check: first-view network log shows only `adham-hero-figure.webp` among figure images before the first scroll; pose bytes ≤ 300 KB (SC-002, SC-003)

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → stories. T004–T005 block all stories; T007 blocks T008, T013.
- US1 (Phase 3) is the MVP. US2 depends only on Phase 2. US3 depends on T008 (stage layers). US4 depends on T008/T011.
- Polish after the stories you ship.

## Parallel Opportunities

- T003 alongside Phase 2.
- T006 alongside T007 once T004–T005 land.
- T011 alongside T008–T010; T014 alongside T013.

## Implementation Strategy

1. MVP: Phases 1–3 (desktop time-lapse), validate with quickstart 1–2.
2. Add US2 (fallbacks) — required before merge (P1).
3. Add US3 (rest) — required by Principle I before merge.
4. Add US4 (breathing) last; drop it if it ever reads as cartoonish.

## Polish and repairs (2026-12-25, `feat/visual-review`)

- [X] T024 One whole figure at any scroll position; timed swap instead of a scrubbed dissolve [74db5b0]
- [X] T025 Hold the current pose until the next one has loaded [74db5b0]
- [X] T026 Update `us9-companion.spec.ts` to the whole-figure rule [cf60e80]
- [X] T027 "Ambient motion" stills decoration only; the station poses stay (`poseWeights`, `us9-companion.spec.ts`)
