# Implementation Plan: Mascot Runtime

**Branch**: `feat/006-mascot-runtime` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Summary

A code-driven cut-out rig drawn on one small fixed `<canvas>` overlay, loaded after `load` + idle, behind a single pure "plan" gate (off / live / portrait). The behaviour core is pure TypeScript (pose solver, actor stepper, gate, avoidance, perch geometry) so it is unit-testable without a browser; the React layer only owns the canvas, one rAF loop and the visible rest/call control.

## Technical Context

- **Language/stack**: TypeScript, Next.js 16.5 App Router, React 19.3, Payload 3.95 (D1), next-intl, Tailwind + logical CSS only.
- **Storage**: visitor preference `localStorage['mascot']` (`active`|`rest`, strictly necessary UI preference, no consent needed); session flags in `sessionStorage` (`mascot-entered`, `mascot-yawned`). Settings: two new `SiteSettings` fields (`mascotEnabled`, `mascotOnMobile`) via one forward D1 migration.
- **Testing**: Vitest unit (pure core), Playwright e2e (control, reduced motion, persistence).
- **Performance**: client chunk loaded with `next/dynamic` (`ssr:false`) after `load` + `requestIdleCallback`; one rAF loop; DPR capped at 2; per-frame script time sampled and the runtime self-degrades to portrait if the rolling average exceeds 4 ms.
- **Constraints**: site complete without the mascot; `aria-hidden` canvas, `pointer-events:none`; illustration never mirrored for RTL (only the side of the screen changes; a side-view figure still faces its walking direction); $0 stack, no new dependency.

## Constitution Check

| Principle | Status |
|---|---|
| Mascot is progressive enhancement, hide control, reduced-motion portrait | Pass (FR-001/009/010) |
| Bilingual parity, logical CSS, never mirror illustrations | Pass: strings in both locales; canvas uses a physical-x model with a documented `inset: auto auto 0 0` |
| Nothing hardcoded | Pass: enable/mobile come from Payload |
| Budgets | Pass: idle load, one loop, self-degrade |
| $0 | Pass |

## Design

```text
src/lib/mascot/
  rig.ts       part manifest (names, parents, pivots, z) + solvePose() (pure)
  actor.ts     stepActor(): entrance, follow target, wave, leave, yawn (pure)
  plan.ts      resolveMascotPlan(), resolveAvoidance(), scroll->target mapping (pure)
  perches.ts   perch geometry + DOM registry (IntersectionObserver/ResizeObserver, rAF-coalesced)
  draw.ts      placeholder part artwork + renderer (canvas)
src/components/mascot/
  MascotLoader.tsx   idle gate, preference, visible rest/call control, lazy runtime
  MascotRuntime.tsx  canvas, rAF loop, input listeners, appearance + focus avoidance
src/styles/mascot.css
```

- **Rig**: 15 parts (pelvis, torso, head, hair, glasses, glasses clip, two-segment arms and legs, mug). `public/mascot/manifest.json` is optional: when it exists and lists `src` images they replace the procedural placeholder per part (FR-018, art is a manual milestone).
- **Placement**: figure x runs along the viewport floor line; target x follows scroll progress mapped in reading direction (start side at top of page), so he walks in the scroll direction.
- **Perches**: `[data-perch="kind"]` elements; registry keeps rect + availability and exposes `get(kind)` for 007.
- **Settings**: `mascotEnabled` (default true), `mascotOnMobile` (default false); migration `20261217_150000_mascot_settings`.
- **Out of scope**: tour/statechart, bubbles, audio, final art.
