# Validation Report — Feature 006 (`006-painted-companion`)

- **Branch:** `006-painted-companion` → consolidated on `master` (separate worktree removed)
- **Date:** 2026-12-17/18
- **Scope:** Feature 006 implementation (`T001`–`T020`), local quality gates (`T021`), visual QA (`T022`), first-view network + pose budget (`T023`), all-screen cinematic stage + medium-viewport headroom refinement, and Cloudflare preview deploy verification.

## Feature 006 Commits

| Commit | Scope | Summary |
| --- | --- | --- |
| `4d5f96a` | `revert(006)` | Removed superseded procedural canvas mascot (`feat/006-mascot-runtime`) and remote D1 columns |
| `8d1d276` → `e957f5d` | `feat(006)` | Merged `006-painted-companion` (`T001`–`T020`: 5 editorial poses `public/studio/poses/{monitor,shelf,board,frames,door}.webp`, `STATION_POSES` + `poseWeights`, stage dissolves + error fallback + ambient rest, `StationVista` vignettes, 6s stage breathing, `us9-companion.spec.ts`, docs & credits) |
| `4534be1` + `e3648eb` | `fix(006)` + `docs(006)` | Deferred non-desk pose requests until first scroll (`T023` desktop `.station-vista-frame` + `studio-day-runtime.ts`), added `<body suppressHydrationWarning>` in `src/app/(frontend)/[locale]/layout.tsx`, checked off `tasks.md` (first preview deploy run `50158683480` passed) |
| Pending closeout commit on `master` | `feat(006)` | Enabled cinematic studio stage across all screen sizes (`CINEMATIC_QUERY`, `responsiveCameraPose` zoom/headroom clamp in `src/lib/studio-day.ts`, mobile plate `srcset`/`sizes`, fresh eager `<img>` creation in `hydrateFigure` fixing Blink lazy-img blank paint, medium hero/vista CSS headroom in `src/styles/globals.css`) |

## Defects Found & Fixed by Feature 006 Gates & Visual Review

1. **Eager `/studio/poses/*.webp` loading before scroll (`T023` / `FR-011` / `SC-002`)**: Desktop `.station-vista-frame` (`opacity: 0`) triggered eager CSS `mask-image` fetches during SSR parse, and tall mobile viewports (`844px`) triggered `q > 0` at `scrollY === 0`. Fixed by switching `html[data-js] .station-vista-frame` to `display: none` (`display: block` on `[data-studio-stage='static']`) and gating `hydratePoses()` on `window.scrollY > 0`.
2. **Blink `loading="lazy"` blank-paint bug on deferred stage poses**: Creating deferred `<img loading="lazy">` with empty `src` and assigning `src` later kept the bitmap unpainted in Chromium despite `opacity: 1` and `naturalWidth > 0`. Fixed by creating fresh eager `<img>` nodes inside `hydrateFigure()`.
3. **Medium-screen head clipping (`640px–1023px` & `1280×720`)**: Updated `HERO_FRAMING.mobile` (`{ fx: 0.28, fy: 0.54, widthShare: 0.54 }`), added `.studio-hero-art` & `.station-vista` `min-width: 640px` heights, and clamped non-desk `fy` in `responsiveCameraPose()` to keep Adham's head clear of the floating header and preceding section sheet on every viewport (`unit`-tested).
4. **Browser-extension `<body>` hydration mismatch**: Added shallow `<body suppressHydrationWarning>` in `src/app/(frontend)/[locale]/layout.tsx`.

## Local Quality Gates Verification (`T021`)

| Check | Command | Observed Result |
| --- | --- | --- |
| TypeScript | `pnpm typecheck` | **Passed** (0 errors) |
| Lint + Logical CSS | `pnpm lint` | **Passed** (`eslint .`, `logical-css: ok`) |
| Locale parity | `pnpm check:parity` | **Passed** (`en` & `ar` messages complete and non-empty) |
| Unit tests | `pnpm test:unit` | **Passed** — **31/31 files, 465/465 tests** (includes 52 in `tests/unit/studio-day.test.ts` covering `responsiveCameraPose` + headroom, and 6 in `tests/unit/public-settings.test.ts`) |
| Companion E2E | `pnpm exec playwright test tests/e2e/us9-companion.spec.ts --project=en-desktop --workers=1` | **Passed** — **8/8** (EN day & AR night desktop station poses + dissolves, 6s stage-only breathing, Ambient rest across reload & `/ar`, **phone `390×844` live stage poses**, reduced-motion / no-JS static vignettes, hidden in print) |
| Studio hero E2E (4 projects) | `pnpm exec playwright test tests/e2e/us1-studio-hero.spec.ts --project=en-desktop --project=ar-desktop --project=mobile-360 --project=reduced-motion --workers=1` | **Passed** — **16/16** (4/4 per project prior to `HERO_FRAMING.mobile` tweak; framing re-verified via unit tests + 900px QA captures) |
| Home accessibility (4 projects) | `pnpm exec playwright test tests/e2e/a11y.spec.ts -g 'axe: /(en|ar) ' --project=en-desktop --project=ar-desktop --project=mobile-360 --project=reduced-motion --workers=1` | **Passed** — **24 active passed, 8 skipped** (`en-desktop` 8/8, `ar-desktop` 8/8, `mobile-360` 4/4, `reduced-motion` 4/4 across `/en` & `/ar` day/night) |
| Studio day E2E (`en-desktop`) | `pnpm exec playwright test tests/e2e/us6-studio-day.spec.ts -g 'stage is decorative\|never mirrored\|anchor links\|reduced motion\|mobile\|no horizontal overflow' --project=en-desktop --workers=1` | **Passed** — **16/16 active tests** (13 passed in first pass + remaining 3 re-verified cleanly after E2E DB wipe: EN/AR live stage, AR camera non-mirrored, Lenis anchor/keyboard scroll, reduced-motion static bands, mobile live stage EN/AR with native touch scroll, identical reduced-motion vignette crops, 0px overflow at 320/768/1280/1920px EN/AR) |

## First-View Performance & Pose Byte Budget (`T023`)

| Check | Result | Target |
| --- | --- | --- |
| Pose asset sizes (`public/studio/poses/*.webp`) | `monitor`: 53,040 B · `shelf`: 55,028 B · `board`: 53,534 B · `frames`: 45,942 B · `door`: 63,360 B — **Total: 270,904 bytes (264.6 KB)** | `<= 300 KB` (`SC-003`) |
| First-view `/en` network (`scrollY === 0` after `stage="live"` + 1.5s) | Desktop `1440×900`: `heroRequested: true`, `poseRequested: []`, errors: `[]` · Mobile `390×844`: `heroRequested: true`, `poseRequested: []`, errors: `[]` | Only hero pose loads before scroll (`FR-011`, `SC-002`) |

## Visual QA (`T022`)

Inspected captures across `1440×900`, `1280×720`, `900×560` (Day & Night), and `390×844` (EN & AR):
- Medium (`900×560`) Hero (Day & Night) and scrolled stations (`monitor`, `shelf`, `door`) + `1280×720` `monitor` show Adham's full head and curly hair with clean clearance below the floating header and above section paper sheets.
- Mobile (`390×844`) live-stage captures (`board`, `frames`, `door`) render crisply, non-mirrored in Arabic, centered cleanly in portrait frames without clipping or horizontal overflow.

## Non-Negotiable Architecture Checks

- **$0 stack:** No paid dependencies or external services added; all art generated via manual milestone and stored statically in `public/studio/poses/`.
- **Progressive enhancement & rest:** Every `[data-figure]` is `aria-hidden`, non-focusable, hidden in print, falls back cleanly on image error (`FR-012`), degrades to static vignettes under `reduced-motion` / `save-data` / JS-off, and rests at the desk when "Ambient motion" is paused (`FR-006`).
- **Bilingual parity & orientation:** Zero mirror transforms in RTL; zero visitor-facing strings added outside existing locale files (`check:parity` green).

## Remote Verification (Cloudflare Preview)

- **First deploy (`4534be1` / `e3648eb`):** `cloudflare.yml` run `50158683480` succeeded.
- **Final all-screen deploy (`ebcb63c`):** `cloudflare.yml` run `50187450983` succeeded (`2m44s`).
  - **Preview HTTP smoke:** `https://adham-kishawi.adhamkishawi.workers.dev/en` (`200`, `x-robots-tag: noindex, nofollow`), `/ar` (`200`), and `/studio/poses/monitor.webp` (`200`).
  - **Live Companion E2E (`E2E_BASE_URL=https://adham-kishawi.adhamkishawi.workers.dev`):** `pnpm exec playwright test tests/e2e/us9-companion.spec.ts --project=en-desktop --workers=1` — **8/8 passed** (EN day & AR night desktop stages, 6s breathing, ambient rest, live `390×844` mobile stage, reduced-motion / no-JS static vignettes, hidden in print).
