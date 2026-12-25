# Validation: 008 — Companion sound

| Requirement | Evidence |
|---|---|
| FR-001, FR-002 (off by default, no autoplay) | `tests/e2e/us12-sound.spec.ts`, `tests/unit/sound.test.ts` |
| FR-003 (short, quiet, no files) | `tests/unit/sound.test.ts` checks every effect's length and gain |
| FR-004 (only matching lines speak) | `tests/unit/companion-voice.test.ts` |
| FR-005 (bilingual label) | `pnpm check:parity` |

CI run 51687608561 passed all six jobs on 2026-12-25 before the merge to `master`. Later runs are listed in [../005-studio-immersion/validation.md](../005-studio-immersion/validation.md).

**Not checked:** nobody has judged how the ten clips sound. Adham should listen to them once.
