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
- [X] T010 Voice lines (amended 2026-12-25: any clear voice, no clone): generate them in `.github/workflows/voice-lines.yml` from `scripts/voice/lines.json`, add the greeting + four reactions under `public/audio/voice/{en,ar}/` and list them in `VOICE_LINES`

## Phase 4: Voice wiring (amendment 2026-12-25)

- [X] T011 [US2] Text-to-clip matching (`voiceLineFor`, default lines only) in `src/lib/companion-voice.ts` with `tests/unit/companion-voice.test.ts`
- [X] T012 [US2] Play the greeting when the dialog opens and the reaction clip when its bubble shows; a new line cuts the previous one, in `src/components/companion/CompanionDock.tsx` and `src/lib/sound.ts`
- [X] T013 CI green on GitHub (run 51687608561, all 6 jobs) and merge `feat/companion-voice` to `master`

## Phase 5: Spec Kit close (2026-12-25)

- [X] T014 Write `plan.md`, `validation.md` and `checklists/requirements.md`
