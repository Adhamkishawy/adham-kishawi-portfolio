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

**Season harmony note**: winter Day `--season #2B5B84` is the closest hue to the new primary. Presets stay unchanged (003 decision); implementation includes a visual QA pass over winter × blueberry with a documented fallback (nudge winter toward icier `#2E6B7E`) only if the clash is real. Recorded as a task, not a preset change now.

## §2 Room architecture: fixed layered stage, not in-flow bands

**Decision**: `StudioRoomStage` renders in the locale layout behind `<main>` as fixed, viewport-anchored decorative layers: (1) wall plane with wainscot line, (2) window + view slot, (3) door, (4) shelf strip, (5) floor band anchored to the viewport bottom. Content scrolls OVER the room; layers parallax at gentle differential rates via `transform: translate3d` only. Mobile gets a simplified portrait stage (wall + floor + window). The hero's existing desk scene stays as the opening furniture; its outer "card" chrome dissolves into the room (backdrop continues behind it).

**Rationale**: a fixed stage has **no page-length seams at all** (FR-005 for 200-px Privacy to 20k-px Resume), costs one compositing layer per band, and makes "inside the room" literally true — the room stays around you while content moves. In-flow wall bands would need per-page choreography and stitch visibly on short/long pages.

**Alternatives**: repeating in-flow wall bands (seams, per-page tuning); a full-page SVG background-image (no parallax, no mood/season layering, harder print/no-JS control); canvas-drawn room (heavier, worse a11y/print story than DOM/SVG, duplicate of the ambient canvas idea).

**Coordinates/RTL**: room layers use physical `left/right` + `transform` (decorative, `aria-hidden`), never logical properties, so RTL mirrors layout only — art orientation is identical in AR (constitution II). The logical-CSS lint stays for content/layout code.

## §3 Motion system: one GSAP runtime, idle-loaded, CSS for micro

**Decision**: CSS handles micro-interactions (hover/focus, active-nav indicator, header scrolled state via a tiny `IntersectionObserver` island adding `data-scrolled`). One client runtime `StudioMotionLoader` — dynamically imported after `load`/idle exactly like `AmbientSeasonLoader` — registers GSAP core + ScrollTrigger once and owns: section reveals, room parallax, the lamp "breathing" glow, plant sway, and the first-visit intro timeline. It reads a single source of truth `src/lib/motion-gating.ts` (reduced-motion / save-data / ambient-paused / hidden-tab) and tears every animation down to zero updates when gated. `gsap.matchMedia()` gates the reduced-motion branches declaratively.

**Rationale**: constitution VI (one shared loop, off critical path) and V (motion > 5 s needs pause — the existing ambient control becomes the room-life control too, FR-013). CSS micro-interactions cost no JS and respect `prefers-reduced-motion` natively.

**Alternatives**: View Transitions API for everything (browser matrix + no scroll-linkage — rejected as the base); multiple small islands each with their own loops (violates the one-loop principle); keeping everything CSS-only (no parallax/intro choreography without hacks).

## §4 Page transitions + first-visit intro (spike-first)

**Decision**: time-boxed spike (constitution VIII) BEFORE build: (S2) evaluate Next 16.5 App Router cross-document transition options on the Cloudflare Worker — CSS `@view-transition` + MPA navigation if supported by the deployed Worker headers, else a lightweight in-app link intercept overlay (opacity fade of the room stage, never delaying navigation). The intro is a one-shot overlay: `sessionStorage`-backed once-flag (per visitor, `localStorage` for "never again"), skippable via button + Esc, starts only after the headline is painted, total ≤ 2.5 s, fully static under reduced-motion. Spike outcome recorded back here before tasks that depend on it.

**Rationale**: cross-document motion on Workers is the one genuinely unproven piece; everything else in this feature is incremental to known patterns.

**Alternatives**: full SPA-style route interception (fights App Router streaming + ISR), none (Adham explicitly asked for transitions).

## §5 Performance envelope

**Decision**: decorative additions budget ≤ 120 KB compressed per page (room SVG inlined as reused symbol defs + gzip; GSAP ≈ 24 KB gzip core-only tree-shaken, loaded post-idle); zero layout properties animated; `content-visibility` NOT used on the fixed stage (it is viewport-pinned anyway); parallax capped at ±24 px displacement; reveals are opacity/transform-only with `from` states that don't hide content when JS never runs (progressive: elements are visible by default; motion only enhances).

**Rationale**: LCP element remains the text headline (room is behind and non-blocking); CLS 0 by reserving nothing in flow; INP untouched because motion work is idle-time only. "Visible by default, enhanced by JS" is the same contract the hero uses today (FR-003).

## §6 What is explicitly NOT here

The mascot, its rig, tour branching, and any audio. The footer anchor (`data-coffee-anchor`) is a documented contract only. Dummy DEMO preview content is a separate chore branch (`chore/preview-dummy-data`) and orthogonal.
