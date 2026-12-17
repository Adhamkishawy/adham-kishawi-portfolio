# Contract: Motion Layer (Feature 005)

Behavioral contract of the motion system for tests and reviewers.

## §1 Runtime boundary

- CSS owns: hover/focus states, nav active indicator, header scrolled state (`data-scrolled` on `<header>`, set by `ScrolledHeaderIsland` via IntersectionObserver), appearance transitions (existing `.appearance-transition`).
- `StudioMotionLoader` (client, dynamically imported after `load`/idle — never on the critical path) owns: ScrollTrigger reveals, room parallax, lamp breathing glow, plant sway, intro timeline. It registers GSAP + ScrollTrigger exactly once per page (single shared ticker; `gsap.ticker.lagSmoothing` default; loops paused when `document.hidden`).

## §2 Gating (single source of truth: `src/lib/motion-gating.ts`)

`gate({prefersReducedMotion, saveData, ambientPaused, hidden}) → 'full' | 'static'`

- ANY input true ⇒ `'static'`.
- `'static'` ⇒ all registered animations killed and no new ones created; reveals render end-state; intro skipped; transitions instant. Recovery to `'full'` re-registers (except the intro, which stays skipped for the session once suppressed).
- The existing header ambient pause control now ALSO pauses room life (one control, one meaning — FR-013), and stays hidden when the dashboard level is `off` or the environment suppresses.
- **Amended 2026-12-17 (spec FR-028):** the gate above is the **decoration** gate only. Story motion — section reveals, page transitions, the About comic camera, the studio-day stage, Lenis and the header strokes — uses `resolveStoryGate`, which is `'static'` only for reduced motion or save-data. The ambient pause therefore stops decoration (snow, frost, room-life loops) and never the story.

## §3 Choreography limits

- Reveals: opacity + transform only, ≤ 500 ms, stagger ≤ 80 ms, ≤ 8 elements per viewport frame; never hide content pre-JS (progressive default-visible).
- Parallax: transform-only, cumulative displacement ≤ 24 px (research §5), disabled under `'static'`.
- Lamp breathing / plant sway: opacity/scale/rotate only, periods ≥ 4 s, amplitudes subtle (glow ±10% opacity), pause when layer off-screen or tab hidden.
- Page transitions: never block navigation or paint; content interactive immediately (S2 spike decides mechanism — CSS view-transition or overlay fade — recorded in research §4 before build).
- Intro *(retired 2026-12-16; the CSS hero intro of spec FR-024 replaces it)*: plays at most once per tab session; `studio-intro-seen` set on start; `studio-intro-never` honored; ≤ 2.5 s; skippable by button, Esc, and any navigation; begins only after first paint of the H1; never under `'static'`.

## §4 Instrumentation hooks (for SC-005 verification)

- `[data-motion-active="true|false"]` on `<html>` reflects the current gate — a test can assert `false` ⇒ zero active animations (checked via Playwright evaluating running CSS/JS animations count).
- The loader exposes nothing global except that attribute; no public API.
