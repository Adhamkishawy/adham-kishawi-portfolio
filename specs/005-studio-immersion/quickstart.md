# Quickstart: validating Studio Immersion (Feature 005)

Runnable proof guide. Commands assume repo root; spec-kit scripts run in Git Bash or pwsh (not Windows PowerShell 5.1). Ports: dev/e2e on **3100**, admin on 3101 — never 3000.

## §1 Prerequisites

- Node 24 via fnm, pnpm via corepack (`packageManager` field).
- `pnpm install` after the gsap dependency lands (T-task adds it).
- `.dev.vars` copied from `.dev.vars.example` if you need the dashboard locally (not required for the public pages).

## §2 Run and see it

```bash
pnpm dev --port 3100
# http://localhost:3100/en  http://localhost:3100/ar
```

Check, in both locales: the room surrounds every page top-to-bottom (wall, window, door, shelf, floor); scrolling keeps the room around you with gentle parallax; the navbar responds (hover, scrolled state, active page); the footer ends with the coffee signature; toggling the lamp changes the room mood; the ambient pause control freezes all room life.

## §3 Static & edge proofs (spec edge cases)

- **JS off**: disable JavaScript → full static room, all content/links work.
- **Reduced motion**: emulate `prefers-reduced-motion` (Playwright `reduced-motion` project or OS setting) → zero animations, instant transitions, no intro.
- **Print**: print preview on `/en/resume` → clean black-on-white, no room.
- **Width sweep**: 320 / 768 / 1280 / 1920 → no horizontal scroll, no overlap.
- **First visit**: clear site data → intro plays once, skippable (Esc), never again after.

## §4 Gates (must all be green)

```bash
pnpm typecheck
pnpm lint                # includes the logical-CSS check
pnpm check:parity
pnpm test:unit           # includes palette-contrast, motion-gating, studio-room, intro-flag
pnpm test:int
pnpm test:e2e            # public projects en-desktop / ar-desktop / mobile-360 / reduced-motion
pnpm exec playwright test tests/e2e/a11y.spec.ts tests/e2e/layout.spec.ts   # expanded by this feature
```

Expected: 0 serious/critical axe violations; 0 horizontal overflow; `[data-motion-active="false"]` under reduced-motion with 0 running animations; intro-once assertions pass.

## §5 Perf spot-check (full LHCI on the preview per feature close)

```bash
CHROME_PATH=$(pnpm exec playwright install --dry-run >/dev/null 2>&1; echo) pnpm exec lhci autorun --collect.url=http://localhost:3100/en
```

Budgets unchanged: LCP ≤ 2.5 s, CLS ≤ 0.1, TBT ≤ 200 ms; decorative additions ≤ 120 KB compressed (research §5).

## §6 Palette proof

`pnpm test:unit -- palette-contrast` recomputes every research §1 ratio from `tokens.css`; also open `docs/design/theme-preview.html` in a browser to eyeball the blueberry Daylight/Lamp-on pair.
