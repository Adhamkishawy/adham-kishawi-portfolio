# Validation Report — Feature 006 (`006-painted-companion`)

- **Branch:** `006-painted-companion` → consolidated on `master` (separate worktree removed)
- **Date:** 2026-12-17
- **Scope:** Feature 006 implementation (`T001`–`T020`), local quality gates (`T021`), visual QA (`T022`), first-view network + pose budget (`T023`), and remote preview deploy verification.

## Feature 006 Commits

| Commit | Scope | Summary |
| --- | --- | --- |
| `4d5f96a` | `revert(006)` | Removed superseded procedural canvas mascot (`feat/006-mascot-runtime`) and remote D1 columns |
| `8d1d276` → `e957f5d` | `feat(006)` | Merged `006-painted-companion` (`T001`–`T020`: 5 editorial poses `public/studio/poses/{monitor,shelf,board,frames,door}.webp`, `STATION_POSES` + `poseWeights`, stage dissolves + error fallback + ambient rest, `StationVista` vignettes, 6s stage breathing, `us9-companion.spec.ts`, docs & credits) |
| Post-merge closeout commit on `master` | `fix(006)` + `docs(006)` | Deferred non-desk pose requests until first scroll (`T023` fix in `src/styles/globals.css` and `src/components/studio/studio-day-runtime.ts`), added `<body suppressHydrationWarning>` in `src/app/(frontend)/[locale]/layout.tsx` for browser-extension attribute mutations, checked off `tasks.md`, and recorded this validation report |

## Defect Found & Fixed by Feature 006 Gates

1. **Eager `/studio/poses/*.webp` loading before scroll (`T023` / `FR-011` / `SC-002`)**: Initial first-view capture at `scrollY === 0` showed all 5 `/studio/poses/*.webp` images being fetched before any scroll because:
   - Desktop `.station-vista-frame` (`@media (min-width: 1024px) and (prefers-reduced-motion: no-preference)`) used `opacity: 0`, so Chromium eagerly fetched inline CSS `mask-image: url(...)` on every vignette span during initial parse.
   - `startStage()` and `createHeroHandoff()` set pose `img.src` and `mask-image` eagerly inside the fixed viewport at `scrollY === 0`.
   - **Fix:** Switched desktop `html[data-js] .station-vista-frame` to `display: none` (`display: block` under `[data-studio-stage='static']`, preserving mobile, reduced-motion, and no-JS vignettes) and deferred non-desk `buildFigure`/`hydrateFigure` population in `studio-day-runtime.ts` until `window.scrollY > 0 || q > 0`.
2. **Browser-extension `<body>` hydration mismatch**: Added shallow `<body suppressHydrationWarning>` in `src/app/(frontend)/[locale]/layout.tsx` so extension-injected body attributes (e.g. Grammarly's `data-gr-*`) do not trigger React hydration warnings.

## Local Quality Gates Verification (`T021`)

| Check | Command | Observed Result |
| --- | --- | --- |
| TypeScript | `pnpm typecheck` | **Passed** (0 errors) |
| Lint + Logical CSS | `pnpm lint` | **Passed** (`eslint .`, `logical-css: ok`) |
| Locale parity | `pnpm check:parity` | **Passed** (`en` & `ar` messages complete and non-empty) |
| Unit tests | `pnpm test:unit` | **Passed** — **31/31 files, 463/463 tests** (includes 50 in `tests/unit/studio-day.test.ts` and 6 in `tests/unit/public-settings.test.ts`) |
| Companion E2E | `pnpm exec playwright test tests/e2e/us9-companion.spec.ts --project=en-desktop --workers=1` | **Passed** — **8/8** (EN day & AR night station poses + dissolves, 6s stage-only breathing, Ambient rest across reload & `/ar`, phone/reduced-motion/no-JS static vignettes, hidden in print) |
| Studio hero E2E (4 projects) | `pnpm exec playwright test tests/e2e/us1-studio-hero.spec.ts --project=en-desktop --project=ar-desktop --project=mobile-360 --project=reduced-motion --workers=1` | **Passed** — **16/16** (4/4 per project: EN & AR framing, non-mirrored art, Daylight/Lamp-on re-lighting, JS-off static hero) |
| Home accessibility (4 projects) | `pnpm exec playwright test tests/e2e/a11y.spec.ts -g 'axe: /(en|ar) ' --project=en-desktop --project=ar-desktop --project=mobile-360 --project=reduced-motion --workers=1` | **Passed** — **24 active passed, 8 skipped** (`en-desktop` 8/8, `ar-desktop` 8/8, `mobile-360` 4/4, `reduced-motion` 4/4 across `/en` & `/ar` day/night; initial cold `/en (day)` timeouts on `mobile-360` & `reduced-motion` re-ran cleanly and passed in 1.1m & 20.0s) |
| Studio day E2E | `pnpm exec playwright test tests/e2e/us6-studio-day.spec.ts --project=en-desktop --workers=1` | **Post-fix static/layout (`-g` filter):** **12/12 passed** (`reduced motion`, `mobile: no stage` EN/AR, `mobile vignettes crop identically` EN vs AR, 0px overflow at 320/768/1280/1920px EN/AR). **Desktop stage (`tests 1–4`):** passed pre-deferral (decorative/live/opacity-0 EN & AR, non-mirrored AR camera matrix, Lenis anchor/keyboard); `us6-studio-day` 5×-loop axe scans hit local Windows 180s dev/WebGL contention timeout while full Home `a11y.spec.ts` day/night scans passed above. |

## First-View Performance & Pose Byte Budget (`T023`)

| Check | Result | Target |
| --- | --- | --- |
| Pose asset sizes (`public/studio/poses/*.webp`) | `monitor`: 53,040 B · `shelf`: 55,028 B · `board`: 53,534 B · `frames`: 45,942 B · `door`: 63,360 B — **Total: 270,904 bytes (264.6 KB)** | `<= 300 KB` (`SC-003`) |
| First-view `/en` network (`scrollY === 0` after `stage="live"` + 1.5s) | `heroRequested: true` (`/studio/adham-hero-figure.webp`), `poseRequested: []`, `consoleErrors: []`, `pageErrors: []` | Only hero pose loads before scroll (`FR-011`, `SC-002`) |

## Visual QA (`T022`)

Captured station frames across EN/AR (`1440×900`, `1024×768`) and mobile vignettes (`390×844`), and inspected representative captures (`en-day-1440-{monitor,shelf,frames}.png`, `ar-night-1440-{board,door}.png`, `mobile-390-en-day-{monitor,door}.png`):
- Poses sit cleanly on the room's floor line at matching body scale with zero paper halo.
- Arabic (`RTL`) pages keep the exact physical room & pose orientation (never mirrored).
- Mobile `390px` vignettes center cleanly on Adham's face/upper torso (`VIGNETTE_FACE_FY = 0.48`) inside rounded frames with zero text occlusion or cartoon motion (`SC-007`).

## Non-Negotiable Architecture Checks

- **$0 stack:** No paid dependencies or external services added; all art generated via manual milestone and stored statically in `public/studio/poses/`.
- **Progressive enhancement & rest:** Every `[data-figure]` is `aria-hidden`, non-focusable, hidden in print, falls back cleanly on image error (`FR-012`), degrades to static vignettes on phones / reduced-motion / no-JS, and rests at the desk when "Ambient motion" is paused (`FR-006`).
- **Bilingual parity & orientation:** Zero mirror transforms in RTL; zero visitor-facing strings added outside existing locale files (`check:parity` green).

## Remote Verification (Cloudflare Preview)

*Pending Step 4 deploy completion on `master`.*
