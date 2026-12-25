# Implementation Plan: Feature 007 — Living Painted Companion & Branching Tour

**Branch**: `007-companion-dock` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

## Architecture Summary

1. **Art Pipeline (`art/007-mascot-sheet/` -> `public/studio/mascot/`):**
   26 normalized `240x320` transparent RGBA WebPs (`168.1 KB` total, `5.3–8.0 KB` each) cut from seven approved hand-painted sheets (`sheet-1-core.png` … `sheet-7-sunglasses.png`, see `art/007-mascot-sheet/NOTES.md`) with jet-black curly hair lock, zero holes in white shirt/mug/book pages, standing baseline `y = 308` (`anchorRatio = 0.9625`), and card-perched sitting thigh anchor (`anchorRatio = 0.705`).
2. **CMS, Migration & Defaults (`src/globals/CompanionTour.ts`, `src/lib/companion-tour-defaults.ts`, `src/lib/content/companion-tour.ts`):**
   Owner-verified Payload global `companion-tour` with D1 migration `20261218_120000_companion_tour.ts` (51 columns, clean up & down verified), cached server reader (`['public-companion-tour-v2']`, tag `'companion-tour'`), starter seed, and pure client-safe defaults module `src/lib/companion-tour-defaults.ts` (preventing Payload server imports from entering browser bundles).
3. **Statechart & 60fps Motion Engine (`src/lib/companion-dock.ts`, `src/lib/companion-motion.ts`):**
   XState v5 `companionDockMachine` + pure physics helpers (`stepMascotPhysics`, `pickPageActivity`, `selectBestPerch`, `rectsOverlap`, `resolveRouteHint`, hide/show `localStorage` pub/sub) paired with `companion-motion.ts` (fixed `1/60s` accumulator math, `stepWalkVelocity`, crisp 4-beat `computeWalkGait` without onion-skin ghosting, `stepSquashSpring`, collar-pivot `stepCollarPendulum`, `computeContactShadow`, `computeAliveIdle`, and `stepMascotParticle`).
4. **Idle-Deferred UI & Controls (`CompanionDockLoader.tsx`, `CompanionDock.tsx`, `CompanionToggle.tsx`, `globals.css`):**
   Dynamic-imported after `load` + `requestIdleCallback({ timeout: 1200 })`. Zero React re-renders and zero DOM layout queries inside the single continuous `requestAnimationFrame` loop; pre-allocated 14-slot particle pool for dust puffs & coffee steam. `CompanionToggle` is a free corner button rendered by the loader at once (not idle-gated), so the visitor can always bring Adham back. The dock steps away while the big painted figure shows: in-flow figures via IntersectionObserver, the fixed studio stage via `data-studio-figure` published by `studio-day-runtime.ts`.

## Amendment: keeping off the words (2026-12-25)

`src/lib/companion-words.ts` compares his box with the lines of text, controls and pictures of the page (decoration does not count). `CompanionDock` asks 220 ms after scrolling or resizing settles, and every 700 ms while he is visible. Nothing runs per frame. The dock publishes `data-companion-aside` on `<html>`; `CompanionToggle` reads it to decide between "call him" and "hide him".

Alternatives rejected: reserving a margin for him (phones have none to give), and fading him to half opacity (text under him stays unreadable).

## Constitution check

| Principle | Check | Status |
|---|---|---|
| I. Content first | Loads after idle, steps aside for text, persistent hide button | PASS |
| II. Bilingual parity | Every line in English and Arabic; never mirrored | PASS |
| III. Dashboard-driven | Tour and reactions in the `companion-tour` global | PASS |
| IV. Zero cost | XState only, open source | PASS |
| V. Accessibility | Keyboard, focus return, reduced-motion still, axe on the open tour | PASS |
| VI. Performance | One loop, paused when hidden; field numbers wait for a deploy | PASS, not measured in the field |
| VII. Honesty | Copy written and edited by Adham | PASS |
| VIII. Simplicity | Hand-written physics, no engine | PASS |
