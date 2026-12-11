# Data Model: Feature 003 (`003-studio-hero-seasons`)

## 1. Existing CMS Entities Extended

### `SiteSettings` Global (`src/globals/SiteSettings.ts`)

Extends the Feature 001/002 `site-settings` global by placing seasonal controls together cleanly without changing any owner, contact, social, or availability fields:

| Field | Type | Constraints | Default | Purpose |
|---|---|---|---|---|
| `activeSeason` *(existing)* | `select` | required; `'default' \| 'winter' \| 'spring' \| 'summer' \| 'autumn'` | `'default'` (seeded as `'winter'`) | Manual active studio season (`00-decisions.md` §2) |
| `ambientEffects` *(new)* | `select` | required; `'off' \| 'subtle' \| 'normal'` | `'subtle'` | Site-wide ambient seasonal particle density (Q3 clarification; `off` disables visitor particle canvas and hides visitor pause control) |

- **Database Migration**: Additive D1 SQL migration creating `ambient_effects` column on `site_settings` with `DEFAULT 'subtle'`. Null/unmigrated rows map safely to `'subtle'` inside `mapSiteSettings`.
- **Revalidation**: Covered automatically by existing `revalidateSiteSettings` (`tag: 'site-settings'`), propagating to local dev and deployed Workers within 60 seconds.
- **Seed (`content/seed/site-settings.json`)**: Adds `"ambientEffects": "subtle"` alongside `"activeSeason": "winter"` (`runSeed` never overwrites existing dashboard settings).

---

## 2. Public View-Model & Schema Contracts

### `PublicSiteSettings` (`src/lib/settings.ts` & `specs/001-site-foundation/contracts/public-settings.schema.json`)

Adds one validated field to `PublicSiteSettings`:

| Field | Type | Default Fallback | Notes |
|---|---|---|---|
| `activeSeason` *(existing)* | `'default' \| 'winter' \| 'spring' \| 'summer' \| 'autumn'` | `'default'` | Emitted as `data-season` on `<html>` |
| `ambientEffects` *(new)* | `'off' \| 'subtle' \| 'normal'` | `'subtle'` | Emitted on `SiteHeader` toggle & root ambient canvas controller |

- Schema file `specs/001-site-foundation/contracts/public-settings.schema.json` updates `properties.ambientEffects` (`enum: ["off", "subtle", "normal"]`) and `required` cleanly; `tests/unit/public-settings.test.ts` adds cases covering `'off'`, `'subtle'`, `'normal'`, and legacy missing-field fallback (`'subtle'`).

---

## 3. Code-Defined Domain Configurations

### `SeasonId` & `SeasonPreset` (`src/lib/seasons.ts`)

Pure TypeScript configuration module (node-testable, zero runtime side effects):

- **`SeasonId`**: `'default' | 'winter' | 'spring' | 'summer' | 'autumn'`
- **`AmbientEffectsLevel`**: `'off' | 'subtle' | 'normal'`
- **`SeasonPreset`**:
  - `id: SeasonId`
  - `windowTheme`: `'clear' | 'winter-dusk' | 'spring-blossom' | 'summer-sun' | 'autumn-amber'`
  - `propTheme`: `'none' | 'winter-scarf-mug' | 'spring-bloom' | 'summer-fan-drink' | 'autumn-throw-leaves'`
  - `particleMotif`: `'dust' | 'snow' | 'petals' | 'sun-motes' | 'leaves'`
  - `densityCaps`: `{ subtle: { mobile: number; desktop: number }; normal: { mobile: number; desktop: number } }`

---

## 4. Client Visitor Preferences & Privacy Disclosure

### `VisitorPreferences` Extension (`src/lib/ambient-effects.ts`)

| Storage / DOM Surface | Key / Attribute | Values | Scope |
|---|---|---|---|
| `localStorage` | `'ambient-effects'` | `'paused' \| 'active'` | Strictly necessary UI preference; omitted/unset follows dashboard setting (`default active` unless OS reduced motion / saveData) |
| `<html>` dataset | `data-ambient-paused` | `'true' \| 'false'` | Applied post-mount (or pre-paint if button state needs zero flicker — optional attribute on `<html>`, never alters critical CSS layout) |
| `document` event | `'ambienteffectschange'` | `{ paused: boolean, source: 'initial' \| 'user' \| 'system' \| 'off', effectiveActive: boolean }` | Subscribers (e.g., `<AmbientSeasonCanvas>`) start/stop immediately |

### Privacy Policy Seed Baseline (`content/seed/portfolio-content.json`)

Appends a transparent sentence in the existing strictly necessary preferences section (both EN and AR) noting that pausing/resuming seasonal ambient effects is stored locally in the visitor's browser alongside language and lighting preferences (no analytics, no cross-site tracking).

---

## 5. Effective Ambient Particle State Matrix

| Dashboard `ambientEffects` | OS `prefers-reduced-motion` | Network `saveData` / `cores <= 2` | JS Enabled | Visitor Choice (`ambient-effects`) | Tab Visible | Header Pause Control Shown? | Particles Actively Drawing? |
|---|---|---|---|---|---|---|---|
| `'off'` | any | any | any | any | any | **No** | **No** |
| `'subtle' \| 'normal'` | `reduce` | any | any | any | any | **No** | **No** |
| `'subtle' \| 'normal'` | `no-preference` | `true` / `<= 2` | `true` | any | any | **No** (auto-suppressed on constrained mode; hidden after mount) | **No** |
| `'subtle' \| 'normal'` | `no-preference` | `false` | `false` (no-JS) | any | any | Rendered inactive / disabled harmlessly (or SSR button gracefully no-ops without blocking page) | **No** |
| `'subtle' \| 'normal'` | `no-preference` | `false` | `true` | `'paused'` | any | **Yes** (`aria-pressed="true"`) | **No** |
| `'subtle' \| 'normal'` | `no-preference` | `false` | `true` | unset / `'active'` | `false` (hidden tab) | **Yes** (`aria-pressed="false"`) | **Paused** until visible |
| `'subtle' \| 'normal'` | `no-preference` | `false` | `true` | unset / `'active'` | `true` | **Yes** (`aria-pressed="false"`) | **Yes** (throttled `rAF`, capped count) |
