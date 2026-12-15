# Implementation Plan: Mascot Runtime — Cut-Out Rig, DOM Perches & Progressive Presence

**Branch**: `006-mascot-runtime` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006-mascot-runtime/spec.md`

## Summary

Deliver Adham's interactive cut-out mascot runtime on top of the existing server-rendered Next.js + Studio Immersion site (`docs/rnd/00-decisions.md` §3, §6, §7) as strict progressive enhancement: a custom, dependency-minimal in-house cut-out skeletal rig rendered onto a small DPR-aware `<canvas>` (Concept-C palette/outfit matching `concepts/concept-c-mascot-pop.png`, with manifest overrides ready for future external PNG/WebP part sheets), driven by a single shared idle-deferred `requestAnimationFrame` / `gsap.ticker` loop (`< 4 ms` per frame), a cached `data-perch` + `data-coffee-anchor` document-space perch registry with WCAG 2.4.11 focus-avoidance on desktop, a non-intrusive bottom inline-end companion dock on mobile/coarse viewports, a calm static corner portrait for `prefers-reduced-motion` / `saveData` / ambient pause, and a persisted bilingual Rest/Call toggle (`Rest Adham` / `Call Adham` · `ريّح أدهم` / `نادي أدهم`). Daylight ↔ Lamp-on transitions (`appearancechange`) swap sunglasses between worn (Day) and collar-clipped with a warm mug, amber rim lighting, and a once-per-visit yawn (Night), while reading `<html data-season>`.

## Technical Context

**Language/Version**: TypeScript on Next.js 16.5.1 (App Router, React 19.3.1), Node 24.24.0, pnpm 11.29.0.

**Primary Dependencies**: Existing `gsap` 3.x + `ScrollTrigger` (single shared ticker), Tailwind CSS 4 (logical properties only), `next-intl` (server-passed strings to keep client bundle lean; `CLIENT_NAMESPACES` stays empty), React `useSyncExternalStore` + `localStorage['mascot:v1']`. **Zero new paid or third-party animation dependencies** (no Rive/Spine runtime, no Matter.js/Rapier physics engine).

**Storage**: Browser-only `localStorage['mascot:v1']` (`{ resting: boolean }` plus preserved unknown keys for Feature 007/008 forward compatibility) and `sessionStorage['mascot:yawned']` for one-per-visit Night yawn tracking. No D1/CMS schema migrations in `006`.

**Testing**: Vitest unit suite (`rig`, `perches`, `mascot-store`, frame-time `< 4 ms` kinematics benchmark, parity checks), Playwright across all 4 public projects (`en-desktop`, `ar-desktop`, `mobile-360`, `reduced-motion`), JS-off, `@media print`, and `axe-core` WCAG 2.2 AA scans.

**Target Platform**: Cloudflare Workers (OpenNext) Free Tier (zero SSR/edge runtime cost — client island dynamically imported after `load` + `requestIdleCallback`), desktop ≥ 1024 px + mobile 320–1023 px, EN LTR + AR RTL.

**Performance Goals**: Per-frame rig + canvas work `< 4 ms`; `0` active ticks when resting, paused, reduced-motion, or tab hidden; `CLS = 0` contribution; progressive load strictly after initial `load` + idle.

**Constraints**: `$0` stack; zero Rive/Spine; art pipeline outside spec-kit; `aria-hidden="true"` on overlay; never obscure CTAs or focused elements (WCAG 2.4.11); never mirror typography/asymmetric marks in RTL; absent under JS-off and `@media print`.

**Scale/Scope**: All public `[locale]` routes sharing `<StudioRoomStage />` and canonical `PERCH_IDS` (`src/lib/studio-assets.ts`) + `[data-coffee-anchor]`; 4 User Stories, 13 FRs, 5 SCs.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| # | Principle | Verdict | Notes |
|---|-----------|---------|-------|
| I | Content first, mascot as enhancement | PASS | Mounted in `[locale]/layout.tsx` via idle-deferred `MascotRuntimeLoader` (client dynamic import). Overlay root is `aria-hidden="true"` and `pointer-events: none`. Rest/Call control stops ticks and persists via `localStorage['mascot:v1']`. Full site works with JS off. |
| II | Bilingual parity | PASS | Server reads `mascot.*` strings from `messages/en.json` and `messages/ar.json` (parity-checked) and passes props to the toggle island. UI/dock alignment uses Tailwind logical utilities (`end-*`, `ps-*`); character parts use explicit directional facing rules rather than CSS `scaleX(-1)` on text/badges. |
| III | Dashboard-driven content | PASS | No hardcoded portfolio content; mascot reads existing server-set `data-appearance` / `data-season` and already-seeded `SiteSettings` signals. |
| IV | Zero-cost stack | PASS | Custom canvas cut-out rig in pure TypeScript + HTML5 2D Canvas, zero paid services or licensed runtimes. |
| V | Accessible by default | PASS | Toggle button has ≥ 44×44 px target, constant semantic/clear label + `aria-pressed`, visible `:focus-visible` ring. `prefers-reduced-motion` / `saveData` / ambient pause downgrade to static corner portrait (`0` ticks). Desktop perch solver implements WCAG 2.4.11 focus non-obscuration. |
| VI | Performance budgets | PASS | Dynamic import deferred past `load` + idle (`requestIdleCallback` with fallback timeout); single `gsap.ticker` / shared rAF loop paused on `document.hidden`; fixed container (`contain: strict`, `translate3d`); `< 4 ms` frame budget verified in unit & E2E instrumentation. |
| VII | Honest & authentic | PASS | Concept-C visual alignment without voice cloning or fabricated stats; modular manifest prepares clean swap for real hand-drawn PNG part drops later. |
| VIII | Prove risk early, keep it simple | PASS | Leads with Spike S1 (code-rig FK + 2D draw benchmark `< 4 ms`) and Spike S2 (`data-perch` cache invalidation across ScrollTrigger/RTL/focus-avoidance) recorded in `research.md` before full UI wiring. No heavy physics engines. |

**Post-Phase-1 re-check**: PASS — design preserves every zero-cost, bilingual, accessibility, and performance guardrail; deferred `007` (tour statechart/bubbles), `008` (audio), `009` (FAQ search) stay cleanly separated.

## Project Structure

### Documentation (this feature)

```text
specs/006-mascot-runtime/
├── plan.md                      # This file
├── research.md                  # Spike S1 (rig perf) & Spike S2 (perches/RTL/focus) + view-transition notes
├── data-model.md                # Entities: MascotRigState, PerchAnchor, MascotPlacement, MascotPreferences
├── quickstart.md                # Local verification & manual visual inspection commands
├── contracts/
│   └── mascot-runtime.md        # DOM/CSS/instrumentation/toggle contracts for 006 & future 007/008 consumers
└── tasks.md                     # Dependency-ordered tasks (generated next)
```

### Source Code (repository root)

```text
src/
├── lib/
│   └── mascot/
│       ├── rig.ts               # Pure skeletal rig hierarchy, FK solver, track blending (breathe, blink, walk, yawn, gaze)
│       ├── perches.ts           # Pure perch geometry math, viewport candidate selector, RTL edge helpers, WCAG 2.4.11 focus avoidance
│       ├── mascot-store.ts      # Persisted localStorage['mascot:v1'] store (resting state, session yawn guard) + useSyncExternalStore API
│       ├── concept-c-parts.ts   # Modular Concept-C palette/part geometry manifest + optional PNG/WebP slot override interface
│       └── canvas-renderer.ts   # Zero-allocation 2D canvas cut-out limb/head/sunglasses/mug/rim-light renderer (< 4 ms target)
├── components/
│   └── mascot/
│       ├── MascotStage.tsx            # Server wrapper in [locale]/layout.tsx passing localized toggle strings + initial props
│       ├── MascotRuntimeLoader.tsx    # Client loader: defers dynamic import until post-load/idle; hosts persistent toggle button
│       ├── MascotCanvasIsland.tsx     # Dynamically loaded active runtime: perch observer, focus tracker, shared rAF/ticker loop
│       └── MascotStaticPortrait.tsx   # Pure calm static SVG/HTML Concept-C bust/standing portrait for reduced-motion/static mode
├── styles/
│   └── globals.css              # `[data-mascot-stage]` print hide, `view-transition-name: mascot` pinning, toggle & dock polish
└── messages/
    ├── en.json                  # `mascot.*` localized Rest/Call & accessible status strings
    └── ar.json                  # Exact Egyptian Arabic parity keys
tests/
├── unit/
│   ├── mascot-rig.test.ts       # FK angles, track blending, yawn one-shot, frame timing < 4 ms benchmark
│   ├── mascot-perches.test.ts   # Cache hit/invalidation math, visible target selection, RTL dock coords, focus non-obscuration
│   └── mascot-store.test.ts     # localStorage['mascot:v1'] resilience, MotionGate coordination, session yawn flag
└── e2e/
    └── us6-mascot-runtime.spec.ts # Perches EN/AR, mobile-360 dock & no-CTA overlap, Rest/Call persist, reduced-motion, JS-off, print, Day↔Night, axe a11y
```

**Structure Decision**: Single Next.js App Router codebase. Zero D1 or Payload CMS schema changes in `006`; `MascotStage` mounts inside `src/app/(frontend)/[locale]/layout.tsx` outside `<main>` content flow with `viewTransitionName: 'mascot'` so public navigation stays glitch-free while keeping the mascot 100% additive.

## Complexity Tracking

> No constitution violations — table empty by design.
