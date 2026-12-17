# Validation: 006 Mascot Runtime

**Date**: 2026-12-17 | **Branch**: `feat/006-mascot-runtime`

| Check | Result |
|---|---|
| `pnpm typecheck` | pass (`tsc --noEmit` exit 0) |
| `pnpm lint` | pass (ESLint 0 errors + `logical-css: ok`) |
| `pnpm check:parity` | pass (`mascot.rest`, `mascot.call`, `mascot.regionLabel` in EN + AR) |
| `pnpm test:unit` | pass (32 files, 482 tests — includes 26 in `tests/unit/mascot.test.ts` + 7 in `tests/unit/public-settings.test.ts`) |
| `pnpm test:int` | pass (7 files, 64 tests — includes migration & `SiteSettings` validation) |
| e2e `us9-mascot.spec.ts` (`en-desktop`, `ar-desktop`, `reduced-motion`, `mobile-360`, `--workers=2`) | 17 passed, 27 skipped by project design |
| e2e `storage-blocked.spec.ts` + `layout.spec.ts` (`en-desktop`, `ar-desktop`, `--workers=2`) | 148 passed |
| e2e `a11y.spec.ts` (`en-desktop`, `reduced-motion`, `mobile-360`, `--workers=2`) | 92 passed, 112 skipped by project design (0 serious/critical violations) |

## Covered
- **FR-001/002/003/016**: idle-deferred runtime, `aria-hidden` + `pointer-events:none` canvas, `<aside>` landmark (`mascot.regionLabel`), short-viewport (`< 420 px`) hide, session-persisted degraded fallback (`mascot-degraded`), frame-budget warmup reset, silent fallbacks (`e2e`).
- **FR-009/SC-005**: rest/call control, `<= 2` tab-stop keyboard reachability + `Enter` toggle, persistence across reload, bilingual accessible name (`e2e`).
- **FR-010/SC-004**: reduced motion → still portrait, no live canvas (`e2e`).
- **FR-011/US3**: focus avoidance steps the figure clear of focused inputs (`e2e` + unit).
- **FR-012/US4/SC-006**: `PerchRegistry` with `ResizeObserver`, `IntersectionObserver`, attribute observation, `scrollend`, `measureNow()`, and `window.__mascotPerches` verified within `<= 2 px` on `hero-stage` and `footer`, plus unavailable when off-screen (`e2e` + unit).
- **FR-013**: static portrait never mirrored in RTL; track clearance computed dynamically per `dir` and control width (`MascotRuntime.tsx` + `e2e`).
- **FR-015**: mobile off by default (`e2e`); settings `mascotEnabled` + `mascotOnMobile` tested in `public-settings.test.ts` + migration `20261217_150000_mascot_settings`.
- **FR-018**: `specs/006-mascot-runtime/quickstart.md` documents the 15-part rig manifest and `public/mascot/manifest.json` zero-code drop-in workflow.
- **SC-007**: axe scan with live mascot active passes with 0 serious/critical violations in EN and AR (`e2e`).

## Remaining (Owner-approved remote release, T017 + 005 T047)
- Merge `feat/006-mascot-runtime` to `master`, push, run `cloudflare.yml` (`action=deploy`), run `pnpm seed:starter:remote` for empty `books`, verify preview HTTP + E2E + LHCI.
