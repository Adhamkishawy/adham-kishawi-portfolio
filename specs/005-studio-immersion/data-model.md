# Data Model: Studio Immersion (Feature 005)

No database, Payload or API changes. This feature is presentational; it consumes existing settings and adds only client-side state. This file records the state/entities the implementation introduces so tasks and tests have a single reference.

## §1 Consumed (existing, unchanged)

| Source | Fields used | How |
|--------|-------------|-----|
| `SiteSettings` global (`src/globals/SiteSettings.ts`) | `activeSeason`, `ambientEffects`, appearance preference plumbing | `<html data-season>` and the appearance module already surface these; room layers and motion gating read them |
| Locale layout (`src/app/(frontend)/[locale]/layout.tsx`) | `dir`, `data-appearance`, `data-season` | Room stage mounts here, behind `<main>` |
| Visitor motion preference (existing strictly-necessary cookie/localStorage key for ambient pause) | paused/enabled | `motion-gating.ts` ORs it with reduced-motion/save-data |

## §2 New client-side entities (no server persistence)

### RoomLayer
Decorative band of the stage. Fields (compile-time manifest in `src/lib/studio-room.ts`, unit-tested):
- `id`: `wall | wainscot | window | door | shelf | floor`
- `mood`: day/night art variant (both always rendered where cheap, toggled by `data-appearance` CSS — same technique as `.studio-lamp-glow`)
- `seasonSlot`: which season accents apply (`window` view, `shelf`/`floor` props)
- `parallax`: differential rate factor (0 = static, ≤ 1; displacement capped per research §5)
- `rtlInvariant`: always `true` (physical coordinates; recorded so a lint/test can enforce it)

### MotionGate (pure resolution, `src/lib/motion-gating.ts`)
Input: `{ prefersReducedMotion, saveData, ambientPaused, hidden }` → Output: `'full' | 'static'`.
- `'static'` ⇒ zero continuous updates; reveals render end-state; intro skipped; transitions instant.

### IntroState *(retired 2026-12-16 with the `StudioIntro` veil — superseded by the hero intro, §5)*
- `seen`: sessionStorage key `studio-intro-seen` (per tab session)
- `neverAgain`: localStorage key `studio-intro-never` (set only when the visitor skips explicitly)
- Rule: play only when `!seen && !neverAgain && motionGate === 'full'`; set `seen` immediately on start; skippable (button + Esc); ≤ 2.5 s total.

## §3 Validation rules

- Palette: unit test recomputes contrast for all accent pairs + on-bg/on-surface from `tokens.css` literals; asserts ≥ 4.5:1 (AA) and ≥ 7:1 (AAA normal) for the primary pairs (research §1 table).
- Motion gating: exhaustive truth-table unit test — any `true` input ⇒ `'static'`; gate re-evaluated on `change` events; hidden tab ⇒ loop paused (0 updates).
- Intro: unit test of the once-flag logic (seen set on start; neverAgain suppresses; static gate suppresses).
- Footer anchor contract asserted by a Playwright check on every route: `data-coffee-anchor` present exactly once, inside `<footer>`, inert (no handlers in this feature).

## §4 State transitions

`MotionGate` transitions only between `'full'` and `'static'`, always immediately on environment change (matching FR-013's "stops immediately"). No other state machines in this feature; the mascot brain (XState) is a later feature.


## §5 Amendment A — "A Day in the Studio" (2026-12-16/17)

### StoryGate vs MotionGate (`src/lib/motion-gating.ts`)
- `resolveMotionGate(input)` — the **decoration** gate: `'static'` when any of reduced motion, save-data, ambient pause or hidden tab is true. Used by snow/frost, ambient particles and hero room-life loops.
- `resolveStoryGate(input)` — the **story** gate: `'static'` only for reduced motion or save-data. Used by section reveals and page transitions (`StudioMotionLoader`), the About comic camera, the studio-day stage and Lenis, and the header strokes.

### Station (`src/lib/studio-day.ts`, `STATIONS`)
- `id`: `desk` | `monitor` | `shelf` | `board` | `frames` | `door`
- `fx`, `fy`: focal point as fractions of the painting; `zoom`: camera zoom; `bandZoom`: static vignette zoom
- Rule: the Home route lists only stations whose section has content, in room order (unit-tested: focal x strictly increasing).

### LightPlate (`PLATES`)
- `id`: `morning` | `noon` | `golden` | `dusk` | `night`; `src` (3200×1800 WebP), `srcSm` (1344×756), `available`, `approxOverlay`
- Sequences: `DAY_SEQUENCE` morning → noon → golden → dusk → night; `NIGHT_SHIFT_SEQUENCE` night throughout (Lamp-on).
- Rule: `available` must match the files on disk and their pixel size (unit-tested); weights of a mix always sum to 1.

### Book (Payload collection `books`, migration `20261216_232741_about_bookshelf`)
- `title` (localized, required), `author` (localized, required), `year` (number, optional), `spineColor` (select from a curated palette), `favorite` (checkbox), `shelfOrder` (number), `status` (draft | published)
- Read by `getPublishedBooksSafe(locale)` (published only, revalidate tag `books`). No cover images, no opinion text.

### Site settings: `showServicePrices` (migration `20261217_120000_service_prices_toggle`)
- Checkbox, default `false`. Service `startingPrice` (existing, localized free text) is shown only when this is `true` and the service has a value (`visibleStartingPrice`).
