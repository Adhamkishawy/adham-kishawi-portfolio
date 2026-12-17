# Data Model: Painted Companion

No persisted data is added. Two in-code entities.

## StationPose (static table `STATION_POSES` in `src/lib/studio-day.ts`)

| Field | Type | Rule |
|---|---|---|
| `station` | `StationId` (`desk` · `monitor` · `shelf` · `board` · `frames` · `door`) | one entry per station; key of the table |
| `src` | string (path under `public/`) | `/studio/poses/<station>.webp`; desk reuses `/studio/adham-hero-figure.webp` |
| `width`, `height` | integer px | intrinsic size of the cut-out (no layout shift) |
| `box` | `PlateRect` `{ x, y, w, h }` in painting fractions (0…1) | feet rest on the room's floor; `h` gives the same body scale as the hero pose (±5 %) |
| `available` | boolean | `false` until the art lands; desk is always `true` |

Derived: `availablePoses(): StationId[]` — stations whose pose ships.

## Pose weights (pure function `poseWeights`)

Input: station progress `q` (0 = desk … n = last station), the full route (`['desk', ...route]`),
the available stations, and `resting` (ambient paused).

Output: `Partial<Record<StationId, number>>`, each 0…1.

Rules:
1. `resting` or no pose besides desk available → `{ desk: figurePresence(q) }` (feature-005 behaviour).
2. Otherwise, for `i = floor(q)`, `t = q − i`: the route's station `i` weight is
   `1 − ease((t − 0.25) / 0.30)` and station `i + 1` is `ease((t − 0.45) / 0.30)` (both clamped);
   every other station 0.
3. A station whose pose is unavailable gets weight 0 (its share is NOT moved elsewhere), except the
   desk, which keeps the feature-005 fade `figurePresence(q)` while the camera leaves it.
4. Weights are symmetric in scroll direction (pure function of `q`).

## Rest preference

Existing: `localStorage` key and `<html data-ambient-paused>` of `src/lib/ambient-effects.ts`.
State transitions: `on → paused` (ambient switch off) ⇒ companion rests; `paused → on` ⇒ station
poses return on the next frame (the runtime re-renders on `ambienteffectschange`).
