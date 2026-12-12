# Contract: Seasonal Tokens, Contrast & Ambient Effects Toggle

## 1. CSS Custom Properties (`src/styles/tokens.css`)

Primary brand tokens (`--bg`, `--surface`, `--ink`, `--muted`, `--accent`, `--on-accent`, `--khaki`, `--brown`, `--lamp`) remain **locked** from Feature 001 across all seasons.

Feature 003 introduces four seasonal design tokens mapped to Tailwind utilities (`--color-season`, `--color-on-season`, `--color-season-soft`, `--color-ink-line`):

1. **Line ink (`--ink-line`)**: `#3A2A20` across both appearances (`03-visual-concept.md` §4 & §7 — illustrations are never color-inverted).
2. **Secondary seasonal highlight tokens** per `[data-season]` and `[data-appearance]`:

| `[data-season]` | `[data-appearance="day"]` `--season` / `--on-season` / `--season-soft` | `[data-appearance="night"]` `--season` / `--on-season` / `--season-soft` |
|---|---|---|
| unset or `"default"` | `#0E5E5B` / `#FFFFFF` / `#D6EAE8` | `#6EC4BE` / `#121921` / `#1A3138` |
| `"winter"` | `#2B5B84` / `#FFFFFF` / `#DAE6F2` | `#8FB4DA` / `#121921` / `#1D2C3D` |
| `"spring"` | `#2F6332` / `#FFFFFF` / `#DCECD9` | `#92C98A` / `#121921` / `#1D3024` |
| `"summer"` | `#7A4E00` / `#FFFFFF` / `#F3E5C8` | `#F0BE4E` / `#121921` / `#332917` |
| `"autumn"` | `#963F18` / `#FFFFFF` / `#F4DED3` | `#E89264` / `#121921` / `#36231C` |

- The `@media (prefers-color-scheme: dark)` `:root:not([data-appearance])` block mirrors the exact `[data-appearance="night"]` seasonal rules so no-JS dark-OS visitors see matching seasonal colors cleanly.
- **Automated Enforcement (`tests/unit/contrast.test.ts`)**: Parses `tokens.css` directly and asserts across all 5 seasons × 2 appearances:
  - `--season` on `--bg` ≥ `4.5:1`
  - `--season` on `--surface` ≥ `4.5:1`
  - `--on-season` on `--season` ≥ `4.5:1`
  - `--ink` on `--season-soft` ≥ `4.5:1`

## 2. Ambient Effects Control & DOM Event (`src/lib/ambient-effects.ts`, `src/components/AmbientEffectsToggle.tsx`)

- **Component Location**: Inside `SiteHeader` in the header controls cluster directly adjacent to `LampSwitch`.
- **WAI-ARIA Toggle Pattern**:
  - `<button type="button" aria-pressed={paused} className="inline-flex min-h-11 min-w-11 ...">`
  - Constant localized accessible name (`messages/*.json`: `season.ambientPauseLabel`, e.g., EN `"Ambient motion"` / AR `"حركة الجو"` — never flips text when toggled, matching `LampSwitch`'s WAI-ARIA toggle-button invariant).
  - Minimum `44×44 px` hit area (`min-h-11 min-w-11`).
  - SSR renders `AmbientEffectsToggle` when `settings.ambientEffects !== 'off'` (omitted when `'off'`). CSS `@media (prefers-reduced-motion: reduce) { .ambient-toggle { display: none; } }` hides it immediately on reduced-motion with zero CLS, and client mount hides it if `saveData` or `hardwareConcurrency <= 2` suppresses particles.
- **Event**: `document.dispatchEvent(new CustomEvent('ambienteffectschange', { detail: { paused, source, effectiveActive } }))`.
- **Storage**: `localStorage.getItem('ambient-effects')` → `'paused' | 'active'`. Any storage exception falls back gracefully to default active state without throwing.
