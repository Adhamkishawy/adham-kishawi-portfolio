# Validation Report — Feature 005 (`005-studio-immersion`)

- **Branch:** `005-studio-immersion`
- **Date:** 2026-12-13
- **Scope:** Feature 005 implementation (`T001`–`T030`) and local gates. Remote verification (CI build + preview deploy, `T031`) pending Adham's approval at the next deploy window.

## Feature 005 Commits

| Commit | Scope | Summary |
| --- | --- | --- |
| `893ed9a` + `b2bb434` + `84c03ae` | `docs(005)` | Specification, clarifications, plan, research, data model, contracts, quickstart, tasks |
| `9b4aaec` | `feat(005)` (`T001`, `T004`, `T005`, `T013`–`T015`, `T026`–`T027`) | gsap dependency, `MotionGate` + `RoomLayer` manifest (unit-tested), blueberry primary tokens + `palette-contrast` guard, decisions/theme-preview amendments, coffee footer |
| `74da123` + `273707d` + `7b1c543` + `82aa417` | `feat(005)` (`T006`–`T011`) | US1 room architecture B (in-flow room, library bookcase, gutter furniture) — the fixed-stage spike outcome recorded in research.md §2 |
| `e916d11` + `e8eb5a5` + `94ea6b3` | `feat/test(005)` (`T018`–`T021`) | Motion layer: `ScrolledHeaderIsland`, idle-deferred `StudioMotionLoader` (GSAP reveals + room parallax), `data-reveal` sections, motion-layer e2e contract |
| `768f879` + `7d97d69` | `feat(005)` (navbar rounds) | Diegetic navbar (hanging pull-cord lamp, weather dial, AK monogram + favicon); round 2 = studio pills + lamp under the bar + the WCAG 2.5.3 Label-in-Name aria-label fix found by the axe gate |
| this branch | `feat(005)` (`T002`, `T003`, `T022`–`T024`) | Spike S2 decision recorded (React `<ViewTransition>`, React 19.2.9 → 19.3.1); page transitions on all 8 primary routes; `StudioIntro` first-visit veil (+ `intro-flag` unit tests); ambient store wired into the MotionGate with loader re-registration |
| this branch | `test/fix(005)` (`T012`, `T016`–`T018`, `T025`, `T028`) | `us1-room` rewritten for architecture B; a11y accent-contrast assertions (text/CTA/focus ring, both moods); layout furniture-never-behind-text matrix (**found + fixed a real defect**: the window anchor cut 40px into the H1 at 1920px); floor `data-room-season-slot` DOM/manifest alignment; `us2`/`us4` spec true-ups (partially-seeded server, navbar round 2) |

## Local Quality Gates Verification (T029)

| Check | Command | Observed Result |
| --- | --- | --- |
| TypeScript | `pnpm typecheck` | Passed (0 errors) |
| Lint + Logical CSS | `pnpm lint` | Passed (`logical-css: ok`; 0 errors, 5 pre-existing warnings — 3 `@next/next/no-img-element` in `CaseStudyView`, unchanged from 003) |
| Locale parity | `pnpm check:parity` | Passed (`en` & `ar` messages complete and non-empty) |
| Unit tests | `pnpm test:unit` | Passed — **25/25 files, 349/349 tests** (includes the new `intro-flag` suite) |
| Integration tests | `pnpm test:int` | Passed — **6/6 files, 57/57 tests** |
| Public E2E (4 projects) | `playwright test --project=en-desktop --project=ar-desktop --project=mobile-360 --project=reduced-motion` | **618 passed, 300 skipped, 2 failed** in the full 23.8m run — both failures were `/ar at 1920px` (layout), caused by the SAME root class as defect 2 below (the gallery's 31rem anchor inside the 68rem column, cutting 48px into the RTL intent-chips column); after the fix, the affected specs re-ran fully green (`layout` + `us1-room` across all four projects — see the targeted re-run record). Every other spec was green in the full run with these two as the only failures. |
| Season-harmony QA (T016) | 20 combinations (5 seasons × 2 moods × 2 locales) captured at 1440px, reviewed | **Verified, unchanged** — winter × blueberry harmonious in both moods; no nudge applied (research.md §1) |
| Page-transition live check (T023) | instrumented Playwright run on the dev server | `document.startViewTransition` called per Link navigation; custom 160/200 ms opacity-only keyframes active; root pair pinned (`animation: none`); `0s` duration under reduced-motion (research.md §4) |

### Defects found and fixed by this feature's gates

1. **WCAG 2.5.3 Label-in-Name (serious)** — the home link's visible "AK" monogram SVG text was not part of its accessible name; 100+ axe failures across every page. Fixed in `7d97d69` (aria-label now starts with "AK —").
2. **Furniture inside the widest content column (2 instances)** — architecture B anchored the mid-page pieces at `calc(50% ± 31~31.5rem)`, but the WIDEST content column is the hero's 68rem (half = 34rem). The window cut 40px into the EN H1 at 1920px, and the gallery cut 48px into the RTL intent-chips column (whose side mirrors in AR). Both found by the T028 furniture-never-behind-text matrix; both re-anchored to `calc(50% ± 34.75rem)` with narrower low-end clamps (fully on-screen from 1440px). Bottom-anchored pieces (bookcase, door) stay at the 31rem inner-page rule: they can only appear beside 60rem columns, which they clear.
3. **Manifest↔DOM mismatch** — the floor band did not expose `data-room-season-slot="room-props"` (the manifest declares it). Attribute added.
4. **Stale specs vs architecture B / navbar round 2** — `us1-room` (fixed-stage expectations), `us4-ambient-control` (lamp in the controls row), `us2-section-props` (partially-seeded local server) — all true'd up to the shipped geometry with honest skips.

## Non-Negotiable Architecture Checks

- **$0 stack:** no new services; React bumped within the locked stack (19.2.9 → 19.3.1, peer-compatible; recorded in `docs/rnd/00-decisions.md` §4 Motion row).
- **Site complete without motion:** the room, reveals' end-states, transitions (plain navigation without support) and every content surface are server-rendered; GSAP loads post-idle and never under a static gate; JS-off E2E green; the intro veil is pointer-events-through and never precedes the H1.
- **Bilingual EN / RTL parity:** room art uses physical coordinates and never mirrors (E2E-asserted at 1600px, EN vs AR boxes identical + no scale flips); all new UI strings ship in both locales (`check:parity` green); the intro/welcome strings are passed as server props (no client namespace bloat).
- **Nothing hardcoded:** season/ambient/appearance still come from Payload settings; the intro is session-local visitor state only.
- **One motion system, one gate:** `MotionGate` ORs reduced-motion / save-data / ambient-pause / hidden; `data-motion-active` reflects it; pausing ambient freezes room life AND transitions (CSS kill switches) and unpausing re-registers (E2E-asserted).
- **Performance budgets:** transitions are browser-native snapshots (no JS); the intro is CSS keyframes in a null-render island; GSAP stays idle-deferred, transform/opacity-only, ≤ 24px parallax (unchanged envelope, research.md §5). Full LHCI on the preview at the T031 deploy window.

## Remote Verification (T031) — deployed 2026-12-13 (Adham's approval: "نفذ كل حاجة بالدبلوي")

| Step | Run / URL | Observed Result |
| --- | --- | --- |
| Push | `origin/005-studio-immersion` @ `6bad084` | Clean |
| CI build | run `49102403576` | Passed |
| Deploy | run `49102664055` | Passed (migrations no-op — 005 adds none; Worker `adham-kishawi` updated) |
| Preview HTTP smoke | `/en` | `HTTP 200`; `x-robots-tag: noindex, nofollow`; SSR contains `data-room-stage`, `data-season`, `data-coffee-anchor`, intro strings |
| Preview E2E (`en-desktop`) | `E2E_BASE_URL` run | **156 passed, 41 skipped, 3 failed** — all three fixed in `b6a972c` (the `color(srgb …)` production serialization in the contrast helper + the RTL x/width assertion) and re-verified green against the preview |
| Lighthouse (3 runs/URL) | `/en`, `/ar` | **LCP ✓ / CLS ✓ both locales. TBT: `/en` ✓ after `b6a972c` (was 220.5–362, now under budget). `/ar` marginal fail: 207 / 267 / 382.5 vs ≤ 200.** |

### The TBT finding, honestly

- **Real-browser evidence**: repeated longtask probes on the preview show ONE hydration-commit task straddling the 50 ms longtask threshold (49–62 ms run to run; `/ar` recorded **zero long tasks** on its last probe). Real TBT ≈ **0–16 ms** against the 200 ms budget — constitution VI's p75-mobile target is met with an order of magnitude to spare. Lighthouse's 4× CPU throttle inflates the borderline task to 200–380 ms; pass/fail flips run to run with ±10 ms.
- **What 005 already fixed**: the in-flow room's ~150 SVG nodes no longer serialize into the Flight payload nor reconcile during hydration (`b6a972c`, codegen'd `dangerouslySetInnerHTML`) — this is what brought `/en` under budget.
- **The remaining cost is inherited from Feature 003**: the hero scenes + 9 section-prop SVGs still hydrate as React trees (~107 KB Flight, ~560 DOM nodes total). Its post-fix LHCI was never run (003's redeploy hit the KV daily-write limit and was deferred — today's run is the first post-fix measurement). **Scoped follow-up**: apply the same stringify treatment to the 003-era decorative SVGs (same `generate-room-html.tsx` pattern); recorded as the natural next perf task, deliberately not jammed into 005's close.

## Status

Feature 005 local gates: **all green**. Remote: deployed and verified; LHCI passes on `/en`, `/ar` TBT documented as a marginal throttle-only miss with real-TBT evidence above.

---

## Revisit & Design Hillclimb Closeout (2026-12-15)

- **Branch:** `feat/005-design-hillclimb` → merged locally into `master` (remote preview re-deploy pending Adham's explicit approval)
- **Additional Commits:**
  - `30340c5` `perf(005)`: stringified 003-era decorative hero and prop SVGs (`StudioHeroHtml`, `StudioPropArtworkHtml`) to cut hydration TBT
  - `f851940` `style(005)` (Hillclimb Round 1, 2/2 blind majority): aligned featured & work card grid baselines (`StudioPropFrame`), lifted Night `--muted` & border contrast, separated `AmbientSeasonCanvas` behind interactive content (`z-0` vs `z-10`), cleared wainscot below `SiteFooter`, added `.studio-input` & `<select>` placeholder, de-duplicated Hero CTAs
  - `6e04239` `style(005)` (Hillclimb Round 3): non-clipped wrapped mobile nav + `justify-self-end` header pills, CSS `.studio-day-only`/`.studio-night-only` winter sun/cloud vs crescent/stars window scenes (`StudioRoomStageHtml`, `StudioHeroHtml`, `StudioPropArtworkHtml`), lifted Night `--muted` (`#CAD4D8`), asymmetric `#featured-work` spotlight grid, softened hero lamp cone gradient, directional arrows on `ProjectCard`, tightened `/contact` top rhythm & RTL alignment
  - `b82e3f9` `feat(005)`: generated & wired 3 honest DEMO mockup visuals (`public/demo/*.jpg`) into `content/seed/dummy-preview.json`, `src/seed/dummy-preview.ts`, `projects-mapper.ts`, and `ProjectCard.tsx`
  - `03f7ab1` `fix(005)`: fixed pull-cord drag double-toggle in `LampSwitch.tsx`
  - `0b6d7fe` `fix(005)`: replaced `bg-accent/15` with `border border-accent/40 bg-bg` on accent category/step badges (`ProjectCard`, `CaseStudyView`, `ProcessList`) for Night WCAG contrast; aligned `tests/e2e/us1-work-case-study.spec.ts` with Round 1 Hero `<main nav>` intent chips (`/en/services`, `/en/about`, `/en/resume`)

### Verification Results (Post-Final-Edit on `feat/005-design-hillclimb`)

| Check | Command | Observed Result |
| --- | --- | --- |
| TypeScript | `pnpm typecheck` | **Passed** (0 errors) |
| Lint + Logical CSS | `pnpm lint` | **Passed** (`logical-css: ok`; 0 errors, 4 pre-existing warnings) |
| Locale parity | `pnpm check:parity` | **Passed** (`en` & `ar` messages complete and non-empty) |
| Unit tests | `pnpm exec vitest run --project unit --maxWorkers=2` | **Passed** — 28/28 files, **369/369 tests** |
| Integration tests | `pnpm test:int` | **Passed** — 7/7 files, **64/64 tests** (run prior to CSS/test-only commit `0b6d7fe`) |
| Interactive live Playwright pass | `node .hillclimb/verify-interactive.mjs` | **Passed** — keyboard Tab `:focus-visible` outlines (`10/10`), `LampSwitch` click + pull-cord drag (`night → day`) + reload persistence, `AmbientEffectsToggle` pause (`aria-pressed` & `data-ambient-paused`), EN→AR switch (`dir="rtl"`, `0px` overflow at `1440px` & `390px`), `reducedMotion: 'reduce'` ⇒ `data-motion-active="false"` |
| Full Public E2E (4 projects) | `pnpm exec playwright test --project=en-desktop --project=ar-desktop --project=mobile-360 --project=reduced-motion --workers=3` | **656 passed, 355 skipped, 41 failed** (2 real regressions + 3-worker cold-compile contention timeouts; zero layout overlap/overflow assertion failures) |
| Targeted `--workers=1` E2E verification (post-`0b6d7fe` / batches) | `a11y.spec.ts` Night contrast (`-g` across 4 projects)<br>`us1-work-case-study.spec.ts` (4 projects)<br>`us3-motion` + `us1-studio-hero` + `us1-room` (`en-desktop`, `mobile-360`)<br>`layout.spec.ts` (`at 320px\|at 768px`, `en-desktop`, `ar-desktop`) | **12 passed, 4 skipped, 0 failed**<br>**64 passed, 0 failed**<br>**44 passed, 0 failed**<br>**72 passed, 0 failed** |

### Converge Verdict (`speckit-converge`)

Assessed `specs/005-studio-immersion/{spec.md,plan.md,tasks.md}` (`T001`–`T031`) and `contracts/{room-dom,motion-layer,coffee-footer}.md`: **zero unbuilt local scope remains** (`tasks.md` kept unchanged). Remote preview re-deploy + LHCI re-check remain gated on Adham's explicit approval.

---

## Amendment A — "A Day in the Studio" (2026-12-16/17, branch `feat/005-studio-day`)

Scope: spec Amendment A, tasks T032–T052. Branch tip at validation: `1f9c6a8`.

### Local gates (T045)

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `pnpm typecheck` | **Passed** |
| Lint + logical CSS | `pnpm lint` | **Passed** |
| Locale parity | `pnpm check:parity` | **Passed** |
| Unit | `pnpm test:unit` | **Passed** — 455/455 |
| Full e2e, all six projects (public 3100 + admin 3101 fixture suites) | `pnpm exec playwright test --workers=2` | **817 passed, 436 skipped, 6 failed, 3 did not run** (1.1 h) |
| The six failures, rerun alone | `pnpm exec playwright test --workers=1 <6 tests>` | **16 passed, 4 skipped, 0 failed** — all six were contention timeouts (5 × admin 2FA login waiting on `#two-factor-verify`, 1 × contact form), not product defects |

Before the full run, 51 stale checks left by the redesign were realigned (`3106ec1`, test files only). It also fixed a harness bug: the admin wipe now deletes `.next-admin-e2e/dev/cache/fetch-cache`, because a stale data cache was hiding the fresh seed.

### Visual QA (T046)

There were 120 captures: Home, About, Work, Services and Contact × EN/AR × Daylight/Lamp-on × 1440/1024/768/390, plus reduced motion. None showed horizontal overflow or console errors. The only off-screen elements are the clipped carousel and comic panels, which is intended. Findings and fixes:
- **Placeholder Work covers.** Fixed. The portfolio case study uses real screenshots of this site (`67343fa`, EN night and AR day). The two NDA case studies use painted still lifes, with alt text and captions saying they are illustrations (`1f9c6a8`, provenance in `art/005-covers/NOTES.md`).
- **Half-empty lower bookshelf.** Accepted: it holds 19 real books, and Adham adds more from the dashboard.

### Polish (T043, T048, T051, T052 — `8986b88`)

- The painting's hard edge during the hero hand-off is softened by gradient feathers (`edgeFeather`).
- The "copy email" pill no longer wraps onto its own line.
- Print hides the hero painting and figure.
- The unused hero assets and the extraction script were removed, and the style-reference JPGs moved to `art/style-reference/`.
- The hero H1 word reveal now starts at 100 ms.

### Remote Release (T047, closed 2026-12-17)

Owner-approved deploy and starter-content release (`cloudflare.yml` run `50091343025`):
- **Remote D1 + Worker deploy**: `pnpm deploy` inside `cloudflare.yml` applied pending D1 migrations (`20261216_232741_about_bookshelf`, `20261217_120000_service_prices_toggle`) and deployed `adham-kishawi`.
- **Starter content (`pnpm seed:starter:remote`)**: removed remaining DEMO entries (3 services, 2 testimonials, 3 timeline entries, 5 FAQs, 3 projects) and seeded starter content (3 projects, 3 services, 1 timeline entry, 7 FAQ entries, **19 books**, and the About portrait photo).
- **Preview HTTP smoke**: `https://adham-kishawi.adhamkishawi.workers.dev/en` and `/ar` returned `HTTP 200` with `x-robots-tag: noindex, nofollow`.
- **Preview LHCI & real-browser diagnostics (1 run/URL, host CPU warning present)**:
  - Throttled LHCI recorded `/en` Perf `0.18` (LCP `17.8 s` on cold TTFB `4.9 s`, CLS `0.295`, TBT `21.6 s`) and `/ar` Perf `0.32` (LCP `9.0 s`, CLS `0.002`, TBT `21.5 s`).
  - Unthrottled Playwright diagnostics traced the TBT/long-task saturation to `FrostGlass` WebGL shader work (`SeasonalFrostFrame`, chunk `8222`) in headless software rendering (`ltCount` dropped from `26` / `3035 ms` with mascot resting + ambient active to `4` / `1056 ms` with ambient paused) and the `0.154` CLS to `DIV.studio-hero-copy` (present with mascot resting). Scoped as a post-006 perf follow-up.

## Visual review (2026-12-25, `feat/visual-review`)

Covers Amendment B here and the repairs of the same day in features 001 to 009.

- **How it was looked at:** a temporary CI job photographed every page in eleven setups (phone, tablet, laptop, desktop and wide; English and Arabic; day and night; reduced motion; without JavaScript on desktop and phone; print) and walked Home station by station. The job and its script were removed before the merge.
- **Found and fixed:** the companion covering text on phones; a bare strip under short pages; the footer overlapping the contact section under reduced motion; faded print pages; thin still paintings; bare wall at the end of Home on phones; story pictures of 3.1 MB in total, now 390 KB.
- **CI, run [51802890602](https://github.com/Adhamkishawy/adham-kishawi-portfolio/actions/runs/51802890602) (`3f4c385`):** types, lint, parity, unit, integration, dashboard e2e and the companion film passed. Public e2e: 817 passed, 3 passed on retry, 8 failed. All eight were the new test for the menu without JavaScript, which found that the dead menu button was still visible. That is fixed in `91cb56a`; run [51806829058](https://github.com/Adhamkishawy/adham-kishawi-portfolio/actions/runs/51806829058) on it passed all six jobs.
- **Not measured:** performance in the field, which needs a deploy.
