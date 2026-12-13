# Implementation Plan: Studio Hero, Reusable Section Props & Seasons Infrastructure

**Branch**: `003-studio-hero-seasons` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `/specs/003-studio-hero-seasons/spec.md`

## Summary

Build "The Studio, Unfolded" visual layer and complete manual seasons infrastructure on top of Features 001 and 002 without touching primary brand accents or core content schemas:
1. **Bespoke cel-shaded studio hero (`src/components/studio/StudioHero.tsx`)**: Desktop studio workspace composition (`HeroDesktopScene`) plus a dedicated compact portrait mobile composition (`HeroMobileScene`) backed by typed swappable slots (`src/lib/studio-assets.ts`), reserving clean mascot perch space while keeping HTML `<h1>` text, availability badge, primary CTAs, optional Resume link, and intent navigation prominent above the fold and completely usable without JS.
2. **Reusable content-agnostic section props (`src/components/studio/StudioPropFrame.tsx` + section prop SVG accents)**: Generic framing and `data-perch` markers across Featured Work (`featured-monitor`), Skills (`skills-shelf`), Services Process (`process-board`), Testimonials (`testimonials-cards`), Timeline (`timeline-calendar`), About Photo (`about-photo`), FAQ (`faq-notebook`), Contact (`contact-desk`), and Footer (`footer-doormat`) — strictly omitted when sections are empty, never mirrored in RTL, and hidden on `/resume` print.
3. **Seasons Infrastructure (`src/styles/tokens.css`, `src/lib/seasons.ts`, `SiteSettings.ambientEffects`, `AmbientSeasonCanvas.tsx`, `AmbientEffectsToggle.tsx`)**: Extends Payload `SiteSettings` with `ambientEffects` (`'off' | 'subtle' | 'normal'`), pairs verified WCAG 2.2 AA secondary `--season` tokens across all 5 seasons × Daylight/Lamp-on, swaps studio window views & seasonal desk props declaratively, and adds an idle-deferred, capped `<canvas>` particle layer paired with a keyboard-accessible `44×44 px` header toggle (`src/lib/ambient-effects.ts`).

## Technical Context

**Language/Version**: TypeScript (Node `24.24.0` LTS, `pnpm 11.29.0`)  
**Primary Dependencies**: Next.js `16.5.1` (App Router), Payload CMS `3.95.0`, `next-intl` `4.17.1`, Tailwind CSS v4 (logical properties only), React `19.2.9`, `@opennextjs/cloudflare` `1.20.20`; zero new npm dependencies (custom `<canvas>` ambient renderer instead of external particle libraries per `02-content-seasons-tooling.md` §C.3)  
**Storage**: Cloudflare D1 (SQLite via Payload `@payloadcms/db-d1-sqlite` + additive `site_settings.ambient_effects` migration) & Workers KV (`unstable_cache` + signed `/api/revalidate` with `site-settings` tag); client `localStorage['ambient-effects']` for visitor motion pause override  
**Testing**: Vitest (`unit` + `int` against Miniflare D1), Playwright + `@axe-core/playwright` (`en-desktop`, `ar-desktop`, `mobile-360`, `reduced-motion`, `admin-en`, `admin-ar`), Lighthouse CI (`@lhci/cli`)  
**Target Platform**: Cloudflare Workers Free (`https://adham-kishawi.adhamkishawi.workers.dev`) public site + local Node two-factor dashboard (`DASHBOARD_ENABLED=true`, port `3100`/`3101`)  
**Project Type**: Full-stack bilingual Next.js + Payload CMS web application  
**Performance Goals**: Mobile p75 **LCP ≤ 2.5 s** (Home `<h1>` text remains LCP element), **CLS ≤ 0.1**, **INP ≤ 200 ms**; `<canvas>` single `rAF` loop deferred past idle/load, DPR ≤ 2, particle cap (`18–35` subtle, `35–60` normal), auto-paused when tab hidden or scrolled off-screen  
**Constraints**: `$0` stack (no R2, no paid services); `CLIENT_NAMESPACES` stays `['unavailable']`; zero physical `left`/`right` utilities in CSS (`scripts/check-logical-css.ts`); EN + AR message parity (`scripts/check-locale-parity.ts`); never mirror studio artwork in RTL; zero fabricated content  
**Scale/Scope**: 1 extended Payload global (`SiteSettings`), 1 additive D1 migration, 5 deterministic season presets × 2 lighting moods, 11 swappable studio visual slots (`desktop/mobile hero + 9 section props`), 10 `data-perch` anchors, all 7 public localized routes + header/footer

## Constitution Check

*GATE: Passed before Phase 0 and re-verified after Phase 1 design — zero exceptions required.*

| Principle | Status | How Feature 003 Complies |
|---|---|---|
| **I. Content First, Mascot as Enhancement** | ✅ PASS | Real SSR `<h1>`, availability badge, CTAs, and intent chips stay primary above the fold cleanly without scripts or future mascot; studio artwork uses `aria-hidden="true"`; empty sections omit both content and props. |
| **II. Bilingual Parity** | ✅ PASS | Every new UI/dashboard string added to both `messages/en.json` and `messages/ar.json` + Payload bilingual field labels (`scripts/check-locale-parity.ts`). Layout uses CSS logical utilities; all SVGs sit inside `dir="ltr"` containers so furniture/lamp/props never mirror in Arabic. |
| **III. Dashboard-Driven Content** | ✅ PASS | `activeSeason` and `ambientEffects` live in Payload `SiteSettings`, propagating via `revalidateTag('site-settings')` within 60 s. Generic section props + `StudioSlot` decouple content from artwork: new entries never need new illustrations or code. |
| **IV. Zero-Cost Stack** | ✅ PASS | Uses built-in CSS custom properties, inline/static SVG visual slots (`$0` Workers Static Assets), and a tiny custom `<canvas>` (~2–3 kB) instead of R2 or third-party CDN/libraries. |
| **V. Accessible by Default** | ✅ PASS | Verified ≥ `5.93:1` WCAG 2.2 AA contrast across all 5 seasons × 2 appearances (`tests/unit/contrast.test.ts`); `AmbientEffectsToggle` sits in `SiteHeader` with `44×44 px` target, constant bilingual label, `aria-pressed`, keyboard support, and hides when disabled/reduced-motion; `.print-hidden` hides ornaments on print. |
| **VI. Performance Budgets** | ✅ PASS | Text-first `<h1>` avoids blocking LCP; `<AmbientSeasonCanvas>` uses `next/dynamic(..., { ssr: false })` deferred after idle; off-screen sprite pre-rendering, capped DPR ≤ 2, `visibilitychange` + `IntersectionObserver` pausing, auto-disabled on `reducedMotion`, `saveData`, or `hardwareConcurrency <= 2`. |
| **VII. Honest & Authentic** | ✅ PASS | Zero fabricated stats, props never render on empty collections (`< 2` testimonials remain hidden cleanly), privacy policy seed discloses the local ambient-motion preference alongside appearance/language. |
| **VIII. Prove Risk Early, Keep It Simple** | ✅ PASS | Keeps mascot rig/biomechanics deferred cleanly to Feature 005 while freezing clean `data-perch` targets (`contracts/studio-slots.md`). Reuses existing `src/lib/appearance.ts` + `LampSwitch` patterns rather than inventing new state frameworks. |

## Project Structure

### Documentation (this feature)

```text
specs/003-studio-hero-seasons/
├── spec.md                       # Approved & clarified specification (Session 2026-12-11 Q1–Q5)
├── checklists/requirements.md    # Spec quality checklist (16/16 passing)
├── plan.md                       # This implementation plan
├── research.md                   # Phase 0 architectural & visual decisions
├── data-model.md                 # SiteSettings extension, SeasonPreset, VisitorPreferences, state matrix
├── quickstart.md                 # Local & preview validation scenarios
└── contracts/
    ├── season-tokens.md          # 5×2 CSS token contract, contrast pairs & AmbientEffectsToggle contract
    └── studio-slots.md           # Swappable visual slot manifest & canonical 10 data-perch IDs
```

### Source Code (repository root)

```text
src/
├── globals/
│   └── SiteSettings.ts                  # Add `ambientEffects` select (`off | subtle | normal`, default `subtle`)
├── migrations/
│   ├── 20261211_..._ambient_effects.ts  # Additive column on site_settings (`DEFAULT 'subtle'`)
│   └── index.ts                         # Register new migration
├── lib/
│   ├── settings.ts                      # Map + fallback `ambientEffects` onto PublicSiteSettings
│   ├── seasons.ts                       # Pure SeasonId / SeasonPreset / particle config & runtime gating logic
│   ├── studio-assets.ts                 # Swappable StudioSlot manifest + canonical data-perch helper
│   └── ambient-effects.ts               # Client localStorage store + `ambienteffectschange` event (mirrors appearance.ts)
├── styles/
│   ├── tokens.css                       # Add --season, --on-season, --season-soft, --ink-line across 5 seasons × 2 moods
│   └── globals.css                      # Hide studio props & ambient canvas in @media print
├── components/
│   ├── AmbientEffectsToggle.tsx         # Client WAI-ARIA toggle button (`44×44 px`) next to LampSwitch
│   ├── AmbientSeasonLoader.tsx          # Deferred idle client wrapper importing AmbientSeasonCanvas cleanly
│   ├── AmbientSeasonCanvas.tsx          # Lightweight capped 2D canvas seasonal particles with visibility/motion pause
│   ├── SiteHeader.tsx                   # Mount AmbientEffectsToggle next to LampSwitch cleanly
│   ├── SiteFooter.tsx                   # Wrap footer in `data-perch="footer-doormat"` + doormat SVG accent
│   └── studio/
│       ├── StudioHero.tsx               # Reading-safe Home opening composition (`hero-stage` perch) + desktop/mobile slots
│       ├── StudioHeroDesktopScene.tsx   # Cel-shaded desktop room layers + seasonal window view & desk props
│       ├── StudioHeroMobileScene.tsx    # Dedicated compact portrait mobile room composition
│       ├── StudioPropFrame.tsx          # Reusable prop container applying slot visuals + `data-perch` + print hide
│       └── StudioPropArtwork.tsx        # Cel-shaded section prop vectors (monitor, shelf, cork board, postcards, calendar, frame, notebook, mailbox/phone, doormat)
├── app/(frontend)/[locale]/
│   ├── layout.tsx                       # Pass season + ambientEffects settings cleanly + mount AmbientSeasonLoader
│   ├── page.tsx                         # Wire StudioHero + reusable section props + `data-perch` across Home sections
│   ├── work/page.tsx                    # Apply featured-monitor baseline / showcase framing when populated
│   ├── about/page.tsx                   # Apply `about-photo` frame & `timeline-calendar` motif when populated
│   ├── services/page.tsx                # Apply `process-board` framing & `faq-notebook` strip
│   ├── resume/page.tsx                  # Wrap skills block (`skills-shelf`) cleanly; props auto-hidden in print
│   └── faq/page.tsx                     # Wrap grouped FAQs in `faq-notebook` prop frame when populated
├── messages/
│   ├── en.json & ar.json                # Bilingual labels for ambient pause toggle & season hints
└── content/seed/
    ├── site-settings.json               # Add `"ambientEffects": "subtle"`
    └── portfolio-content.json           # Note strictly necessary ambient-effects preference in Privacy Policy baseline

specs/001-site-foundation/contracts/
└── public-settings.schema.json          # Add `ambientEffects` enum (`off | subtle | normal`) compatibly

tests/
├── unit/
│   ├── contrast.test.ts                 # Expand to assert all 5 [data-season] × [data-appearance] AA pairs
│   ├── seasons.test.ts                  # Pure preset lookup, caps, runtime gating, slot registry tests
│   └── public-settings.test.ts          # Update fixture/assertions for `ambientEffects`
├── int/
│   └── site-settings.int.spec.ts        # Assert `ambientEffects` validation, default & `site-settings` revalidation
└── e2e/
    ├── us3-studio-seasons.spec.ts       # Hero composition EN/AR unmirrored, mobile portrait, section props, ambient toggle & reduced-motion/no-JS, print hide
    ├── admin/us3-seasons-settings.spec.ts # Dashboard activeSeason + ambientEffects switch → public propagation
    └── a11y.spec.ts & layout.spec.ts    # Include Hero & seasonal verification cleanly
```

**Structure Decision**: Extends the single Next.js + Payload application established in Features 001–002, grouping bespoke studio visual components under `src/components/studio/` and pure seasonal configuration/slot manifests under `src/lib/`. All architectural decisions stay local and reversible cleanly without introducing external packages or paid services.

## Complexity Tracking

No Constitution violations or exceptions — all 8 principles are satisfied directly without extra complexity or workarounds.
