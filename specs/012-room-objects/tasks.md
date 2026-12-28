# Tasks: Content Lives on the Room's Objects

- [X] T001 Object cameras and placement in src/lib/studio-scene.ts with unit tests
- [X] T002 Approach, glue and hand-over in src/components/studio/studio-day-runtime.ts
- [X] T003 [US1] Painted board stand-in and textures in scripts/prepare-scene.py
- [X] T004 [US1] src/components/studio/ServiceBoard.tsx with the process string; tests
- [X] T005 [US2] src/components/studio/ProjectMonitor.tsx with the liquid drag; tests
- [X] T006 [US3] src/components/studio/ExperienceFrames.tsx; tests
- [X] T007 [US4] Envelope and mailbox on the contact form; tests
- [X] T008 Checks in both languages, phone, night, reduced motion, no JavaScript; validation.md
- [X] T009 [US5] Objects on Services, case studies and About in src/components/portfolio/ and src/styles/globals.css

## Adham's feedback, 2026-12-26 (details in docs/rnd/07-handoff-2026-12-26.md)

- [X] T010 [US2] Rebuild the projects computer so heading, screen and controls fit any window height, with one sharp frame, in src/components/studio/ProjectMonitor.tsx
- [X] T011 Ink on every main heading, on Home and the inner pages
- [X] T012 "Full-stack developer" in messages, seeds, local content and sharing pictures
- [X] T013 Stronger Work ring that keeps turning by itself, in src/components/portfolio/WorkOrbit.tsx
- [X] T014 [US1] Services board fits the window height, in src/components/studio/ServiceBoard.tsx

## Adham's second round, 2026-12-26 (screenshots at 1737 px)

- [X] T015 [US2] Leaving the computer: it must stand on the desk (stand, desk, chair), never float over the chair, in src/components/studio/studio-day-runtime.ts
- [X] T016 The street wall covers the view at every mouse position and window size, in src/lib/studio-scene.ts
- [X] T017 His shadow follows his pose, place and the light instead of one fixed drawing, in scripts/prepare-figures.py and studio-day-runtime.ts
- [X] T018 A cursor of its own over ink words, in src/components/studio/ink-cursor.ts
- [X] T019 Remove the FAQ and Privacy pills from the footer; both pages stay reachable where they are needed
- [X] T020 Another icon beside Services in the header
- [X] T021 A better way to show one project in the list on Work
- [X] T022 About page redesigned
- [X] T023 About as one gallery wall he walks along with the scroll (`src/components/about/AboutGallery.tsx`, `src/lib/gallery.ts`); plain page on small screens, reduced motion, no JavaScript and texts too tall for the wall

## Design council, round 1 of Home, 2026-12-26 (baseline: GLM 6–7, OpenCode 6, agy 5–6)

- [X] T024 Close-up objects painted by the artist instead of drawn with CSS: bookcase, computer, cork board, four papers, letter, frames (`art/briefs/013-near-objects.txt`, `scripts/prepare-near.py`, `public/studio/near/`)
- [X] T025 [US4] Skills on the top shelves of the room's own bookcase, one case and not two (`ROOM_OBJECTS.shelves` in src/lib/studio-scene.ts)
- [X] T026 [US1] Whole sentences on the service notes, never cut (src/lib/note-opening.ts)
- [X] T027 The welcome on bare wall beside him; on a phone it is a sheet he holds under his face
- [X] T028 The last letter: painted paper, clear of him and of the header, one copy sign beside the address; on a phone his face and shoulders stand above it (`farewellPose`)
- [X] T029 [US3] Frames re-hung, sized to their text
- [X] T030 A quiet line at the opening that says the page goes inside

## Design council, round 2 of Home, 2026-12-27 (round 1 kept: GLM 8, OpenCode 7, agy 6)

- [X] T031 One shadow by the door once the lamp is lit (`turnCast` in studio-day-runtime.ts)
- [X] T032 [US1] "Start your project" on the board, beside the way to every service, in src/components/studio/ServiceBoard.tsx
- [X] T033 Window light across the wall behind the board and the frames (`scripts/prepare-window-light.py`, `SUN_PATCH`)
- [X] T034 Projects heading inked on a strip of paper; the project link is a button
- [X] T035 The wall goes on above its painting: no black band over the bookcase on a phone at night (`scripts/clean-wall.py`)
- [X] T036 An open book or note always takes clicks, also while the camera still travels
- [X] T037 Wider skill books on phones; darker small print; one kind of digit in Arabic

## Inner pages in the same room, 2026-12-27 (round 2 kept: OpenCode 7, agy 7)

- [X] T038 Every inner page opens on the painted room with its intro on a sheet of paper (`.page-vista`, `PageIntro.tsx`, `scripts/generate-wall-edges.py`)
- [X] T039 The contact form is written on paper, with cream fields by day and by night
- [X] T040 A case study's cover stands on the painted computer (`.monitor-standing` in CaseStudyView.tsx)
- [X] T041 The animation library loads in one step and the reveals are set up in the next, for a shorter first freeze on Home (StudioMotionLoader.tsx)

## Judges' notes on the inner pages and Adham's on Home, 2026-12-27

- [X] T042 Library: painted spines, a plant and a globe, a name on every shelf (`scripts/prepare-library.py`, HomeBookcase.tsx)
- [X] T043 Books rise in turn when first seen and one stays half out; the open book is paper with a ribbon (OpenBook.tsx)
- [X] T044 [US3] Experience as an exhibition: a sheet about the role and a framed painting per piece of work (ExperienceFrames.tsx, `public/studio/near/work-*.webp`)
- [X] T045 Case study: title and computer side by side, a way back to Work, neighbours as two sheets
- [X] T046 Services: each offer leads to the form with its name written
- [X] T047 Contact and Resume: address at once, one clear PDF button, shorter openings
- [X] T048 Contact stays in the phone header; no half lines above the header
- [X] T049 Inner pages: the painted room ends in a torn sheet, not a straight line (`scripts/prepare-torn-edge.py`, globals.css `.page-vista::after`)
- [X] T050 [US3] The Experience sheet came out empty on a real graphics card: paper and shadow on their own layer, away from the words (globals.css `.exhibition-who::before`)
- [X] T051 About's shelf has its painted covers back and a painted plank; both shelves share `volumeStyle` (bookcase.ts, BookRow.tsx, `scripts/prepare-plank.py`)
- [X] T052 [US3] The exhibition takes the length of its wall: larger pictures and words, the sheet leads (judge's note, globals.css `.exhibition`)
- [X] T053 The bookcase ends on a board of its own and the painted one behind it goes out of sight; each Experience card leads with what the work is (judge's notes; StudioScene.tsx, `scripts/prepare-case-base.py`, ExperienceFrames.tsx)
- [X] T054 [US3] The paintings stand on one ledge under "What I do there", so nobody takes them for three jobs (all three judges; ExperienceFrames.tsx)
- [X] T055 [US2] A slip of paper, "Open me", on the book that stands out (HomeBookcase.tsx `.volume-tag`)
- [X] T056 Adham is from Ismailia, not Cairo (his correction, 2026-12-27; messages/en.json, messages/ar.json)

## Adham's notes, 2026-12-28

- [X] T057 The section's name is written large on the wall while the camera walks up to it, and the painting runs out into bare wall behind the words (WallTitle.tsx, globals.css `.wall-title`)
- [X] T058 Every section's name over its object is inked on a strip of paper, as "Featured projects" was (globals.css `.room-object .station-heading`)
