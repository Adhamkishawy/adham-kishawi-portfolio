# Data Model — Feature 006 (`006-mascot-runtime`)

## 1. `MascotRigState` (in-memory animation state, `src/lib/mascot/rig.ts`)

| Field | Type / Enum | Constraints / Validation | Default |
|---|---|---|---|
| `pose` | `'idle' \| 'walk' \| 'wave' \| 'point' \| 'thinking' \| 'yawn' \| 'coffee'` | Finite enum; `'yawn'` plays once for `1.4s` then returns to `'idle'` | `'idle'` |
| `mood` | `'day' \| 'night'` | Synchronized with `<html data-appearance>` via `appearancechange` | `'day'` |
| `season` | `'default' \| 'winter' \| 'spring' \| 'summer' \| 'autumn'` | Synchronized with `<html data-season>` | `'winter'` |
| `facing` | `1 \| -1` | Physical facing sign (`1` right, `-1` left); never flips UI labels | `1` |
| `clockMs` | `number` | Non-negative monotonic ms; `dt` clamped `<= 50 ms` per step | `0` |
| `walkPhase` | `number` | Radians `[0, 2π)` advancing proportional to horizontal travel | `0` |
| `blinkFactor` | `number` | Clamped `[0, 1]` (`0` open, `1` closed); deterministic ~4.2s cycle | `0` |
| `gazeX` | `number` | Clamped `[-1, 1]` | `0` |
| `gazeY` | `number` | Clamped `[-1, 1]` | `0` |
| `sunglassesMode` | `'worn' \| 'clipped'` | `'worn'` when `mood === 'day'`; `'clipped'` when `mood === 'night'` | `'worn'` |
| `holdingMug` | `boolean` | `true` when `mood === 'night'` or `pose === 'coffee'` | `false` |
| `yawnProgress` | `number` | Clamped `[0, 1]`; > 0 only during active Night first-switch yawn | `0` |

## 2. `PerchAnchor` & `MascotPlacement` (`src/lib/mascot/perches.ts`)

| Entity.Field | Type | Constraints | Notes |
|---|---|---|---|
| `PerchAnchor.id` | `PerchId \| 'coffee-anchor'` | Canonical IDs from `src/lib/studio-assets.ts` + `'coffee-anchor'` | Discovered from `[data-perch]`, `[data-coffee-anchor]` |
| `PerchAnchor.x1` | `number` | Document px, finite, `x1 < x2` | Left bound in document space |
| `PerchAnchor.x2` | `number` | Document px, finite, `x2 > x1` | Right bound in document space |
| `PerchAnchor.y` | `number` | Document px `>= 0` | Baseline Y where mascot feet stand or hover |
| `PerchAnchor.width` | `number` | `> 0` | Target element width |
| `PerchAnchor.height` | `number` | `> 0` | Target element height |
| `PerchAnchor.priority` | `number` | Integer `0..100` | Deterministic tie-breaker when multiple perches share viewport |
| `FocusClearanceRect` | `{ left, top, right, bottom }` | Viewport px; `null` when nothing interactive is focused | Read once on `focusin`, cleared on `focusout` |
| `MascotPlacement.mode` | `'perch' \| 'dock'` | Viewport width `< 1024` or coarse pointer ⇒ `'dock'` | Responsive switch |
| `MascotPlacement.x` | `number` | Clamped inside `[margin, viewportW - spriteW - margin]` | Viewport X target (`translate3d`) |
| `MascotPlacement.y` | `number` | Clamped inside `[headerClearance, viewportH - spriteH - bottomMargin]` | Viewport Y target (`translate3d`) |
| `MascotPlacement.shiftedFromFocus` | `boolean` | `true` iff focus clearance nudged placement | Enables E2E WCAG 2.4.11 assertion |

## 3. `MascotPreferences` (`src/lib/mascot/mascot-store.ts`)

| Field | Storage | Constraints | Notes |
|---|---|---|---|
| `MascotPreferences.resting` | `localStorage['mascot:v1']` JSON (`{ resting: boolean, ...otherKeys }`) | Boolean strictly validated; storage exceptions fail gracefully to `false` | Forward-compatible: unknown keys (`tourStep`, `muted`, etc.) from future features preserved on write |
| `MascotSessionFlags.yawnedNight` | `sessionStorage['mascot:yawned']` | `'1'` after first `day -> night` transition of session | Prevents repeating yawn on every subsequent toggle |
| `MascotRuntimeMode` | Derived from `MotionGate` + `MascotPreferences.resting` | `'active' \| 'static' \| 'resting'` | `resting => 'resting'`; `gate === 'static' => 'static'`; else `'active'` |
