# Validation: 006 Mascot Runtime

**Date**: 2026-12-17 | **Branch**: `feat/006-mascot-runtime`

| Check | Result |
|---|---|
| `tsc --noEmit` | pass |
| `eslint` on mascot code | pass (the full-repo run's only 2 errors were fixed) |
| `pnpm check:parity` | pass (`mascot.rest` / `mascot.call` in EN + AR) |
| `pnpm test:unit` | 32 files, 481 tests pass (26 new in `tests/unit/mascot.test.ts`) |
| e2e `us9-mascot.spec.ts` (en-desktop, ar-desktop, reduced-motion, mobile-360) | 8 passed, 12 skipped by project design |

## Covered
- FR-001/002/003/016: idle-deferred runtime, `aria-hidden` + `pointer-events:none` canvas, silent fallbacks (e2e).
- FR-009/SC-005: rest/call control, persistence across reload, bilingual accessible name (e2e).
- FR-010/SC-004: reduced motion → still portrait, no live canvas (e2e).
- FR-015: mobile off by default (e2e); settings `mascotEnabled` + `mascotOnMobile`, migration `20261217_150000_mascot_settings`.
- FR-004/006/007/008/011/012 logic: rig solver, entrance/follow/leave/yawn, lamp accessories, focus avoidance, scroll→target mapping, perch geometry (unit).

## Not yet verified (owner/visual follow-ups)
- Visual quality of the placeholder art and a real-browser look at walking/lamp states (needs eyes on `pnpm dev --port 3100`).
- Lighthouse / LCP-INP-CLS comparison with the mascot on (SC-001) and the 4 ms/frame profile (SC-002) on the preview.
- Axe scan with the mascot active (SC-007).
- **Owner-gated**: remote D1 migration + deploy (with T047) await Adham's approval.
