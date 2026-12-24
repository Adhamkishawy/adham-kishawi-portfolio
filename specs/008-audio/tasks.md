# Tasks: 008 — Companion sound (infrastructure)

Built on the `007b-alive-motion` branch on 2026-12-23.

## Phase 1: Engine

- [X] T001 [US1] Sound preference store (off by default, persisted, subscribable) in `src/lib/sound.ts`
- [X] T002 [US1] Synthesized cue recipes and the Web Audio player (`unlockSound`, `armSoundOnFirstGesture`, `playCue`, `suspendSound`) in `src/lib/sound.ts`
- [X] T003 [US2] Voice line player and the empty `VOICE_LINES` registry in `src/lib/sound.ts`
- [X] T004 [P] Unit tests in `tests/unit/sound.test.ts`

## Phase 2: Companion

- [X] T005 [US1] Speaker button in the companion dialog header (`aria-pressed`, `companion.soundLabel` in both locales) in `src/components/companion/CompanionDock.tsx`
- [X] T006 [US1] Cues on dialog open, choices, the Ask box, and activity changes (`activitySoundCue`) in `src/components/companion/CompanionDock.tsx`
- [X] T007 e2e `tests/e2e/us12-sound.spec.ts`

## Phase 3: Verification

- [X] T008 CI green on GitHub (see `specs/007b-alive-motion/validation.md`)
- [X] T009 Merge to `master` with 007b
- [ ] T010 (later, needs Adham) Record the voice lines, add them under `public/audio/voice/{en,ar}/` and list them in `VOICE_LINES`
