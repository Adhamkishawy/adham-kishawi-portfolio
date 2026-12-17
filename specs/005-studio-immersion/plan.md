# Implementation Plan: Studio Immersion — the Whole Site Becomes the Room

**Branch**: `005-studio-immersion` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/005-studio-immersion/spec.md`

## Summary

Replace the "hero card on a plain background" composition with a full-page studio room that lives behind and around every public page, swap the primary accent to a WCAG-verified blueberry pair (Day `#3A4A9F`, Lamp-on `#93A7F7`), add a coordinated motion layer (living navbar, scroll reveals + room parallax, page transitions + first-visit intro, continuous ambient room life) with a hard reduced-motion/static fallback, and ship the bilingual coffee footer with a stable anchor contract for the future mascot. All decorative layers stay off the critical path; the existing slot/perch/season/ambient infrastructure (Feature 003) is reused, not replaced.

## Technical Context

**Language/Version**: TypeScript on Next.js 16.5.1 (App Router) — as locked in `docs/rnd/00-decisions.md`.

**Primary Dependencies**: Tailwind CSS 4 (tokens via `src/styles/tokens.css`), inline SVG prop artwork (`src/components/studio/StudioPropArtwork.tsx` + `src/lib/studio-assets.ts`), existing ambient canvas island (`src/components/AmbientSeasonLoader.tsx`); **new**: `gsap` + `ScrollTrigger` (free/OSS, already the constitutionally-locked animation stack, currently not installed). No other new dependencies.

**Storage**: none new — the feature is presentational. Content model, D1 and KV untouched.

**Testing**: Vitest (unit: palette/contrast fixtures, motion-gating logic, intro once-flag), Playwright public projects `en-desktop`/`ar-desktop`/`mobile-360`/`reduced-motion` (room presence, overflow, reveals off under reduced motion, footer), axe a11y scans, LHCI on affected pages. Existing suites must stay green.

**Target Platform**: Cloudflare Workers (OpenNext) free tier; modern browsers; 320–1920 px; LTR + RTL.

**Project Type**: web site (Next.js app in this repo).

**Performance Goals**: constitutional budgets unchanged — p75 mobile LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1; room + motion payload agreed byte budget ≤ 120 KB compressed decorative additions per page (research.md §5); one shared rAF loop, paused when hidden.

**Constraints**: reduced-motion/save-data ⇒ static room, zero continuous animation updates; print ⇒ room hidden; JS-off ⇒ full static room; illustrations never mirrored; $0 stack.

**Scale/Scope**: 9 public routes × 2 locales × 2 moods × 5 seasons; 4 user stories; no schema migrations.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| # | Principle | Verdict | Notes |
|---|-----------|---------|-------|
| I | Content first, mascot as enhancement | PASS | Room/motion are decorative layers exactly like the current props: `aria-hidden`, after LCP/idle, hide/pause controls, full no-JS experience. The only mascot gesture is an inert anchor (US4). |
| II | Bilingual parity | PASS | All new strings (coffee signature, intro skip label, any labels) in `messages/en.json` + `ar.json` with parity check; logical CSS only; art never mirrored — room layers use physical coordinates (research.md §2). |
| III | Dashboard-driven content | PASS | No visitor-facing content hardcoded; room/season/mood react to existing settings (`data-season`, `data-appearance`); empty sections still get a composed room (spec edge case). |
| IV | Zero-cost stack | PASS | GSAP is free/OSS; no service added; KV write behavior unchanged. |
| V | Accessible by default | PASS | FR-007/SC-003 keep WCAG 2.2 AA verified by axe + contrast fixtures; motion > 5 s ⇒ covered by existing ambient pause control extended to room life (FR-013); keyboard/focus untouched (FR-002). |
| VI | Performance budgets | PASS | Decorative layers dynamic-imported after idle (same pattern as `AmbientSeasonLoader`); transform-only motion; single shared loop; byte budget stated above; static fallback for save-data/low-end (research.md §5). |
| VII | Honest & authentic | PASS | No new claims; coffee signature is a craft note, not a metric; no fabricated anything. |
| VIII | Prove risk early, keep it simple | PASS | Two time-boxed spikes lead the tasks: (S1) room-layer rendering + parallax within budgets; (S2) App Router page-transition mechanism on Workers. No physics/extra libraries — GSAP only, per decisions doc. |

**Post-Phase-1 re-check**: still PASS — design adds no service, no schema, no new runtime beyond the locked GSAP; contracts keep the mascot anchor inert (Principle I) and print/no-JS paths explicit.

## Project Structure

### Documentation (this feature)

```text
specs/005-studio-immersion/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/
│   ├── room-dom.md      # the room stage DOM/CSS contract
│   ├── motion-layer.md  # motion system behavior contract
│   └── coffee-footer.md # footer signature + mascot anchor contract
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
src/
├── styles/
│   ├── tokens.css            # blueberry --accent swap (3 blocks) + room surface tokens
│   └── globals.css           # print additions, micro-interaction CSS, intro styles
├── components/
│   ├── studio/
│   │   ├── StudioRoomStage.tsx      # server: fixed room layers behind <main> (per-page shell)
│   │   ├── StudioRoomBackdrop.tsx   # server: inline-SVG wall/window/door/floor bands (day+night, seasons)
│   │   ├── StudioMotionLoader.tsx   # client, idle-deferred: GSAP runtime (reveals, parallax, room life)
│   │   ├── StudioIntro.tsx          # client: first-visit skippable intro overlay
│   │   └── (existing StudioHero*, StudioPropArtwork, StudioPropFrame — reused, adapted)
│   ├── SiteHeader.tsx        # scrolled state + active indicator classes (CSS-driven)
│   ├── header/ScrolledHeaderIsland.tsx  # tiny client: scroll state class toggle
│   └── SiteFooter.tsx        # coffee signature + anchor
├── lib/
│   ├── studio-room.ts        # room layer manifest + mood/season class resolution (pure, unit-tested)
│   └── motion-gating.ts      # reduced-motion/save-data/pause resolution (pure, unit-tested)
├── app/(frontend)/[locale]/layout.tsx  # mounts StudioRoomStage behind children
└── messages/{en,ar}.json     # coffee + intro + any new strings
docs/
├── rnd/00-decisions.md       # palette + art-direction amendment (FR-008)
└── design/theme-preview.html # regenerated blueberry preview
tests/
├── unit/studio-room.test.ts, motion-gating.test.ts, palette-contrast.test.ts
└── e2e/us1-room.spec.ts, us3-motion.spec.ts, us4-coffee-footer.spec.ts (+ a11y/layout expansions)
```

**Structure Decision**: single Next.js app (existing). The room is a layout-level decorative stage wrapping `<main>` content — content components and the prop system stay untouched except for class hooks (`data-room-anchor`), so the immersion is one coherent layer, not nine page rewrites.

## Amendment A — "A Day in the Studio" (2026-12-16/17)

Spec Amendment A (US5–US9, FR-018…FR-029) is built with these decisions:

- **Smooth scroll**: Lenis 1.3.30 (pinned) is the only engine — `autoRaf: false`, driven by the GSAP ticker, `lenis.on('scroll', ScrollTrigger.update)`, created only under the story gate with a fine pointer, destroyed on gate/media change and unmount. No Three.js.
- **Stage**: one wide painting as five aligned light plates (3200×1800 WebP, Real-ESRGAN x4plus upscales of 1344×756 generated plates; `-sm` variants via `srcset`). A fixed view behind the stations, clipped by a mask to the stations area; a single camera wrapper animated with transform only; cover-and-focus math in `src/lib/studio-day.ts` (pure, unit-tested). The stage starts after `load` + idle via a dynamic import (`studio-day-runtime.ts`).
- **Hero**: full-bleed painted room + transparent painted figure over a paper scrim; the intro is a CSS timeline (first frame complete before JS; off under reduced motion, save-data and no JS); ambient life via a tiny client island under the decoration gate; a scroll hand-off blends the hero camera into the stage camera.
- **Gates**: motion split into story vs decoration gates (data-model §5).
- **Schema**: `books` collection and `showServicePrices` settings toggle, each with a forward D1 migration; locally applied by dev push, remotely by the deploy workflow's migrate step (owner-gated).
- **Art pipeline**: Antigravity (`agy`) image generation outside spec-kit; provenance in `public/studio/CREDITS.md` and `art/*/NOTES.md`.
- **New touch-points**: `src/lib/studio-day.ts`, `src/components/studio/{StudioDayLoader,StationVista,studio-day-runtime,StudioHeroArt,StudioHeroLive,FramesExperience,HomeProcessRow}.tsx/ts`, `src/components/portfolio/Bookshelf.tsx`, `src/lib/bookshelf.ts`, `src/lib/content/books.ts`, `src/collections/Books.ts`, `src/components/CairoClock.tsx`, `src/lib/locale-format.ts`; e2e `us6-studio-day`, `us7-bookshelf`, `us8-home-gaps`.
- **Budgets**: plates ≤ ~150 KB each at 3200 px, ≤ ~70 KB at 1344 px; LCP element is the hero plate (measured ≈ 1.1–1.4 s at 1440×900 and 390×844 in Daylight on the dev server).

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

None — all principles pass.
