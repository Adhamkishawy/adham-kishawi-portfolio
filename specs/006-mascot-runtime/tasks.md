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
