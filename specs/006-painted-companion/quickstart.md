# Quickstart: validate the painted companion

## Prerequisites

- `pnpm install`; local DB seeded (`pnpm seed:starter`) so Home has featured work, skills and
  services (all six stations).
- Dev server: `pnpm dev --port 3100` (never port 3000).

## Scenarios

1. **Stations (US1)** — desktop 1440×900, motion allowed: scroll `/en` from top to footer. At each
   station's settled position exactly one `[data-pose]` layer in `.studio-stage` has opacity 1 and it
   matches the station (desk, monitor, shelf, board, frames, door). Repeat in `/ar` and in the night
   theme. Expect no horizontal overflow and no console errors.
2. **Dissolve** — stop half-way between two stations: the two neighbouring layers are both below
   0.6 opacity; all others are 0.
3. **Rest (US3)** — switch "Ambient motion" off, scroll: only `data-pose="desk"` ever exceeds 0
   (and it fades out as in 005). Reload and switch to `/ar`: still resting. Switch on: poses return
   without a reload.
4. **Static fallbacks (US2)** — 390×844, then reduced motion, then JavaScript disabled: each
   `[data-station-vista]` contains its own `[data-pose]` layer; watching 10 s shows no change.
5. **Print** — print-preview `/en`: no figure.
6. **A11y** — run `pnpm exec playwright test tests/e2e/a11y.spec.ts`: zero serious/critical; Tab
   through Home: focus never lands in the figure.
7. **Performance** — first view network log: only `adham-hero-figure.webp` among figure images
   before the first scroll; pose images total ≤ 300 KB.

## Gates

`pnpm typecheck && pnpm lint && pnpm check:parity && pnpm test:unit` and
`pnpm exec playwright test tests/e2e/us9-companion.spec.ts`.
