# Contract: Companion layer (DOM, CSS and runtime)

The companion is decorative studio art. This contract fixes the markup hooks that the runtime,
CSS and e2e tests rely on.

## Markup

- Every figure layer is `.studio-figure[data-figure][data-pose="<station>"]` with CSS custom
  properties `--fig-x --fig-y --fig-w --fig-h` (painting fractions, unitless), containing
  `.studio-figure-shadow`, `img.studio-figure-img` (`alt=""`, explicit `width`/`height`,
  `draggable=false`) and the two light spans `.studio-figure-light.studio-figure-warm|shade`.
- Hero: exactly one layer, `data-pose="desk"` (unchanged position from feature 005).
- Stage (desktop cinematic): one layer per available pose, appended to `.studio-stage-camera`
  in room order; `opacity` written inline by the runtime; `data-pose-weight` is NOT written
  (tests read computed opacity).
- Vignette (`[data-station-vista="<station>"]`): one layer `data-pose="<station>"` inside each
  `.station-vignette` box when that station's pose is available; none otherwise.
- All of the above sit in `aria-hidden="true"`, `dir="ltr"` containers and have
  `pointer-events: none`.

## Runtime

- Each stage frame: `weights = poseWeights(q, ['desk', ...route], available, resting)`;
  every layer's opacity = `weights[station] ?? 0` (3 decimals, written only when changed).
- `resting` = `<html data-ambient-paused="true">`. On `ambienteffectschange` the runtime renders
  one frame immediately.
- An `error` event on a pose image removes that station from `available` for the session and
  re-renders.
- Hero hand-off: `shot.presence` = the desk weight; the hero's figure and the stage's desk layer
  share it (FR-013).

## CSS

- Breathing: `.studio-stage .studio-figure-img` animates `scale` (1 → 1.006, origin bottom centre,
  6 s, ease-in-out, infinite) only under
  `html:not([data-ambient-paused='true'])` and `(prefers-reduced-motion: no-preference)`.
  No breathing in vignettes or the hero.
- Print: `[data-figure]` is `display: none` (already in place since 005 T048).
- Night: the existing `--night` light masks apply to every layer unchanged.

## Test hooks

- e2e may read `getComputedStyle(layer).opacity` per `data-pose` at each station's settled scroll
  position, and `document.documentElement.dataset.ambientPaused`.
