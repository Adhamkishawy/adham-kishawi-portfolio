# Implementation Plan: Painted Companion — Adham Through the Day

**Branch**: `006-painted-companion` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/006-painted-companion/spec.md`

## Summary

Give the studio painting of feature 005 one painted pose of Adham per station and let the
existing camera decide which pose shows. A pure helper `poseWeights(q, route, available, resting)`
turns the stage's station progress `q` into one opacity per pose (a calm dissolve concentrated in
the middle of each camera move, so two full-strength figures never coexist). The stage runtime
builds one `.studio-figure` layer per available pose inside its painting camera (same light masks
as today) and writes those opacities each frame; the hero hand-off keeps using the desk pose. The
static station vignettes (mobile, reduced motion, JS off) render their station's pose in the
vignette's painting-sized box, server-side. Breathing is a CSS-only decoration loop. The visitor's
existing, persisted "Ambient motion" switch doubles as the companion's rest control. Pose art is
a manual art milestone (`art/006-poses/` → cut-outs in `public/studio/poses/`); until a pose is
marked available its station keeps the feature-005 behaviour.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19.3, Next.js 16.5.1 App Router

**Primary Dependencies**: existing only — GSAP (stage frame via the 005 runtime), Lenis; no new packages (Principles IV, VIII)

**Storage**: none (static art in `public/`; the rest choice reuses the ambient toggle's stored preference)

**Testing**: Vitest (pure helpers in `src/lib/studio-day.ts`), Playwright (`tests/e2e/us9-companion.spec.ts` on the 4 public projects incl. mobile 360 and reduced motion), axe via the existing a11y spec

**Target Platform**: Cloudflare Workers (OpenNext) serving the public site; evergreen browsers

**Project Type**: web application (single Next.js app with Payload)

**Performance Goals**: no change to Home LCP/CLS vs the 005 baseline; per-frame stage work stays inside the existing `< 4 ms` budget (≤ 6 extra opacity writes, skipped when unchanged)

**Constraints**: art never mirrored; decorative (`aria-hidden`), never intercepts pointer or focus; hidden in print; poses ≤ ~60 KB each (WebP with alpha), lazy; no layout shift

**Scale/Scope**: 6 stations, 5 new pose images; changes in 1 helper module, the stage runtime, 2 components, CSS; 1 new e2e spec

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Content first, mascot as enhancement | Figure lives inside the decorative painting (`aria-hidden`, `pointer-events: none`), never over content; stage poses load with the stage (after idle); persistent rest via the existing "Ambient motion" switch (FR-006) | PASS |
| II. Bilingual parity | No new visitor-facing text; art never mirrored, positions are painting fractions | PASS |
| III. Dashboard-driven content | No content added (art only); stations still come from dashboard data | PASS |
| IV. Zero-cost stack | No new services or packages; art via the free Antigravity image tool | PASS |
| V. Accessible by default | Reduced motion → static poses, no breathing; the looping decoration is stoppable by the persisted ambient switch; figure never focusable; axe gate | PASS |
| VI. Performance budgets | Hero pose unchanged (the only pose loaded with the page); others lazy; opacity/transform only; no extra rAF loop (reuses the stage frame) | PASS |
| VII. Honest & authentic | The figure is Adham himself, with consent; credits recorded; no invented claims | PASS |
| VIII. Prove risk early, keep it simple | Art spike first (poses generated before code); poses instead of a skeletal rig; fallback keeps 005 behaviour | PASS |

Post-design re-check (after Phase 1): unchanged — PASS. No violations; Complexity Tracking empty.

## Project Structure

### Documentation (this feature)

```text
specs/006-painted-companion/
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   └── companion-layer.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/lib/studio-day.ts                        # STATION_POSES table, poseWeights(), availablePoses()
src/components/studio/studio-day-runtime.ts  # one figure layer per pose, opacity per frame, rest listener
src/components/studio/StudioHeroArt.tsx      # StudioFigure accepts a pose (desk default)
src/components/studio/StationVista.tsx       # static pose inside each vignette
src/styles/globals.css                       # pose layers, breathing loop (decoration gate), print
public/studio/poses/*.webp                   # cut-outs (art milestone)
public/studio/CREDITS.md                     # pose credits
art/006-poses/                               # generated sources + NOTES.md
tests/unit/studio-day.test.ts                # poseWeights / availability / fallback
tests/e2e/us9-companion.spec.ts              # stations, rest, static fallbacks, print, a11y
```

**Structure Decision**: extend the feature-005 studio-day engine in place; no new modules beyond
the pose table and helper, so the stage, hero and vignettes share one source of geometry.

## Complexity Tracking

No constitution violations to justify.
