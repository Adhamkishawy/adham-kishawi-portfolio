# Implementation Plan: Into the Painting

**Branch**: `010-into-the-painting` | **Date**: 2026-12-25 | **Spec**: [spec.md](spec.md)

## Approach

One scene, no library: painted plates stand at real depths in CSS 3D and one camera transform moves
the world. The server renders the scene (`StudioScene.tsx`) in units of `--u`, so the first frame
needs no JavaScript. The runtime then takes over the camera.

- `src/lib/studio-scene.ts` (pure, unit-tested): room measurements, the entry path, and the
  conversion of feature 005's tested station framings into 3D cameras.
- `src/components/studio/studio-day-runtime.ts`: drives camera, light, shadows, poses, snow.
  The hero hand-off and the flat plates are removed.
- `StudioHero.tsx`: real HTML copy that moves with the house wall (it is a flat plane, so its
  projection is a plain translate + scale), then the welcome section.
- Light: painted morning plates with multiply washes for golden hour, dusk and night, plus the lamp.
- Art: `scripts/prepare-scene.py` cuts `art/010-into-the-painting/` into `public/studio/scene/`.

Inner pages and the still bands keep feature 005's plates.

## Constitution Check

| Principle | Result |
|---|---|
| I Content first | Pass: HTML copy, scene `aria-hidden` |
| II Bilingual parity | Pass: camera changes side, art never mirrored |
| III Dashboard content | Pass: copy, books, skills, steps from Payload |
| IV $0 | Pass: no new dependency or service |
| V Accessible | Pass: still version for reduced motion; axe at every station |
| VI Budgets | Pass if measured: small art on phones, transform/opacity only |
| VII Honest | Pass: no invented content |
| VIII Prove risk early | Pass: prototype approved first |

`docs/rnd/06-into-the-painting.md` lifts 05 §6 ("no 3D in v1") for this feature, by Adham's decision.
