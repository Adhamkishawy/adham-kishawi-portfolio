# Quickstart & Validation Guide — Feature 006 (`006-mascot-runtime`)

## 1. Unit & Parity Gates

```pwsh
fnm env --use-on-cd | Out-String | Invoke-Expression; fnm use 24.24.0
pnpm typecheck
pnpm lint
pnpm check:parity
pnpm exec vitest run tests/unit/mascot-rig.test.ts tests/unit/mascot-perches.test.ts tests/unit/mascot-store.test.ts
```

## 2. Playwright Feature 006 Matrix (4 Projects)

Ensure port `3100` / `3101` are free before invoking Playwright:

```pwsh
pnpm exec playwright test tests/e2e/us6-mascot-runtime.spec.ts --project=en-desktop --project=ar-desktop --project=mobile-360 --project=reduced-motion --workers=1
```

## 3. Manual Visual Verification Checklist

1. Open `http://localhost:3100/en` and `/ar` at `1440×900` (Day & Night):
   - Mascot appears post-idle matching Concept C (`concept-c-mascot-pop.png`) colors & outfit (beige jacket, white henley, brown trousers, black sneakers, silver sunglasses).
   - Scroll down through Hero → Featured Work → Skills → Services → Footer: mascot transitions cleanly between registered perches (`data-mascot-perch` updates) without jitter or clipping.
   - Switch Day → Night: sunglasses unclip onto collar, warm mug appears in hand, warm amber lamp rim glow tints the silhouette, single gentle yawn plays once.
2. Open `http://localhost:3100/en` at `390×844` (Mobile):
   - Mascot sits compactly in the bottom `inline-end` corner, tucks gently when scrolling fast, never covers CTAs or `Rest Adham` toggle (`0px` horizontal overflow).
3. Test `Rest Adham` / `نادي أدهم`, `AmbientEffectsToggle` pause, OS `prefers-reduced-motion`, JS disabled, and Print preview.
