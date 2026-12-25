# Implementation plan: 007b — Alive in motion

**Branch**: `007b-alive-motion` | **Spec**: [spec.md](./spec.md)

The working design is [../007-companion-dock/mesh-warp-plan.md](../007-companion-dock/mesh-warp-plan.md), sections 9 to 12. This page is the summary.

## Approach

1. **Painted frames:** `src/lib/companion-sequences.ts` lists the frames of each action and plays them at about 12 per second. An action's frames are fetched the first time it plays, and it plays only when all of them are decoded.
2. **Soft warp:** `src/lib/companion-warp.ts` bends the current frame in horizontal strips on a 2D canvas (`MascotWarpCanvas.tsx`), with the feet pinned.
3. **Physics:** `src/lib/companion-motion.ts` runs fixed sub-steps with one paint per frame.
4. **Art:** guide sheets are painted over by the image generator, then cut out by `art/007b-frames/process_actions.py`.

## Constitution check

All eight principles pass. No new dependency; the calm modes fetch one still; loops stop when the tab is hidden. Generated video was tried and dropped because it lost the painted style.
