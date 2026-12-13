# Research: Studio Immersion (Feature 005)

Phase 0 decisions. Each entry: Decision → Rationale → Alternatives considered. Verification commands and numbers are included where they are the evidence.

## §1 Blueberry primary palette (verified values)

**Decision**: Daylight `--accent: #3A4A9F` with `--on-accent: #FFFFFF`; Lamp-on `--accent: #93A7F7` with `--on-accent: #121921`. Same values in the `prefers-color-scheme: dark` no-JS fallback block. The lamp tokens (`--lamp`) stay amber — the lamp is diegetic light, not the brand accent.

Verified WCAG ratios (relative-luminance computation, 2026-12-12):

| Pair | Ratio | vs old teal |
|------|-------|-------------|
| Day `#3A4A9F` + white text | **7.89:1** | teal was 7.58:1 |
| Day `#3A4A9F` as text on `--bg #E9EEEC` | **6.73:1** | teal 6.46:1 |
| Day `#3A4A9F` on `--surface #F8FAF8` | 7.53:1 | — |
| Night `#93A7F7` + dark text `#121921` | **7.68:1** | amber was 9.79:1 |
| Night `#93A7F7` on `--bg #121921` / `--surface #1B2430` | 7.68 / 6.79:1 | — |

All pairs clear WCAG 2.2 AA (4.5:1) and the normal-text AAA bar (7:1). A unit test (`tests/unit/palette-contrast.test.ts`) recomputes these from `tokens.css` values so the guarantee survives refactors.

**Rationale**: "Blueberry" reads as a deep indigo-blue by day and a soft periwinkle under the lamp; both keep the site's calm, inky character and exceed every contrast gate the teal had to pass.

**Alternatives**: `#333F8F`/`#2C3A85` (darker, safer, but muddier on the greenish Daylight bg), `#4051B5` (fails AAA on white, 6.86:1 — still AA but weaker than every current pair), amber kept as night accent (rejected: Adham chose blueberry as THE primary in both moods).

**Season harmony note (T016 QA result, 2026-12-13)**: winter Day `--season #2B5B84` is the closest hue to the new primary. All 20 combinations (5 seasons × 2 moods × 2 locales) were captured on Home at 1440px (season + mood forced pre-paint via the `data-season`/`data-appearance` attributes — token-level harmony; the seasonal window art itself follows the dashboard's active season) and reviewed. **Verified, unchanged** — no nudge applied: winter × blueberry reads as one coherent cool family in both moods (icy low-saturation atmosphere vs. saturated indigo actions — analogous in night, stratified by saturation in day; no vibrating or muddy pairs), and the warm seasons (autumn reviewed as the control) form a disciplined complementary scheme with the accent. The documented fallback (winter day → icier `#2E6B7E`) stays on the shelf, unused.

## §2 Room architecture: in-flow room (architecture B — amended after Adham's 2026-12-12 review)

**Decision (amended)**: the first build used a viewport-FIXED stage; Adham's review + the visual-qa loop (5.5 → 8.5/10 over 4 cycles) showed it reads as "props floating in gray" — the wall never moves with the scroll. **Architecture B**: the stage is `position: absolute; inset: 0` inside a RELATIVE wrapper around the whole page (header/main/footer) in the locale layout, so it spans exactly the rendered document height. The wall scrolls WITH the content; the wainscot + floorboard bands anchor to the PAGE bottom (the wrapper gets `padding-bottom: floor-height` so the footer never sits on the tiles); a ceiling trim line tops the frame. Furniture is absolutely placed INSIDE the page at gutter positions — window hung top-right, a wall-gallery cluster (clock + frames + small shelf) mid-right, the library bookcase standing on the floor bottom-left, the door standing bottom-right — each floor piece with a cel contact-shadow ellipse. Furniture shows only ≥ 1440px (where the gutter ≥ 240px) and anchors to the CONTENT column edges (`calc(50% ± 31rem)`), so it can never sit behind text in either locale. The hero desk sits on a rug (not a private floor strip) with an angled front edge.

**Rationale**: "scroll = walking along the studio wall" is the experience Adham asked for; absolute-in-flow gives exact page-height coverage (no seams on any page length, FR-005) with zero JS; gutter-anchored furniture makes collisions structurally impossible rather than tuned-away.

**Alternatives**: viewport-fixed stage (rejected — reads as floating props; kept only as a documented dead end); repeating in-flow SVG bands per section (per-page tuning, seams); canvas-drawn room (heavier, worse a11y/print story).

**Review artifacts**: visual-qa cycles logged in the feature branch commits; final state 8.5/10 (EN 1920) with RTL pass (art unmirrored, bidi correct).

**Coordinates/RTL**: room layers use physical `left/right` + `transform` (decorative, `aria-hidden`), never logical properties, so RTL mirrors layout only — art orientation is identical in AR (constitution II). The logical-CSS lint stays for content/layout code.

## §3 Motion system: one GSAP runtime, idle-loaded, CSS for micro

**Decision**: CSS handles micro-interactions (hover/focus, active-nav indicator, header scrolled state via a tiny `IntersectionObserver` island adding `data-scrolled`). One client runtime `StudioMotionLoader` — dynamically imported after `load`/idle exactly like `AmbientSeasonLoader` — registers GSAP core + ScrollTrigger once and owns: section reveals, room parallax, the lamp "breathing" glow, plant sway, and the first-visit intro timeline. It reads a single source of truth `src/lib/motion-gating.ts` (reduced-motion / save-data / ambient-paused / hidden-tab) and tears every animation down to zero updates when gated. `gsap.matchMedia()` gates the reduced-motion branches declaratively.

**Rationale**: constitution VI (one shared loop, off critical path) and V (motion > 5 s needs pause — the existing ambient control becomes the room-life control too, FR-013). CSS micro-interactions cost no JS and respect `prefers-reduced-motion` natively.

**Alternatives**: View Transitions API for everything (browser matrix + no scroll-linkage — rejected as the base); multiple small islands each with their own loops (violates the one-loop principle); keeping everything CSS-only (no parallax/intro choreography without hacks).

## §4 Page transitions + first-visit intro (spike-first)

**Decision (spike S2 outcome, recorded 2026-12-13 before T023)**: **React `<ViewTransition>`** — a short opacity-only crossfade of the page body on `next-intl` `<Link>` navigations. Requires the minor React bump `19.2.9 → 19.3.1` (`<ViewTransition>` ships in 19.3; Next 16.5.1 peers accept `^19.0.0`, Payload peers only on graphql — no other constraint moves; noted in `docs/rnd/00-decisions.md` §stack). Each public page wraps its `<main>` in a shared `RouteViewTransition` server component (`name="page-body" share="auto" default="none"` — layouts never animate, so the wrapper lives in every `page.tsx`, not the locale layout). CSS (globals.css) overrides React's 250 ms default with a ~180 ms opacity-only fade, passes pointer events through (`::view-transition { pointer-events: none }` — content stays interactive), and kills the animation to 0 s under all three static gates: `@media (prefers-reduced-motion: reduce)`, `html[data-ambient-paused="true"]`, and `html[data-motion-active="false"]`. Browsers without View Transitions support navigate normally (progressive enhancement — no JS of ours runs for this).

**Spike evidence** (dev server 3100, Playwright Chromium, throwaway wrappers on `/en` + `/en/work`, `spike-view-transition-check.mjs`): `document.startViewTransition` instrumented — exactly 1 call per Link click, `transition.ready` + `transition.finished` both resolve, `::view-transition-group(page-body)` live during the transition (553 computed-style entries), 7 CSS animations at React's default 250 ms running at ready-time. Under `reducedMotion: 'reduce'` the mechanism still engages (our CSS 0 s kill lands with T023).

**Rationale**: both alternatives lose to it. CSS `@view-transition { navigation: auto }` only fires on cross-document (MPA) navigations — this site's internal links are App Router client-side `<Link>`s, so it would never run; the link-intercept overlay fade needs custom JS and risks delaying navigation (contract: content interactive immediately). React's integration is declarative, activates on Link/router transitions automatically, and degrades to plain navigation without support.

**Alternatives**: CSS MPA `@view-transition` (rejected — never fires for client-side navigations, evidence above); link-intercept overlay fade (rejected — custom JS + delay risk); `document.startViewTransition()` wrapped around `router.push` (rejected — must hold the navigation hostage until the new tree commits); no transitions (rejected — Adham explicitly asked for them).

**Intro (unchanged from plan)**: one-shot overlay; `sessionStorage` `studio-intro-seen` set on start; `localStorage` `studio-intro-never` honored; ≤ 2.5 s; skippable via button + Esc + any navigation; starts only after the H1's first paint; fully static under `'static'`.

## §5 Performance envelope

**Decision**: decorative additions budget ≤ 120 KB compressed per page (room SVG inlined as reused symbol defs + gzip; GSAP ≈ 24 KB gzip core-only tree-shaken, loaded post-idle); zero layout properties animated; `content-visibility` NOT used on the fixed stage (it is viewport-pinned anyway); parallax capped at ±24 px displacement; reveals are opacity/transform-only with `from` states that don't hide content when JS never runs (progressive: elements are visible by default; motion only enhances).

**Rationale**: LCP element remains the text headline (room is behind and non-blocking); CLS 0 by reserving nothing in flow; INP untouched because motion work is idle-time only. "Visible by default, enhanced by JS" is the same contract the hero uses today (FR-003).

## §6 What is explicitly NOT here

The mascot, its rig, tour branching, and any audio. The footer anchor (`data-coffee-anchor`) is a documented contract only. Dummy DEMO preview content is a separate chore branch (`chore/preview-dummy-data`) and orthogonal.
