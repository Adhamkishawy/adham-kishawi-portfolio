# Tasks: 007b — Alive in Motion

The tasks were reconstructed on 2026-12-23 from the branch history. The commit for each task is in brackets.

## Phase 1: Engine on the existing sprites

- [X] T001 Add the Canvas-2D strip soft-warp math and the per-pose landmarks in `src/lib/companion-warp.ts`, with unit tests in `tests/unit/companion-warp.test.ts` [b93f074]
- [X] T002 Wire the warp canvas into the dock (`src/components/companion/MascotWarpCanvas.tsx`, `CompanionDock.tsx`) [7e19ea8]
- [X] T003 Add the action-gated "On Twos" frame sequence engine and the lazy per-action loader in `src/lib/companion-sequences.ts`, with unit tests [abc05e0]
- [X] T004 Add e2e checks: the warp canvas on desktop, and a still `img` in the calm modes, in `tests/e2e/us10-companion-dock.spec.ts` [8857088]

## Phase 2: Painted frames

- [X] T005 Draw the mannequin guide sheets for the walk, then for sit, jump and fall, in `art/007b-frames/guides/` [9457e8c, 4ea20c5]
- [X] T006 Promote the approved 8-frame walk cycle into the dock [f9bc022]
- [X] T007 Add the alpha-matting and QA processor for the sit, jump and fall frames (`art/007b-frames/process_actions.py`) [7ab328f]
- [X] T008 Promote the 19 sit, jump and fall frames [a94b501], then the 6 fall-recovery in-betweens (8 → 14 frames) [74c74d9]
- [X] T009 Even out the skin tone across the 29 sprites so they match idle [7a4dd97]

## Phase 3: Acting and timing

- [X] T010 Stitch the warp strips and clean up non-walk action playback [34870b7]
- [X] T011 Add 60 fps physical acting curves, the On-Twos timing and the resting micro-life [d8362a1, f1e2825]
- [X] T012 Keep auto-perching clear of header and dock headroom [771d326]
- [X] T013 Fix the first-appearance wave glitch with a locked-body wrist wave [cabb5f3]
- [X] T014 Smooth the sit, stand, perch and get-up pacing with continuous easing [3769fd6]

## Phase 4: Craft pass (shipped on the same branch)

- [X] T015 [US3] Add the instant bilingual FAQ search (`src/lib/faq-search.ts`, `FaqSearch.tsx`), with unit tests [b43cf2f]
- [X] T016 [US3] Add the painted studio OG image and the bilingual OpenGraph and Twitter metadata (`src/lib/metadata.ts`), with unit tests [b3b1fbd]
- [X] T017 [US3] Polish the editorial craft on Services, About, the timeline, case studies, FAQ, the 404 page and the empty states [1187721, fd710c7]

## Phase 5: Close

- [X] T018 Push the branch (it had been local only) and keep the source art. Ignore the derived and rejected art, and the build reference made from private photos [2026-12-23]
- [X] T019 Add CI (`.github/workflows/ci.yml`) so every gate and the full e2e suite run on GitHub runners [2026-12-23]
- [X] T020 Independent code review of the branch diff; fix the findings [1e84cd2]
- [ ] T021 All CI gates green on the branch; record the evidence in `validation.md`
- [ ] T022 Merge into `master` and push. The deploy stays with Adham (`cloudflare.yml`).
