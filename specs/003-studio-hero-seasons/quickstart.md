# Quickstart & Validation Guide: Feature 003 (`003-studio-hero-seasons`)

**Branch**: `003-studio-hero-seasons` · **Spec**: [spec.md](spec.md) · **Plan**: [plan.md](plan.md) · **Data Model**: [data-model.md](data-model.md) · **Contracts**: [contracts/season-tokens.md](contracts/season-tokens.md), [contracts/studio-slots.md](contracts/studio-slots.md)

## 1. Prerequisites & Database Sync

- Node `24.24.0` (`.nvmrc`) and `pnpm 11.29.0`. Never use port `3000` (run dev on `3100`; admin E2E uses `3101`).
- Run D1 migration & regenerate Payload types after schema update:
  - `pnpm payload migrate` (plus `npx vitest run` against isolated Miniflare in `tests/int/`)
  - `pnpm generate:types`
  - `pnpm seed` (verifies `ambientEffects: 'subtle'` seeds cleanly without overwriting existing records).

## 2. Automated Quality Gates

1. `pnpm typecheck` — zero TypeScript errors.
2. `pnpm lint` — ESLint + `scripts/check-logical-css.ts` (zero physical `left`/`right` layout properties).
3. `pnpm check:parity` — full `en` / `ar` message key parity including new `season.*` strings.
4. `pnpm test:unit` — includes:
   - WCAG AA contrast verification across all 5 seasons × 2 appearances (`tests/unit/contrast.test.ts`).
   - Seasonal preset mapping, density caps, and runtime motion-gating (`reducedMotion`, `saveData`, `lowEnd`, visitor pause, tab visibility) in `tests/unit/seasons.test.ts`.
   - `PublicSiteSettings` contract schema validation with `ambientEffects` (`tests/unit/public-settings.test.ts`).
5. `pnpm test:int` — validates `SiteSettings.ambientEffects` defaults, validation, and `revalidateTag('site-settings')` on save (`tests/int/site-settings.int.spec.ts`).
6. `pnpm test:e2e` — Playwright + `@axe-core/playwright` matrix covering:
   - EN (LTR) + AR (RTL): unmirrored studio artwork (`dir="ltr"` containers), readable text above fold on `320px` and desktop `1280px`/`1920px`, 0 horizontal overflow, 0 overlap.
   - All 5 seasons (`default`, `winter`, `spring`, `summer`, `autumn`) × Daylight & Lamp-on: `data-season`, `aria-pressed` on `AmbientEffectsToggle` (44×44 px hit target), persisted pause state across reloads, 0 axe violations.
   - Reduced-motion (`--project=reduced-motion`) & JavaScript disabled (`javaScriptEnabled: false`): zero continuous particle updates, static studio visuals & props remain intact.
   - Empty collections (`< 2` testimonials, 0 featured projects, no About photo): empty bands and props omitted completely; `print` emulation hides studio ornaments cleanly on `/resume`.
   - Local dashboard (`admin-en` / `admin-ar`): switching `activeSeason` & `ambientEffects` propagates to public pages cleanly.

## 3. Core Web Vitals & Remote Verification (`preview`)

- CI build (`gh workflow run cloudflare.yml -f action=build`) & preview deploy verification (`E2E_BASE_URL=https://adham-kishawi.adhamkishawi.workers.dev`).
- Lighthouse CI mobile check (`pnpm exec lhci autorun`) confirming LCP ≤ 2.5 s (with Hero `<h1>` text as LCP element), CLS ≤ 0.1, TBT/INP ≤ 200 ms.

### Cloudflare KV free-tier daily-write limit (Constitution IV)

- The Workers KV free plan allows **1,000 writes per account per day**, resetting at **00:00 UTC (02:00 Cairo)**. A deploy consumes it (`Populating remote KV incremental cache` writes ~40–70 entries), and preview verification traffic (ISR cache misses from `E2E_BASE_URL` Playwright runs and Lighthouse CI) consumes the rest.
- A deploy that hits the limit fails with `code 10048` during cache population — **before** the Worker upload step, so the live preview stays untouched and healthy on its previous deploy.
- **Fallback**: retry `action=deploy` after the 00:00 UTC reset. Budget the day accordingly: one deploy plus one full preview verification pass fits comfortably; two full deploy+verify passes on the same UTC day may not (observed 2026-12-11, run `48868674034`).
