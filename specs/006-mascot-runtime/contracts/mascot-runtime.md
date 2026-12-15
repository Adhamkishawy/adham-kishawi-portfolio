# Contract: Mascot Runtime DOM, CSS & Behavioral Guarantees (Feature 006)

## §1 Overlay Mount & Progressive Enhancement

- Mounted via `<MascotStage />` inside `src/app/(frontend)/[locale]/layout.tsx` outside page `<main>` content.
- Root container:
  ```html
  <div id="mascot-stage" data-mascot-stage data-mascot-mode="active|static|resting" aria-hidden="true">
    <!-- Optional dynamic canvas (active) OR calm static portrait (static) OR nothing (resting) -->
  </div>
  ```
- `#mascot-stage` MUST always carry `aria-hidden="true"` and `pointer-events: none` (`position: fixed; inset: 0; contain: layout style`). Interactive controls (e.g. `MascotToggle`) live outside `#mascot-stage` (not hidden by `aria-hidden`) in a floating accessible corner region with `pointer-events: auto` so keyboard/AT users always reach the toggle.
- `MascotRuntimeLoader` does **not** import or execute rig/canvas code until after `window.addEventListener('load', ...)` + `requestIdleCallback` (with fallback timeout), keeping initial HTML SSR and LCP untouched.
- With JS disabled (`html:not([data-js="1"])`) or under `@media print`, both `#mascot-stage` and `[data-mascot-toggle]` are hidden (`display: none`).

## §2 Rest / Call Control Contract

- Selector: `button[data-mascot-toggle]` with `type="button"` and `aria-pressed={resting}`.
- Accessible name (constant or crisp localized toggle label with EN/AR parity):
  - When active (`resting === false`): `Rest Adham` / `ريّح أدهم` (`aria-pressed="false"`).
  - When resting (`resting === true`): `Call Adham` / `نادي أدهم` (`aria-pressed="true"`).
- Minimum touch hit target: `min-h-11 min-w-11` (`>= 44×44 px`), visible `:focus-visible` ring matching site global tokens.
- Preference persists across page reloads and EN ↔ AR navigation via `localStorage['mascot:v1']`.

## §3 Perches, Focus Avoidance & Mobile Dock

- Desktop (`>= 1024 px`, fine pointer): reads `[data-perch]` and `[data-coffee-anchor]` once per layout/font/locale/scroll-refresh invalidation. Never calls `getBoundingClientRect()` in the per-frame rAF draw loop.
- Focused interactive elements trigger WCAG 2.4.11 overlap resolution so the rendered mascot rect (`x, y, w, h`) never overlaps the focused element's bounding rect.
- Mobile (`< 1024 px` or `(pointer: coarse)`): docks cleanly in bottom `inline-end` corner (`bottom-4 end-4`), does not jump across DOM elements, never obscures `[data-coffee-anchor]` or primary CTAs, and tucks subtly on fast vertical scroll.

## §4 Mood, Season & Instrumentation Hooks

- Mood & Pose attributes on `#mascot-stage`:
  - `data-mascot-mood="day|night"`
  - `data-mascot-season="default|winter|spring|summer|autumn"`
  - `data-mascot-sunglasses="worn|clipped"`
  - `data-mascot-pose="idle|walk|wave|point|thinking|yawn|coffee"`
  - `data-mascot-perch="<id>|dock|none"`
  - `data-mascot-focus-shifted="true|false"`
  - `data-mascot-frame-ms="<number>"` (smoothed rolling per-frame duration in ms, verified `< 4 ms`)
- Consumers (Feature `007` tour statechart, Feature `008` audio mouth flap) attach without replacing `#mascot-stage` or `MascotToggle`.
