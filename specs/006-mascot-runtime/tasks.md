# Tasks: Mascot Runtime

- [x] T001 Settings: `mascotEnabled` + `mascotOnMobile` in `SiteSettings`, mapper, forward migration, payload types
- [x] T002 `src/lib/mascot/rig.ts`: part manifest + `solvePose()` (+ unit tests)
- [x] T003 `src/lib/mascot/actor.ts`: entrance, follow, wave, leave, yawn (+ unit tests)
- [x] T004 `src/lib/mascot/plan.ts`: plan gate, scroll target mapping, focus avoidance (+ unit tests)
- [x] T005 `src/lib/mascot/perches.ts`: perch geometry + DOM registry (+ unit tests)
- [x] T006 `src/lib/mascot/draw.ts`: placeholder artwork + canvas renderer, optional `/mascot/manifest.json`
- [x] T007 `MascotRuntime.tsx`: rAF loop, cursor look, appearance, avoidance, self-degrade, portrait
- [x] T008 `MascotLoader.tsx` + control + `mascot.css` + EN/AR messages, wired in the `[locale]` layout, `data-perch` markers
- [x] T009 Verify: `pnpm typecheck`, `lint`, `check:parity`, `test:unit`; e2e `us9-mascot.spec.ts`
- [x] T010 `validation.md` evidence; owner-gated remote release (migration + deploy) awaits Adham

## Phase 2: Convergence

- [x] T011 Fix RTL portrait mirroring, RTL/desktop control clearance, and frame-budget warmup reset in `src/components/mascot/MascotRuntime.tsx` per Constitution II & FR-013/FR-016 (contradicts)
- [x] T012 Persist degraded fallback in `sessionStorage` and hide on very short viewports (< 420 px) in `src/lib/mascot/plan.ts` and `src/components/mascot/MascotLoader.tsx` per FR-016 & Edge Cases (partial)
- [x] T013 Add `IntersectionObserver`, attribute observation, `scrollend`/sync measure, and active registry accessor (`getActivePerchRegistry` + `window.__mascotPerches`) in `src/lib/mascot/perches.ts` and `src/components/mascot/MascotRuntime.tsx` per FR-012, US4 & SC-006 (partial)
- [x] T014 Document the 15-part rig manifest and art drop-in workflow in `specs/006-mascot-runtime/quickstart.md` per FR-018 (missing)
- [x] T015 Fix Arabic label typo in `src/globals/SiteSettings.ts`, wrap mascot control in a labelled `<aside>` landmark with bilingual `mascot.regionLabel` in `messages/{en,ar}.json`, `layout.tsx`, `MascotLoader.tsx`, `mascot.css`, and add settings unit tests in `tests/unit/public-settings.test.ts` per Constitution II/V & FR-014/FR-015 (partial)
- [x] T016 Expand `tests/unit/mascot.test.ts` and `tests/e2e/us9-mascot.spec.ts` (SC-005 tab stops, LTR/RTL scroll locomotion, lamp toggle, focus avoidance, SC-006 perch accuracy, SC-007 axe with mascot active) and pass full local gates (`typecheck`, `lint`, `check:parity`, `test:unit`, `test:int`, e2e suites) per SC-003/SC-005/SC-006/SC-007 (partial)
- [x] T017 Merge `feat/006-mascot-runtime` to `master`, push, run `cloudflare.yml` deploy (remote D1 migrations + Worker), run `pnpm seed:starter:remote` for empty `books`, verify preview (HTTP, e2e, LHCI), and close 005 `T047` + 006 `validation.md` + `AGENTS.md` (partial)
