# Tasks: Into the Painting

## Phase 1: Foundation

- [X] T001 Prototype approved by Adham in prototype/into-the-painting/
- [X] T002 Cut the scene's art, large and small, with scripts/prepare-scene.py into public/studio/scene/

## Phase 2: User Story 1 - Walk in through the window (P1)

- [X] T003 [US1] Scene geometry, entry path and station cameras in src/lib/studio-scene.ts
- [X] T004 [P] [US1] Unit tests in tests/unit/studio-scene.test.ts
- [X] T005 [US1] Server-rendered scene in src/components/studio/StudioScene.tsx and src/styles/globals.css
- [X] T006 [US1] Hero copy on the house wall and the welcome section in src/components/studio/StudioHero.tsx, messages/en.json, messages/ar.json
- [X] T007 [US1] Camera, light, shadows, poses and snow in src/components/studio/studio-day-runtime.ts
- [X] T008 [US1] Remove the flat hero, its hand-off and its styles (StudioHeroArt.tsx, StudioHeroLive.tsx, globals.css)
- [X] T009 [US1] Update the Home specs in tests/e2e/ and tests/unit/
- [X] T010 [US1] Check both languages, phone, night, reduced motion, no JavaScript and frame rate in a real browser

## Phase 3: User Story 2 - His bookcase (P2)

- [X] T011 [US2] Skill books: what the dashboard provides and the demos to try, in src/lib/bookcase.ts
- [X] T012 [US2] Bookcase section on Home in src/components/studio/HomeBookcase.tsx
- [X] T013 [US2] Unit and e2e tests; About links to the bookcase

## Phase 4: User Story 3 - Ink lettering (P2)

- [X] T014 [US3] Ink headings in src/components/studio/InkWords.tsx, first paint without JavaScript
- [X] T015 [US3] Tests for the accessible name and reduced motion

## Phase 5: User Story 4 - Pencil process (P3)

- [X] T016 [US4] Pencil drawings (painted art) and their drawing-in on the process steps

## Phase 6: Polish

- [X] T017 Lighthouse on a production build (validation.md)
- [X] T018 Painted sash, snowy branch and empty bookcase when the image quota returns

## Phase 7: Slow devices (2026-12-28)

- [x] T019 Start Home in small steps: motion and ink wait for the loaded page, the stations are laid out one per frame (src/lib/lay-out-late.ts) and started one by one (`<Activity>`), the ink filters are plain markup, the frost mask stays off the graphics card, the first word of an opening title is on the paper from the first paint
