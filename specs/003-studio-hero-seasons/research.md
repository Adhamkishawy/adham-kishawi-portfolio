# Research & Architecture Decisions: Feature 003 (`003-studio-hero-seasons`)

**Date**: 2026-12-11 · **Sources**: `docs/rnd/00-decisions.md`, `docs/rnd/02-content-seasons-tooling.md` §C, `docs/rnd/03-visual-concept.md`, `docs/rnd/04-skills-map.md`, `docs/design/theme-preview.html`

## 1. Studio Artwork & Swappable Visual Slots

- **Decision**: Ship bespoke, cel-shaded inline SVG studio compositions (with a uniform `#3A2A20` `--ink-line` outline stroke and palette tokens) wrapped in a typed `StudioSlot` asset registry (`src/lib/studio-assets.ts`) supporting seamless future replacement with external raster files (`public/studio/...`) or custom slot entries without touching page layouts or component code.
- **Rationale**:
  - Satisfies the Q1 clarification decision, `$0` hosting constraint (`Principle IV`, zero R2 needed), and LCP budget (`Principle VI`): inline SVG renders with the initial SSR document with zero image network waterfall, keeping the Home `<h1>` text as the LCP element.
  - Inline SVGs themed via CSS custom properties (`--bg`, `--surface`, `--khaki`, `--brown`, `--lamp`, `--season`, `--season-soft`, `--ink-line`) automatically adapt between `[data-appearance="day"]`, `[data-appearance="night"]`, and all five `[data-season]` presets without duplicating 10 artwork variants per prop.
  - Every visual wrapper uses `dir="ltr"` and `aria-hidden="true"` so studio illustrations and furniture never mirror horizontally in Arabic RTL (`Principle II`) and never clutter screen readers (`Principle V`).
- **Alternatives Considered**:
  - Waiting on external Gemini/Krita raster renders before building the studio layer → rejected (blocks Feature 003 verification and adds multi-variant lighting/season image bloat).
  - Generic wireframe placeholder boxes → rejected by Adham in Q1 (ships an unfinished site instead of cohesive visual craft).

## 2. Mobile Portrait Hero Composition vs. Desktop Composition

- **Decision**: Provide two dedicated swappable hero composition slots driven by CSS breakpoints with zero layout shift:
  - **Desktop (`lg` and up)**: Balanced two-column studio layout where the reading column (`<h1>`, role, intro, availability badge, two CTAs, optional resume shortcut, and intent chips) occupies the reading-start track (left in EN, right in AR via logical CSS) and the unmirrored desktop workspace illustration occupies the companion column, reserving clean floor/desk perch space for Feature 005's mascot.
  - **Mobile (`320px`–`< lg`)**: Stacked layout starting with the `<h1>`, role, availability badge, primary CTAs, and intent chips cleanly over/above a dedicated compact portrait mobile studio composition (`StudioHeroMobileScene`: cropped window overlooking active season, lamp glow, plant, and desk edge) so the room mood stays distinct without pushing primary CTAs off the first viewport.
- **Rationale**: Directly implements Q5 (hybrid A + B framing) while preserving text-first LCP (`SC-005`) and keeping EN/AR reading flow logical while the illustration remains unmirrored (`Principle II`).
- **Alternatives Considered**:
  - Scaling down the wide desktop room scene above the headline on `320px` mobile → shrinks furniture details and pushes CTAs below the fold.
  - Hiding the studio art entirely on mobile → loses "The Studio, Unfolded" visual identity on mobile devices.

## 3. Secondary Seasonal Highlight Tokens & WCAG 2.2 AA Contrast

- **Decision**: Keep primary brand `--accent` locked (`#0E5E5B` Daylight / `#F2B65A` Lamp-on per `00-decisions.md` §4 & Q4), and add secondary seasonal highlight CSS variables (`--season`, `--on-season`, `--season-soft`, `--ink-line`) keyed by `[data-season="<id>"]` paired with `[data-appearance="day" | "night"]` in `src/styles/tokens.css`.
- **Verified Token Matrix** (all pairs verified programmatically against `#E9EEEC` `--bg`, `#F8FAF8` `--surface`, `#FFFFFF` Daylight `--on-season`, and `#121921` / `#1B2430` Lamp-on surfaces):

  | Season | Daylight `--season` | Daylight Min Contrast | Lamp-on `--season` | Lamp-on Min Contrast |
  |---|---|---|---|---|
  | `default` | `#0E5E5B` | `6.46:1` (on `#E9EEEC`) | `#6EC4BE` | `7.68:1` (on `#1B2430`) |
  | `winter` | `#2B5B84` | `6.11:1` | `#8FB4DA` | `7.24:1` |
  | `spring` | `#2F6332` | `6.07:1` | `#92C98A` | `8.16:1` |
  | `summer` | `#7A4E00` | `6.14:1` | `#F0BE4E` | `9.08:1` |
  | `autumn` | `#963F18` | `5.93:1` | `#E89264` | `6.50:1` |

- **Rationale**: Every text/badge/border use exceeds both `4.5:1` (normal text) and `3.0:1` (non-text/large) across all 10 `season × appearance` combinations, improving on the lower contrast ratios noted in `03-visual-concept.md` §5 (`#3E6A96` / `#44703A` / `#A4481F`) after the palette switched to Daylight/Lamp-on.
- **Alternatives Considered**:
  - Overriding `--accent` per season → rejected in Q4 to keep primary CTA/brand recognition fixed.
  - Limiting seasonal color exclusively to the hero SVG → leaves dedicated pages feeling disconnected from the active season.

## 4. Reusable Section Prop Framing & Future Perch Contract

- **Decision**: Build a lightweight generic `StudioPropFrame` / section-prop set mapped to the 9 portfolio surfaces (`featured-monitor`, `skills-shelf`, `process-board`, `testimonials-cards`, `timeline-calendar`, `about-photo`, `faq-notebook`, `contact-desk`, `footer-doormat`) plus `hero-stage`. Every populated wrapper carries `data-perch="<id>"`, `.print-avoid-break` where appropriate, and `.print-hidden` on pure SVG prop ornaments.
- **Rationale**: Guarantees `FR-005`–`FR-008` ("new content never needs new art") and Principle VIII ("ship Feature 003 without Feature 005's mascot runtime while freezing clean DOM perch targets"). Empty collections render `null` cleanly before prop markup so zero blank bezels or frames appear.
- **Alternatives Considered**:
  - Hardcoding prop graphics inside individual page JSX → creates duplication and makes later SVG-to-image artwork swaps harder.

## 5. Deferred Ambient Seasonal Canvas Particles & Visitor Control

- **Decision**:
  - Extend Payload `SiteSettings` with `ambientEffects: 'off' | 'subtle' | 'normal'` (default `'subtle'`) and persist cleanly in D1 via additive migration + `content/seed/site-settings.json`.
  - Render zero particle code in the initial SSR critical bundle (`Principle VI`): load `<AmbientSeasonCanvas>` via `next/dynamic(..., { ssr: false })` and begin its single `rAF` draw loop only after `requestIdleCallback` (with `setTimeout` fallback) AND all runtime safety checks pass (`dashboardLevel !== 'off'`, visitor not paused, `!prefersReducedMotion`, `!navigator.connection.saveData`, `(navigator.hardwareConcurrency ?? 4) > 2`).
  - Pre-render soft seasonal shapes off-screen onto small scratch canvases (no runtime shadow blurs or complex path allocations per frame), cap DPR ≤ 2, pause `rAF` on `document.hidden` (`visibilitychange`), viewport off-screen (`IntersectionObserver`), or runtime `prefers-reduced-motion` change.
  - Manage visitor toggle state in `src/lib/ambient-effects.ts` (`localStorage['ambient-effects']`, `<html data-ambient-paused>`, `ambienteffectschange` CustomEvent) mirroring `src/lib/appearance.ts`, exposed via `AmbientEffectsToggle` in `SiteHeader` next to `LampSwitch` (with server-passed localized label so `CLIENT_NAMESPACES` stays `['unavailable']`).
- **Rationale**: Aligns directly with `02-content-seasons-tooling.md` §C.3, keeps `tsParticles` (~140 kB) out of the repo (`Principle VIII`), preserves `TBT` (~62–85 ms observed in Feature 002 LHCI), and satisfies WCAG 2.2.2 Pause/Stop/Hide.
- **Alternatives Considered**:
  - Installing `@tsparticles/slim` → rejected for bundle weight (~140 kB) and unnecessary dependency overhead.
  - Pure CSS keyframe snowflakes across 60 DOM nodes → higher DOM/style recalculation cost across all pages and harder global throttling/pausing on scroll/visibility changes compared to one capped `<canvas>` (~3 kB).

## 6. Cache & Performance Impact Verification

- **Decision**: Keep Feature 002's `unstable_cache` (`site-settings` tag + `60s` revalidate + `revalidateContent` hook) untouched in mechanism — saving `ambientEffects` or `activeSeason` in local dashboard immediately revalidates `'site-settings'` (including live site via signed `/api/revalidate` when configured) cleanly within 60 seconds (`FR-009`, `SC-002`).
- **Rationale**: Proven working on Cloudflare Workers Free (`48703660338`) in Feature 002 with zero `Cache Components` issues.
