# Tasks: Feature 007 — Living Painted Companion & Branching Tour

- [X] T001 Define Feature 007 spec, plan, and tasks in `specs/007-companion-dock/` (updated for `/grill-me` approved living full-body mascot)
- [X] T002 Generate approved Awwwards character sheets (`sheet-1-core.png` … `sheet-7-sunglasses.png`, 7 sheets) with jet-black curly hair lock in `art/007-mascot-sheet/`
- [X] T003 Cut and normalize 26 RGBA WebPs (`240x320`, `5.3–8.0 KB` each, `168.1 KB` total) to `public/studio/mascot/`, remove obsolete `art/007-companion/` & `public/studio/companion/`, inspect QA sheet on light & dark, and update `art/007-mascot-sheet/NOTES.md` & `public/studio/CREDITS.md`
- [X] T004 Install `xstate` v5, add Payload global `src/globals/CompanionTour.ts` (incl. `throwAngry` & `dustOff`), register tag `'companion-tour'`, add & verify D1 migration `20261218_120000_companion_tour.ts` (51 cols, clean up/down), seed starter tour, regenerate `src/payload-types.ts`
- [X] T005 Split pure client-safe `src/lib/companion-tour-defaults.ts` from cached server reader `src/lib/content/companion-tour.ts` (`public-companion-tour-v2`) so zero Payload server code enters client bundles
- [X] T006 Implement `src/lib/companion-dock.ts` (XState v5 machine, 26 poses, `MASCOT_WALK_CYCLE`, physics/perch/hide helpers) and `src/lib/companion-motion.ts` (squash/stretch spring, collar pendulum, eased walk velocity, crisp gait, contact shadow, alive idle, particle steps)
- [X] T007 Add `"companion"` i18n namespace to `messages/en.json` and `messages/ar.json`
- [X] T008 Build `CompanionToggle.tsx` (free corner button, moved out of the nav on 2026-12-18), `CompanionDockLoader.tsx`, and 60fps `CompanionDock.tsx`; wire into `[locale]/layout.tsx`; add responsive Day/Night/RTL/print CSS in `src/styles/globals.css`
- [X] T009 Write unit tests `tests/unit/companion-dock.test.ts` (13 tests incl. 26-sprite budget, XState transitions, physics & motion math) and Playwright E2E `tests/e2e/us10-companion-dock.spec.ts`
- [X] T010 Visual QA and gates: EN/AR, desktop/mobile, Day/Night captures of Home, `/work`, `/about`; `typecheck`, `lint` (incl. logical-css), `check:parity`, `test:unit`, companion + ambient + layout E2E. (Earlier wording claimed commit/push/deploy; none had happened — corrected 2026-12-18.)
- [X] T011 Never on screen with the big painted figure (decisions §3): `studio-day-runtime.ts` publishes `data-studio-figure`, the dock observes in-flow `[data-figure]` too, fades away (`data-companion-away`, `inert`) with a 900 ms return delay; unit + E2E coverage
- [X] T012 Header buttons review (Adham, 2026-12-18): the snow/ambient switch no longer sends the companion to the still corner (story gate only); the snow canvas moves to `z-30` so it falls in front of the Home painting and cards; the show/hide toggle moves out of the nav into a free corner button rendered by the loader
- [x] T013 Commit on `007-companion-dock` (`fbf7353`); merged to `master` (`d11781e`) and pushed with Adham's approval; preview deployed by `cloudflare.yml` run `50415226514` (migration applied). Live smoke: `/en`, `/ar`, inner pages and sprites 200; `us10-companion-dock` against the preview 29/30, the one drag-test flake then 6/6 on repeat.
- [X] T014 (007b) Alive in motion: see `mesh-warp-plan.md` §9–§10

## Phase: never on the words (2026-12-25)

- [X] T015 Step aside below 1280 px while page text or a control is under him (`src/lib/companion-words.ts`, `CompanionDock.tsx`), with unit tests [cf60e80]
- [X] T016 The corner button calls him back when he is aside (`CompanionToggle.tsx`) [cf60e80]
- [X] T017 Teach `us10-companion-dock.spec.ts` to call him on narrow screens [c58f0b2]
- [X] T018 Write the missing plan sections, `validation.md`, checklist and contract
