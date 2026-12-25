# Validation: 007 — Living painted companion and tour

Updated 2026-12-25 on `feat/visual-review`.

| Requirement | Evidence |
|---|---|
| FR-001 to FR-006, FR-008 | `tests/e2e/us10-companion-dock.spec.ts`; `tests/unit/companion-dock.test.ts` |
| FR-002 | The same spec on Home, and `studio-runtime.test.tsx` (`data-studio-figure`) |
| FR-007 | `tests/unit/companion-words.test.tsx`; the 360 px project of `us10` |
| SC-002 | The axe scans in `us10`, day and night |
| SC-003 | 168.1 KB for the first 26 sprites, checked by a unit test |

CI run links and the final result are in [../005-studio-immersion/validation.md](../005-studio-immersion/validation.md), under "Visual review".

The first release was checked on the preview site on 2026-12-18: `us10` passed 29 of 30, and the drag test that failed passed 6 of 6 on repeat.
