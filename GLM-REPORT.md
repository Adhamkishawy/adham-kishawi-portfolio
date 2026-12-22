# GLM Delegation Report — Phase 2 (`My Portfolio`)

- **Worker Model Verified:** `glm-5.3` (via `glm-delegate` / `claude-code` relay; confirmed `"model":"glm-5.3"` in `events.jsonl` and `preflight.ps1 -Ping`).
- **Session ID:** `e3d7a8d1-6a1c-44da-85aa-b4d16e422070`
- **Git Policy:** Local commits on `master` only after orchestrator review & verification gates pass (never pushed).

## Delegation Log

| Run | Outcome | Turns / Duration | Summary | Status |
|---|---|---|---|---|
| Run 1 (`glm-run-1`) | `work` (`error_max_turns`) | 61 turns, 39m 20s | Built `scripts/process_sprites.py`, extracted 9 poses into `sprites/clean/`, built `sprites-manifest.json` and `qa-contact-sheet.png`. Visual QA found warm-sheet pocket remover punctured shaded white Henley shirt + needed `eyeAnchor` nudges. | Reworked in Run 2 |
| Run 2 (`glm-run-2`) | `work` (`timeout` 45m) | Resumed session, 45m 5s | Updated `scripts/process_sprites.py`, cleaned probe/debug clutter, and built full `playground/` (`index.html`, `styles.css`, `mascot-engine.js`, `app.js`). Timed out while tuning smoke test (`_smoke2.mjs`) for autonomous platform climb. | `fixed-by-orchestrator` |

## Orchestrator Fixes (`fixed-by-orchestrator`)
1. **`scripts/process_sprites.py` (White Henley Integrity & QA Sunglasses Preview):**
   - Restricted warm-sheet interior pocket removal (`kind == "warm"`) to small upper arm-to-head triangles (`sizes[lab] <= 1200` and `ys.mean() <= 280`) so torso white Henley shirt pixels are never removed (`interior enclosed pockets removed` dropped from `12,507 / 10,751 px` to `39 / 0 px`), and tuned `EYE_OVERRIDES` + dark charcoal QA lens contrast.
2. **`playground/mascot-engine.js` (Autonomous Platform Climb + Bubble Width + ResizeObserver):**
   - Restricted intermediate waypoint selection (`cands`) to `c.grounded` so mid-air `groundUnder` changes do not steer the mascot backward when jumping from `about` (`p1`) to `projects` (`p2`), and tuned `jumpForce: 745`, `walkSpeed: 285`.
   - Fixed `_drawBubble` to measure `b.en.toUpperCase()`, raise max bubble width to `min(W - 20, 380)`, clamp `by >= 12`, and pass `maxWidth` to `fillText` (eliminating speech-bubble text clipping).
   - Wrapped `ResizeObserver` callback in `requestAnimationFrame` in `playground/app.js` (eliminating `"ResizeObserver loop completed with undelivered notifications."`).

## Verification Gates (Post-Final-Edit)
- `python scripts/process_sprites.py` -> **PASS** (exit 0; 9 poses extracted, `0` shirt punctures, `mascot-atlas.png` `2304×320`, `qa-contact-sheet.png` `2404×774` visually verified via `read_file`).
- `sprites/sprites-manifest.json` -> **PASS** (`MANIFEST_OK 9 frames 10 anims`, all referenced files exist).
- `node --check playground/mascot-engine.js` & `node --check playground/app.js` -> **PASS** (exit 0).
- `_smoke2.mjs` & `_smoke.mjs` (removed after run) -> **PASS** (`AFTER p2 attempt: groundId=projects`, `SMOKE OK`).
- Live Browser QA (`http://localhost:8765/playground/`, Chromium headless) -> **PASS** (6/6 requests HTTP 200/304, **0 console errors**, Wave `E`, Sunglasses `G`, Dash `Shift`, elevated platform jump, Light/Dark themes, and full unclipped speech bubbles verified).

---

# Feature 001 · US1 run (2026-12-09/10)

Implementer: GLM (`glm-5.3`) via glm-delegate; reviewer and committer: Claude. Antigravity did T014–T025 until its quota ran out mid-run (US1 batches A/B failed with 429 before editing anything).

| Batch | Tasks | Outcome | Notes |
|---|---|---|---|
| A | T026, T027, T029 | ✅ ok (24 turns) | WhatsApp builder + 8 unit/contract tests |
| B | T030–T032 | ✅ ok (36 turns), one reviewer fix | LanguageSwitch used `aria-label` that hid the visible label (WCAG 2.5.3) → `title` |
| C | T033–T036 | ✅ ok (84 turns), 404 needed 2 reworks | Home, metadata, robots, sitemap fine |
| C rework 1 | 404 | ❌ max turns (61) | Found the dev-server symptom; left TEMP experiments (reverted by reviewer) |
| C rework 2 | 404 | ❌ not fixed (17 turns) | Client-component 404 still not server-rendered |
| — | 404 | **fixed-by-orchestrator** | Cause: with Cache Components a page's `notFound()` runs after the 200 shell is sent (Next docs, loading.md "Status codes"). Fix: `src/proxy.ts` rewrites unknown `/<locale>/*` paths to `[locale]/page-not-found` with HTTP 404 before rendering; Next then renders `[locale]/not-found.tsx` (now with a localized title). Verified without JS: 404 status, correct `lang`/`dir`, localized `<title>` and H1 |

Gates after the fix: `pnpm typecheck` ✓ · `pnpm lint` (ESLint + logical CSS) ✓ · `pnpm test:unit` 8/8 ✓.

## Feature 001 · US4 seed run (2026-12-10)

| Run | Tasks | Outcome | Notes |
|---|---|---|---|
| 1 | T061, T063, T064 | ❌ max turns (61) | Spent the turns reading node_modules; wrote only `src/seed/run-seed.ts` (kept as is) |
| rework 1 | same | ✅ ok (12 turns) | `seed.ts`, `seed:remote` script + `PAYLOAD_REMOTE_BINDINGS`, 4 int tests, quickstart §2. Uses the adapter's dev push in tests instead of `migrate()` (migrate hangs on an interactive prompt after a push) |
| — | — | **fixed-by-orchestrator** | The D1 adapter dev-pushes the schema whenever `NODE_ENV !== 'production'`, so `seed:remote` would have pushed into the production D1. Added `push: PAYLOAD_REMOTE_BINDINGS !== 'true'` to `sqliteD1Adapter`. Also renamed the Arabic owner name to "أدهم قيشاوي" (seed JSON + test) |

Gates: `pnpm test:int` 4/4 ✓ · `pnpm test:unit` 8/8 ✓ · `pnpm typecheck` ✓ · `pnpm lint` ✓. Seeded local D1 (settings created, owner created) and production D1 (settings created, owner kept; verified with `wrangler d1 execute --remote`).

## Feature 001 · overnight run (2026-12-10): US2, US3, US5, polish

Implementer: GLM (`glm-5.3`); reviewer, gates and commits: Claude. agy not needed.

| Batch | Tasks | Outcome | Notes |
|---|---|---|---|
| US2-A | T038, T039 (part), T041, T042 | ✅ ok (39 turns) | Email/social as text fields with bilingual validators; int tests get their own temp D1 |
| US2-B | T039, T043–T045 | ✅ ok (80 turns) | Signed `/api/revalidate`, `pnpm dashboard`, localized "short break" fallback. `error.tsx` uses `retry` (Next 16.5) |
| US3-A | T047–T049, T052–T054 | ❌ max turns → ✅ rework 1 (23) | Spike chose custom 2FA (payload-totp: plaintext secret, no replay protection) |
| US3-B | T050, T055, T057 | ❌ max turns (all reading) → ❌ rework 1 → ✅ rework 2 | **fixed-by-orchestrator**: a flaky TOTP test (next unused step could fall outside the ±1 window) now fakes `Date` |
| US3-C | T056, T058–T060 | ❌ max turns (work written) | **fixed-by-orchestrator**: 2 lint errors (`<a>` → `Link`); runtime smoke of `/admin/two-factor` + 2FA gate (403 before verify) |
| US5 | T065, T066, T068–T072 | ✅ ok (47 turns) | `useSyncExternalStore` for the switch state; tokens already met contrast |
| E1 public e2e | T009, T028, T037, T067, T073–T075, T077 | ❌ timeout → ✅ rework 1 (55) | 136 pass locally. Playwright moved to port 3100 |
| F 404 + preview | T076, T078 | ⚠️ infra cut-off, work complete | Custom worker `worker.ts` restores the 404 on the Worker. **fixed-by-orchestrator**: never mutate response headers in place |
| E2 admin e2e | T040, T046, T051 | ❌ max turns (all reading) → infra timeout → ✅ rework 2 (26) | 26/26 on an isolated fake owner (port 3101) |
| P perf | (budget) | ❌ max turns → ✅ rework 1 (19) | next-intl client runtime off the public pages (~73 KB less JS). Reverted a TEMP `wrangler.jsonc` edit GLM left |

Lesson: GLM spends whole runs reading `node_modules` unless the brief caps research and lists the files to write in order. The "stop reading, write in this order" delta fixed it every time.

---

# Feature 002 · Portfolio Content Model & Public Pages (`002-content-model`)

**Job:** Implement Feature 002 (`T001`–`T075`, leaving `T074` CI/deploy pending approval) via `/glm-delegate` (`glm-5.3` implementer; orchestrator manager/reviewer).  
**Git:** Local branch `002-content-model`, 1 reviewed commit per batch, no push.  
**Started:** 2026-12-10T14:08:00+02:00  

## Summary (002)
- Done: 2 (T001–T025) · Fixed by orchestrator: 0 · Blocked: 0 · Failed: 0

## Tasks (002)
| Batch | Tasks | Result | Implementer | Rework rounds | Gates | Commit | Notes |
|---|---|---|---|---|---|---|---|
| 0 (Baseline) | T001 | done | orchestrator | 0 | typecheck ✓ lint ✓ parity ✓ unit 117/117 ✓ | `a1ee824` (docs) | Specs committed; stale `.next` cleared + `fnm use 24.24.0` |
| 1 | T002–T009 | done | GLM (`glm-5.3`, 54 turns) | 0 | typecheck ✓ lint ✓ parity ✓ unit 157/157 ✓ int 35/35 ✓ | `67f60f6` | Orchestrator fixed 3 minor Arabic typos in `messages/ar.json` before commit |
| 2 | T010–T025 | done | GLM (`glm-5.3`, 22 turns on r1) | 1 (timeout on `migrate` prompt) | typecheck ✓ lint ✓ parity ✓ unit 180/180 ✓ int 35/35 ✓ | `8e707cd` | 8 collections + 2 globals + migration + `shared.ts` + `proxy.ts` + `SiteHeader`/`SiteFooter` |
| 3 | T026–T040 | done | GLM (`glm-5.3`, 61 turns, max_turns) + orchestrator verify/fix | 0 (orchestrator fixed `/work` `instant = false` No-JS SSR & E2E locators) | typecheck ✓ lint ✓ parity ✓ unit 217/217 ✓ e2e `us1-work-case-study` 48/48 ✓ | `0117e8a` | Home overview, filterable `/work` (zero-JS), 9-part `/work/[slug]`, draft 404 isolation |
| 4 | T041–T054 | done | GLM (`glm-5.3`, 61 turns, max_turns) + orchestrator verify/fix | 0 (orchestrator fixed `locale-parity.test` readFile & `us2-pages` test locators) | typecheck ✓ lint ✓ parity ✓ unit 243/243 ✓ e2e `us2-pages` 42/42 ✓ | `acaa3ba` | About, Services, print Resume, FAQ, Privacy, Home Services strip, localized `sitemap.ts` |
| 5 | T055–T058 | done | GLM (`glm-5.3`, 1 rework) + orchestrator verify/fix | 1 (r1 timeout; fixed REST URL `/api/projects`, `.rs__control`, login/server timeouts) | typecheck ✓ lint ✓ int ✓ e2e `us3-content-dashboard` 6/6 ✓ | `5c7c2f2` | Full publish-gate integration specs across 8 collections + 2 globals, `PrivacyPolicy` ISO date check, Admin E2E |
| 6 | T059–T068 | done | GLM (`glm-5.3`) | 0 | typecheck ✓ lint ✓ parity ✓ unit 19/19 (257) ✓ int 6/6 (57) ✓ e2e `us4-honesty-empty-states` 18/18 ✓ `us4-testimonials-gate` (`admin-en`) 1/1 ✓ | `fb3e1fc` | `>= 2` testimonials gate, honest `EmptyCollectionNotice`, US4 honesty specs, idempotent baseline `seedContent` + `portfolio-content.json` |
| 7 | T069–T073 | done | GLM (`glm-5.3`) + orchestrator verify/fix | 0 | typecheck ✓ lint ✓ parity ✓ fixed public E2E 220 passed / 132 skipped ✓ admin E2E 34/34 ✓ (`unit` 257 & `int` 57 passed on unchanged `src/`) | `b27900c` | Expanded `a11y.spec.ts`, `layout.spec.ts` (scoped site `<header>`), `preview-noindex.spec.ts`, `lighthouserc.json`, hydration/timeout hardening |
| 8 | T075 | done | Orchestrator | 0 | — | `89845ea` | Updated `AGENTS.md` status, recorded local validation in `specs/002-content-model/validation.md` |
| 9 | T074 | done | Orchestrator | 0 | unit 19/19 (257) ✓ int 6/6 (57) ✓ local E2E 22+4 ✓ CI build `48703426631` ✓ deploy `48703660338` ✓ `seed:remote` ✓ preview E2E 126/126 ✓ LHCI 6 URLs (LCP ≤ 1521ms, CLS 0, TBT ≤ 85ms) ✓ | `b8d6b2d` | Replaced `cacheComponents: true` with `unstable_cache` + ISR (`export const revalidate = 60`), deployed preview, seeded remote D1, verified preview Playwright + Lighthouse CI |

---

# Feature 003 · Studio Hero, Reusable Section Props & Seasons Infrastructure (`003-studio-hero-seasons`)

**Job:** Implement Feature 003 (`T001`–`T041`, `T043`; leaving `T042` CI/deploy pending approval) across local branch `003-studio-hero-seasons` (`glm-5.3` implementer via `/glm-delegate` + orchestrator manager/reviewer).

## Tasks (003)
| Batch | Tasks | Result | Implementer | Rework | Gates | Commit | Notes |
|---|---|---|---|---|---|---|---|
| 0 | Specs/Contracts | done | Orchestrator | 0 | analyze 0 CRITICAL/HIGH ✓ | `2f34158` | Spec, clarifications, plan, contracts, tasks, skills map |
| 1 | T001–T013 | done | Orchestrator | 0 | typecheck ✓ lint ✓ parity ✓ unit 306/306 ✓ int 57/57 ✓ | `e03ce2e` | 5×2 seasonal tokens, `SiteSettings.ambientEffects` + D1 migration, seeds, helpers |
| 2 | T014–T019 | done | Orchestrator | 0 | typecheck ✓ lint ✓ e2e `us1-studio-hero` 16/16 ✓ | `53df1d9` | Cel-shaded `StudioHero` desktop + portrait mobile scenes, 5 seasonal windows/props, zero JS |
| 3 | T020–T027 | done | GLM (`glm-5.3`, 51 turns) + Orchestrator verify | 0 | typecheck ✓ lint ✓ e2e `us2-section-props` 15/15 ✓ | `486acc7` | 9 reusable cel-shaded props, `StudioPropFrame`, canonical `data-perch` across all populated surfaces + print/empty-state guards |
| 4 | T028–T038 | done | GLM (`glm-5.3`, 74 turns) + Orchestrator verify | 0 | typecheck ✓ lint ✓ parity ✓ unit 325/325 ✓ e2e `us4-ambient-control` ✓ admin `us3-seasons-settings` 2/2 ✓ | `ceb5888` | Pure 2D particle engine (`particles-engine.ts`), `AmbientSeasonCanvas`, idle-deferred `AmbientSeasonLoader`, `AmbientEffectsToggle` + 8 `SiteHeader` callers |
| 5 | T039–T040 | done | GLM (`glm-5.3`) + Orchestrator review/verify | 0 | e2e layout width matrix 16/16 ✓ a11y populated-studio 32/32 ✓ | `7161aec` | Populated-studio axe scans (8 pages × day/night on the seeded 3101 origin) + hero-stage/toggle no-overlap guards in the width matrix. Review verified the toggle renders from SSR (probe on 3100) so the conditional `isVisible` check genuinely executes; restored a line-endings-only `payload-types.ts` |
| 6 | T041 | done | Orchestrator | 0 | typecheck ✓ lint ✓ parity ✓ unit 325/325 ✓ int 57/57 ✓ public e2e 543 eff. passed ✓ (2 load flakes re-ran green in isolation; hardened reset-URL expect to 30 s) admin e2e: admin-en green in combined run, admin-ar 18/18 green on fresh-server re-run (4 combined-run failures were dev-server exhaustion) | `de846d8` | Full local quality gates; no 003 regressions found |
| 7 | T042 | done | Orchestrator | 0 | CI build `48860875458` ✓ (1m37s) deploy `48861376217` ✓ (3m02s, migration + seed:remote all `kept`) preview E2E 134/134 ✓ LHCI: LCP/CLS ✓ every URL, **TBT failed** → diagnosed (canvas boot merged with hydration under 4× throttle; real-browser blocking only 28 ms) and fixed | `c4c9d92` | Perf fix: ambient boot after `load` + frame-spread field init. Fix redeploy hit the KV daily-write limit (`code 10048`, run `48868674034`) — deferred by Adham to the next deploy window |
| 8 | T043 | done | Orchestrator | 0 | `validation.md` written (commits, gates, remote evidence, diagnosis) + `AGENTS.md` status | `77ecd8f` + closing docs commit | First LHCI run + KV incident recorded honestly |
| 9 | Converge + T044–T046 | done | Orchestrator | 0 | 16 FR + 7 SC + 13 AC + 7 edge cases + 8 constitution principles assessed; 3 findings (1 CRITICAL / 1 MEDIUM / 1 LOW) appended as Phase 8 | `c1e9a71` + `d59e67d` + closing docs commit | T045 (KV limit docs) + T046 (GLM-REPORT convention) executed; T044 closed locally per Adham's decision — preview redeploy + LHCI re-run at the next deploy window |

---

# Feature 005 · Studio Immersion (`005-studio-immersion`)

**Job:** Implement Feature 005 (`T001`–`T031`) across local branch `005-studio-immersion` — the in-flow studio room around every page, blueberry primary, the gated motion layer, page transitions + first-visit intro, and the coffee footer.

## Tasks (005)
| Batch | Tasks | Result | Implementer | Rework | Gates | Commit | Notes |
|---|---|---|---|---|---|---|---|
| 0 | Specs/Contracts | done | Orchestrator | 0 | analyze 0 CRITICAL/HIGH ✓ | `893ed9a`+`b2bb434`+`84c03ae` | Spec, clarifications, plan, research, data model, contracts, tasks, quickstart |
| 1 | T001, T004, T005, T013–T015, T026–T027 | done | Orchestrator | 0 | typecheck ✓ lint ✓ parity ✓ unit ✓ | `9b4aaec` | gsap dep, MotionGate + RoomLayer manifest with unit tests, blueberry tokens + palette-contrast guard, decisions/theme-preview amended, coffee footer |
| 2 | T006, T007–T011 | done | Orchestrator + Adham's visual-QA rounds | 0 | e2e `us1-room` (after T012 true-up, see batch 6) | `74da123`+`273707d`+`7b1c543`+`82aa417` | Room architecture B (in-flow room, library bookcase, gutter furniture) after the fixed-stage spike read as floating props |
| 3 | T018–T021 | done | Orchestrator | 1 (CI lint: const unsub) | typecheck ✓ lint ✓ | `e916d11`+`e8eb5a5`+`94ea6b3` | Motion layer: ScrolledHeaderIsland, StudioMotionLoader (idle GSAP, reveals + parallax), data-reveal sections |
| 4 | T019 (navbar rounds) | done | Orchestrator + Adham's 2026-12-12/13 review rounds | 2 review rounds | typecheck ✓ lint ✓ parity ✓ unit 345/345 ✓ e2e layout ✓ e2e a11y 132 passed ✓ | `768f879`+`7d97d69` | Diegetic navbar; round 2 = studio pills + lamp under the bar + the WCAG 2.53 Label-in-Name aria-label fix found by the axe gate |
| 5 | T002, T003, T016, T022–T024 | done | Orchestrator (`glm-5.3` session, 2026-12-13) | 1 (intro namespace → server props; SVGElement type) | typecheck ✓ lint ✓ parity ✓ unit 349/349 ✓ int 57/57 ✓ | this branch | T003 spike: React `<ViewTransition>` chosen (React 19.2.9→19.3.1, evidence in research.md §4); T023 transitions (8 pages, 160/200 ms opacity-only, triple kill switch); T022 StudioIntro veil (pure once-flag logic unit-tested); T024 ambient store wired into the MotionGate + loader re-registration; T016 season-harmony QA: 20 combos, verified unchanged |
| 6 | T012, T017, T018 true-up, T025, T028 | done | Orchestrator (`glm-5.3` session) | 3 spec-vs-architecture-B fixes | e2e `us1-room` 40/40 ✓ `us3-motion` all green ✓ a11y+layout in full run | this branch | us1-room rewritten for architecture B (set-compare layers, floor-anchored bands, furniture ≥1440px visibility, RTL at 1600px); a11y accent-contrast assertions (text/CTA/focus-ring); layout furniture-never-behind-text matrix; floor season-slot attribute added to the DOM (manifest↔DOM mismatch found by the spec) |

## Feature 004 — Contact Form + Feature 001–005 Consolidation (2026-12-13)

| Batch | Tasks | Result | Implementer | Rework | Gates | Commit | Notes |
|---|---|---|---|---|---|---|---|
| 1 | 003 + 005 + dummy-data consolidation into `master` + `004` merge | done | Orchestrator | 0 | `pnpm typecheck` ✓ | `1f439fa` (`master`), `46f367b` (`004`) | Merged `003-studio-hero-seasons`, `005-studio-immersion`, and `chore/preview-dummy-data` into `master`; pruned extra worktrees; merged `master` into `004-contact-form` and fixed `src/seed/dummy-preview.ts` types |
| 2 | T014–T032, T035 completion + `005` convergence on `/contact` | done | Orchestrator | 0 | `typecheck`/`lint`/`parity`/`unit` 368/`int` 64/E2E: US1 20✅ · a11y+layout `/contact` 28✅ · US3 propagation 4✅ · admin abuse+inbox 9✅ | `b21899e`+`7bee66b`+`70dc187` | Fixed `IDLE` state, `locale` error-key skipping, live `≥ 80%` counters (`name`/`company`), `data-nojs-only`, `execCommand('copy')` fallback, React `<RouteViewTransition>`, `ContactReplyLink` (`mailto:`), `markReadOnOpen`, `contact_rate_limits` schema registration, email failure-note render order, `<select>` post-reset re-sync, and expanded E2E/a11y/layout/room/footer suites |
| 3 | Final `/speckit-converge` + `005` reveal/plant polish + `004`→`master` merge | done | Orchestrator | 0 | `typecheck` ✓ · `lint` 0 err (`logical-css: ok`) ✓ · `parity` ✓ · `unit` 368/368 ✓ · `int` 64/64 ✓ · public E2E 124✓+36✓ · admin E2E 6 suites green | `816d958` + `f1b945e` | Fixed `TestimonialStrip.tsx` literal `` `r`n `` syntax defect, wired `.studio-plant-sway` onto hero succulent & room shelf sprigs, regenerated `StudioRoomStageHtml.tsx`, finished opt-in `data-reveal` + inverse `ViewTransition` + day/night lamp-breathe CSS pass, merged `004-contact-form` into `master` |
| 4 | `T034` remote deploy, preview E2E/LHCI, and `T001` proof | done | Orchestrator | 0 | CI deploy `49393116667` ✓ · HTTP `200`/`404` ✓ · preview `us3` 3/3 ✓ · `layout` 8/8 ✓ · `a11y` 5/6 · `us1` 2/5 (Turnstile gated) · LHCI `a11y=100` / `CLS=0.000` / LCP `1678–2264ms` / TBT `354–534ms` | `93bc84a` | Deployed `master` (`f1b945e`), closed `T001` deployed Worker server-action proof via `/en/contact` `a11y` day submit; automated Turnstile submissions handed to Adham for 30s human smoke; TBT overhead handed into Phase B (`005` SVG stringify) |

## Feature 005 Revisit — SVG Hydration Codegen, Design Hillclimb & Demo Project Visuals (2026-12-15)

| Batch | Tasks | Result | Implementer | Rework | Gates | Commit | Notes |
|---|---|---|---|---|---|---|---|
| 1 | 003-era hero/prop SVG HTML codegen (`TBT` fix) + `/design-hillclimb` Rounds 0–3 (`glm-5.3` + `codex-cli 0.167.0` vision judges) | done | Orchestrator | 1 (Round 2 clipped mobile pill reverted) | `typecheck` ✓ · `lint` 0 err (`logical-css: ok`) ✓ · `parity` ✓ · `unit` 368/368 ✓ · 13-view capture `0px` overflow | `30340c5` + `f851940` + `6e04239` | Stringified hero/prop SVGs, aligned card grid baselines, added Day/Night winter window views, asymmetric `#featured-work` spotlight grid, lifted Night contrast, tightened mobile nav & `/contact` rhythm |
| 2 | Generated DEMO project visuals (`public/demo/*.jpg`) + `LampSwitch` drag fix + Night badge AA/AAA contrast + Feature 005 `speckit-converge` | done | Orchestrator | 0 | `typecheck` ✓ · `lint` 0 err ✓ · `parity` ✓ · `unit` 369/369 ✓ · `int` 64/64 ✓ · targeted `--workers=1` E2E (`a11y` Night 12/12 ✓, `us1-work-case-study` 64/64 ✓, `us3-motion`+`us1-studio-hero`+`us1-room` 44/44 ✓, `layout` 320/768 72/72 ✓) | `b82e3f9` + `03f7ab1` + `0b6d7fe` + closeout docs | Wired generated UI mockups into `dummy-preview.json`/`ProjectCard.tsx`; fixed pull-cord drag double-toggle; raised Night pill contrast; closed Feature 005 locally with `speckit-converge` and merged `feat/005-design-hillclimb` into local `master` |

---

# Feature 007b · Alive in Motion (`007b-alive-motion`, 2026-12-20)

**Job:** Zero-quota coding queue delegated to GLM (`glm-5.3`) while image-generator quota resets; orchestrator reviews every diff, re-runs real gates, and commits 1 reviewed batch at a time locally (no push).

## Tasks (007b)
| Batch | Tasks | Result | Implementer | Rework | Gates | Notes |
|---|---|---|---|---|---|---|
| 1 | Pure Canvas-2D strip soft-warp math & 26-pose landmarks (`src/lib/companion-warp.ts`, `tests/unit/companion-warp.test.ts`) | done | GLM (`glm-5.3`, 16 turns, `OUTCOME=ok`) | 0 | `typecheck` ✓ · `lint` (`logical-css: ok`) ✓ · `parity` ✓ · `unit` 33/33 (493/493) ✓ | All 26 poses ordered `0 <= headTopY < neckY < chestY < hipY <= contactY <= 320`; feet/seat/collar pinning; breathing `±1.2%`; zero cloth sway on `hasProp` poses; bounded damped spring `stepClothSway` (`b93f074`) |
| 2 | `MascotWarpCanvas.tsx` + `CompanionDock.tsx` living-mode wiring + `.mascot-warp-canvas` CSS | done | GLM (`glm-5.3`, 7 turns rework 1, `OUTCOME=ok`) | 1 (mirror sign + eslint ref warning) | `typecheck` ✓ · `lint` 0 err / 0 warn (`logical-css: ok`) ✓ · `parity` ✓ · `unit` 33/33 (493/493) ✓ | Living desktop only (mobile/reduced-motion/save-data keep `<img idle>`); seamless `<img>` stack fallback; single `flipX` in outer CSS with sprite-space horizontal warp inputs (`vx/sway/omega * flipX`); breathing moved inside warp (no double-breathing) (`7e19ea8`) |
| 3 | Sturdy pelvis trapezoid & gentle 3/4 torso upgrade (`art/007b-frames/draw_walk_guides.py`, `guides/walk-guide-{a,b}.png`) | done | GLM (`glm-5.3`, 27 turns, `OUTCOME=ok`) | 0 | `python art/007b-frames/draw_walk_guides.py` exit 0 ✓ · visual inspect both PNGs ✓ | Boxy ~164px chest / ~148px hem, solid slate-taupe pelvis behind near thigh & in front of far thigh, dual jacket lapels + white henley + sunglasses visible in all 8 poses, reach ≤ 1.05, zero column overlap (`9457e8c`) |
| 4 | On-Twos action sequence engine + lazy per-action loader (`src/lib/companion-sequences.ts`, `MascotWarpCanvas.tsx` `ensureActionLoaded`/`overrideSrc`, `CompanionDock.tsx` activity→sequence map, `tests/unit/companion-sequences.test.ts`) | done | GLM (`glm-5.3`, 33 turns, `OUTCOME=ok`) | 0 | `typecheck` ✓ · `lint` 0 err / 0 warn (`logical-css: ok`) ✓ · `parity` ✓ · `unit` 34/34 (503/503) ✓ | 5 sequences at 12 fps with `frameUrls: []` (no visual change until painted frames are promoted); crisp stepping, no cross-dissolve; no fetches on mobile/reduced-motion/save-data; zero work inside rAF |
| 5 | E2E assertions for the warp canvas vs still-mode isolation (`tests/e2e/us10-companion-dock.spec.ts`) | done | GLM (`glm-5.3`, 7 turns, `OUTCOME=ok`) | 0 | `typecheck` ✓ · `lint` 0 err / 0 warn ✓ · `parity` ✓ · `unit` 34/34 (503/503) ✓ | Desktop living: one `canvas[data-companion-canvas="warp"]`, `aria-hidden`, backing store ≤ 480×640 (DPR cap 2), zero `.mascot-pose-img`. Mobile/reduced-motion: zero canvas, exactly one idle `<img>`. No existing assertion changed. The Playwright run itself is not executed here (gates are static + unit only) |
| 6 | Sturdy single-pose guides + overviews for sit (6), jump (5), and fall/dust-off (8) (`art/007b-frames/draw_action_guides.py`, 22 PNGs in `art/007b-frames/guides/`) | done | GLM (`glm-5.3`, 40 turns + 25 turns rework 1, `OUTCOME=ok`) | 1 (multi-row `oy` offset + floor-poke gate + 7 pose fixes) | `python art/007b-frames/draw_action_guides.py` exit 0 ✓ · row-2 ink gate (`195765`/`305452`) ✓ · visual inspect all 3 overviews ✓ | Row 2 populated cleanly on `sit-overview.png` and `fall-overview.png`, zero `FLOOR-POKE`, zero `WARN`, zero `CLIP`; arms clear of face on jump takeoff/fall, distinct `sit-floor-02`/`fall-02-prop`, flexed kneeling back foot, near-arm chest brush (`4ea20c5`) |
| 7 | Bilingual progressive-enhanced instant FAQ search (`src/lib/faq-search.ts`, `src/components/portfolio/FaqSearch.tsx`, `src/app/(frontend)/[locale]/faq/page.tsx`, `messages/{en,ar}.json`, `tests/unit/faq-search.test.ts`) | done | GLM (`glm-5.3`, 26 turns, `OUTCOME=ok`) | 0 | `check:parity` ✓ · `unit` 35/35 (517/517) ✓ · `lint` 0 err / 0 warn (`logical-css: ok`) ✓ · `typecheck` ✓ | Orchestrator re-ran gates (`--maxWorkers=1` due to external `craft-control` RAM); `layout.tsx` untouched, `t.raw('resultsCount')` preserves `{count}`, `prop-faq-notebook` + `h2#faq-topic-*` E2E invariants preserved, 14 unit tests in `faq-search.test.ts` (`b43cf2f`) |
| 8 | Painted studio OG image + unified bilingual OpenGraph/Twitter metadata (`scripts/generate-og-image.py`, `public/og-studio.jpg`, `src/lib/metadata.ts`, `src/app/(frontend)/[locale]/layout.tsx`, `tests/unit/metadata.test.ts`) | done | GLM (`glm-5.3`, 21 turns, `OUTCOME=ok`) | 0 | `python scripts/generate-og-image.py` (`1200x630`, `113185` B) ✓ · visual inspect `og-studio.jpg` ✓ · `check:parity` ✓ · `unit` 36/36 (525/525) ✓ · `lint` 0 err / 0 warn (`logical-css: ok`) ✓ · `typecheck` ✓ | Extended existing `src/lib/metadata.ts` (no duplicate helper), shared text-free golden-hour studio OG image for EN & AR with subtle 14% warm bottom vignette, 8 unit tests in `metadata.test.ts` (`b3b1fbd`) |
| 9 | Promote approved 8-frame walk cycle (`public/studio/mascot/walk01..08.webp`, `src/lib/companion-sequences.ts`, `src/components/companion/CompanionDock.tsx`, `tests/unit/companion-sequences.test.ts`) | done | GLM (`glm-5.3`, 19 turns, `OUTCOME=ok`) | 0 | SHA256 exact copies (`52,070` B) ✓ · `check:parity` ✓ · `unit` 36/36 (525/525) ✓ · `lint` 0 err / 0 warn (`logical-css: ok`) ✓ · `typecheck` ✓ | Distance-locked 12 fps On-Twos walk via `sampleOnTwosFrame` (`bobY=0, sx=sy=1, rotDeg=0` when override active); automatic fallback to `walkA/B/C` while decoding; zero extra fetches on mobile/reduced-motion/save-data (`f9bc022`) |
| 10 | Production alpha-matting, anatomical scale normalization & Light/Dark QA for all 19 sit/jump/fall frames (`art/007b-frames/process_actions.py`, 19 WebPs in `art/007b-frames/out/`, `actions_qa_report.json`, `actions-contact-sheet.png`, `preview-actions/index.html`) | done | GLM (`glm-5.3`, 38 turns + 19 turns rework 1, `OUTCOME=ok`) | 1 (contact sheet `ry = ty` + 3px dark-ink perimeter shirt protection) | `python art/007b-frames/process_actions.py` exit 0 ✓ · visual inspect 6-row Light+Dark sheet ✓ | `191.4 KB` across 19 WebPs (`8,816–12,286` B each), `anyClipped: False`, ZERO white henley shirt punctures, clean dark-mode cutouts with zero cream halo, aligned with `idle`/`sitLaptop`/`sitFloorLaptopA`/`jumpFall`/`fallOnFloor` (`7ab328f`) |
| 11 | Promote all 19 sit/jump/fall WebPs into `public/studio/mascot/` + wire On-Twos acting arc (`src/lib/companion-sequences.ts`, `src/components/companion/CompanionDock.tsx`, `tests/unit/companion-sequences.test.ts`) | done | GLM (`glm-5.3`, 32 turns, `OUTCOME=ok`) | 0 | SHA256 exact copies (`196,034` B; `248,104` B / 27 total) ✓ · `check:parity` ✓ · `unit` 36/36 (533/533) ✓ · `lint` 0 err / 0 warn (`logical-css: ok`) ✓ · `typecheck` ✓ | All 5 action sequences live at 12 fps On Twos in living warp mode (`walk` 8, `sitCard` 3, `sitFloor` 3 forward/reversed, `jump` 5 vy-mapped, `fallRecover` 8 upset acting arc); pure `selectJumpFrameIndex` & `selectFallRecoverFrameIndex`; zero extra fetches on mobile/reduced-motion/save-data |
| 12 | Fix Canvas-2D strip glitch line & non-walk action playback (`src/lib/companion-warp.ts`, `src/components/companion/MascotWarpCanvas.tsx`, `src/components/companion/CompanionDock.tsx`, `tests/unit/companion-warp.test.ts`, `tests/unit/companion-sequences.test.ts`) | done | GLM (`glm-5.3`, 38 turns, `OUTCOME=ok`) | 0 | `check:parity` ✓ · `unit` 36/36 (537/537) ✓ · `lint` 0 err / 0 warn (`logical-css: ok`) ✓ · `typecheck` ✓ | Added pure `computeStitchedStripRects` + `Math.round` backing store + identity-transform device-pixel strips (zero fractional-DPR gaps/overlaps); `fullFrame` un-sliced pass for painted acting frames (no wrong-landmark slicing, no double squash/rot/breath); separated startled `thrown` (`jumpFall` + `fallRecover` preload) from happy `jump`; 360ms @ 8.5 fps sit transitions, 240ms land hold, stale-hold resets on drag/throw/corner |
| 13 | 60fps physical acting motion curves & timing polish (`src/lib/companion-motion.ts`, `src/lib/companion-sequences.ts`, `src/components/companion/CompanionDock.tsx`, `tests/unit/companion-motion.test.ts`, `tests/unit/companion-sequences.test.ts`) | done | GLM (`glm-5.3`, 39 turns, `OUTCOME=ok`) | 0 | `check:parity` ✓ · `unit` 37/37 (547/547) ✓ · `lint` 0 err / 0 warn (`logical-css: ok`) ✓ · `typecheck` ✓ | Added pure `computePaintedActionTransform` (10 bounded GPU-composited curves on top of `fullFrame=true`, zero strip slicing): anticipation coil (0.22s), `vy` flight stretch, elastic landing cushion (0.28s), vertical card drop (0.48s), 3-beat sit/stand (0.52s @ 5.8 fps), fall impact shudder/exhale (1.25s), kneel/rise push (0.92s), sleeve/trouser brush ×3 (1.65s), glared breath fade (1.45s); `tx` support in `renderSpriteDom`; `walk` untouched |
| 14 | Process, Light/Dark QA & promote 6 painted `fallRecover` in-betweens (`fall01b`, `fall02b`, `fall03b`, `fall04b`, `fall06b`, `fall07b` → 8 → 14 frames) (`art/007b-frames/process_actions.py`, 6 WebPs in `public/studio/mascot/`, `src/lib/companion-sequences.ts`, `tests/unit/companion-sequences.test.ts`) | done | GLM (`glm-5.3`, 34 turns, `OUTCOME=ok`) | 0 | `process_actions.py` exit 0 (25 WebPs, 254.8 KB, `anyClipped: False`) ✓ · SHA256 exact copies ✓ · 4-tier contact sheet + `fall02b` zoom verified ✓ · `check:parity` ✓ · `unit` 37/37 (548/548) ✓ · `lint` 0 err / 0 warn (`logical-css: ok`) ✓ · `typecheck` ✓ | 33 promoted 007b WebPs live (8 walk + 3 sitCard + 3 sitFloor + 5 jump + 14 fallRecover); `selectFallRecoverFrameIndex` maps all 14 indices synced 1:1 with Batch 13 curves including alternating `9↔10` sleeve brush and `11↔12` trouser brush ×3; `fall02b` 9,397px pocket verified as real arm/thigh negative space, zero shirt punctures |
| 15 | Non-destructive CIE LAB skin-tone harmonization across 29 drifted sprites (`art/007b-frames/match_skin_tone.py`, 29 updated WebPs in `public/studio/mascot/`) | done | GLM (`glm-5.3`, 18 turns, `OUTCOME=ok`) | 0 | `match_skin_tone.py` exit 0 (`50` WebPs: 29 shifted, 20 skipped, 1 ref) ✓ · `skin-before-after.png` visually verified ✓ · `jacketLeak = 0 px (meanW 0.000)` on all 50 ✓ · `alphaMaxDiff = 0` on all 50 ✓ · max residual `1.58 / 1.75 / 1.25 LAB` ✓ · SHA256 exact copies ✓ | Fixed pale-cream vs warm-tan flash between `sitFloor01..03`, `fall01..07b`, `jump01..05`, `sitLaptop/Coffee/Book`, `walk06/07`, and `idle` without touching jacket/henley/hair/trousers; pre-harmonized backups saved in `art/007b-frames/sources/skin-backup/` |
| 16 | *(Abandoned)* Single-painting cut-out rig prototype (`art/007b-rig/`, untracked) | dropped | GLM (`glm-5.3`) | — | Visual review rejected on Light `Walk` | Slicing one flattened watercolor painting (`base-walkB.png`) left structural missing-art collar/shoulder/pelvis/knee flaws; permanently abandoned and excluded from `src/`/`public/` |
| 17 | Snappy On-Twos film pacing (`8.7–10.5 fps`) + 60fps everyday rest micro-life (`src/lib/companion-sequences.ts`, `src/lib/companion-motion.ts`, `src/components/companion/CompanionDock.tsx`, `tests/unit/companion-sequences.test.ts`, `tests/unit/companion-motion.test.ts`) | done | GLM (`glm-5.3`, 34 turns, `OUTCOME=ok`) | 0 | `check:parity` ✓ · `unit` 37/37 (554/554) ✓ · `lint` 0 err / 0 warn (`logical-css: ok`) ✓ · `typecheck` ✓ | Tightened `sit` transitions (`520ms → 300ms @ 10 fps`), `fallOnFloor` (`1.25s → 0.76s`), `getUpPush` (`0.92s → 0.46s @ 8.7 fps`), `dustOff` (`1.65s → 1.36s @ 10.5 fps`), `angry` (`1.45s → 1.15s`), `anticipation`/`landHold`/`perchSettle`; added pure `computeRestMicroLife` (`coffee` sip nod + `sipExhale` steam boost, `book` page-turn shift, `laptop` typing burst) applied only on calm warp poses (`!overrideSrc`); `walk` untouched (`f1e2825`) |
| 18 | Headroom-aware autonomous perching + 007b E2E WebP assertions (`src/lib/companion-dock.ts`, `src/components/companion/CompanionDock.tsx`, `tests/unit/companion-dock.test.ts`, `tests/e2e/us10-companion-dock.spec.ts`) | done | GLM (`glm-5.3`, 27 turns, `OUTCOME=ok`) | 0 | `check:parity` ✓ · `unit` 37/37 (558/558) ✓ · `lint` 0 err / 0 warn (`logical-css: ok`) ✓ · `typecheck` ✓ | Added pure `chooseClearPerchX` + backwards-compatible `obstacles` param on `selectBestPerch`, `scanPerchObstacles()` (called only on autonomous perch tick, never rAF), walk-arrival jump uses `cx = target.x` so Adham lands clear of headings/nav/filter bars; added 4 unit tests + WebP `status >= 400` and `coffee` quick-menu assertions in `us10-companion-dock.spec.ts` (`771d326`; E2E `us10` 30/30 active + 6 skip, `us1-work-case-study` 6/6) |
| 19 | Site-wide Awwwards editorial craft & anti-slop polish (`ServiceCard.tsx`, `services/page.tsx`, `page.tsx`, `about/page.tsx`, `work/page.tsx`, `TimelineList.tsx`, `ProcessList.tsx`, `CaseStudyView.tsx`) | done | GLM (`glm-5.3`, 50 turns, `OUTCOME=ok`) | 0 | `check:parity` ✓ · `unit` 37/37 (558/558) ✓ · `lint` 0 err / 0 warn (`logical-css: ok`) ✓ · `typecheck` ✓ | Removed repeated `Sparkles` icon on `ServiceCard` and replaced with optional editorial `01/02/03` `<BidiText>` badge (`services` + Home); upgraded Values, Services CTA, empty-filter, `ProcessList`, and `CaseStudyView` TL;DR/CTA/Prev-Next tiles to `.studio-card` with crisp dividers, `tabular-nums`, and `rounded-xl border-ink-line/20` LTR frames; added logical-CSS vertical timeline rail with centered `-start-[1.875rem]` accent dots on `TimelineList` (`/about` & `/resume`) (`1187721`; `a11y` 38/38 non-Turnstile, `layout` 64/64) |
| 20 | Final site-wide studio craft sweep (`FaqList.tsx`, `FaqSearch.tsx`, `EmptyCollectionNotice.tsx`, `about/page.tsx`, `NotFoundContent.tsx`, `HomeProcessRow.tsx`) | done | GLM (`glm-5.3`, 21 turns, `OUTCOME=ok`) | 0 | `check:parity` ✓ · `unit` 37/37 (558/558) ✓ · `lint` 0 err / 0 warn (`logical-css: ok`) ✓ · `typecheck` ✓ | Upgraded `FaqList` `<details>` to `.studio-card` with rotating chevron SVG + hidden native marker + answer divider; upgraded `FaqSearch` input/focus ring and empty state; upgraded `EmptyCollectionNotice` and `NotFoundContent` (`404` eyebrow + `bg-accent text-on-accent` pill) to `.studio-card`; balanced odd final card on `/about` Values (`sm:[&:nth-child(odd):last-child]:col-span-2`); harmonized `HomeProcessRow` badges to `rounded-xl` display type |
