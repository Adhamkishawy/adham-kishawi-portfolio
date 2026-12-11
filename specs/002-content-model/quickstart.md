# Quickstart & Validation Guide: 002 Portfolio Content Model & Public Pages

**Branch**: `002-content-model` · **Spec**: [spec.md](spec.md) · **Data Model**: [data-model.md](data-model.md) · **Contracts**: [contracts/routes.md](contracts/routes.md), [contracts/public-content.md](contracts/public-content.md)

## 1. Prerequisites & Environment

- Node `24.24.0` (`.nvmrc`) and `pnpm 11.29.0`.
- Local `.env` configured from Feature 001 with `DASHBOARD_ENABLED=true`, `PAYLOAD_SECRET`, `TOTP_ENCRYPTION_KEY`, and `AUTH_EVENT_SALT`.
- Never use port `3000`; run local servers on port `3100` (e2e admin runner uses `3101`).

## 2. Database Setup & Seed

1. Run Payload migrations locally:
   - `pnpm payload migrate`
   - `pnpm generate:types`
2. Run the idempotent seed:
   - `pnpm seed`
   - Expected: creates baseline `about-profile`, `privacy-policy`, starter `skill-groups` + `skills`, `process-steps`, and one **draft** template project (never overwrites existing records). Re-running `pnpm seed` reports all existing items kept.

## 3. Automated Quality Gates

Run in order after implementation:
1. `pnpm typecheck` — zero TypeScript errors.
2. `pnpm lint` — ESLint + `scripts/check-logical-css.ts` (zero physical `left`/`right` utilities).
3. `pnpm check:parity` — zero missing or empty keys between `messages/en.json` and `messages/ar.json`.
4. `pnpm test:unit` — validators (`validateSlug`, `validateAssetRef`, `validateHttpsUrl`), bilingual publish-gate logic, Work filter URL builder, testimonials `< 2` threshold, next/prev case-study mapping, and parity tests pass.
5. `pnpm test:int` — Payload Local API integration suite against isolated Miniflare D1:
   - Draft saves allowed with missing locale; publish blocked when required EN/AR field or paired alt/price is missing.
   - `/api/revalidate` accepts single `tag` and `tags[]` allowlist, rejects unauthorized/unknown tags with 401.
   - `runSeed` creates baseline content once and preserves edits on re-run.
6. `pnpm test:e2e` — Playwright + axe suite in `en` (LTR) and `ar` (RTL), `320px`–`1920px`, Daylight & Lamp-on, reduced motion, and JavaScript disabled.

## 4. End-to-End Validation Scenarios (US1–US5, SC-001–SC-009)

1. **Draft Isolation & Publish Gate (US3, SC-003, SC-005)**:
   - Start local dashboard (`pnpm dev --port 3100`), sign in at `/admin`, open the seeded draft project, confirm `/en/work/<slug>` and `/ar/work/<slug>` return HTTP 404 while it is a `draft`.
   - Attempt to set `status = published` with an Arabic field cleared → confirm save is blocked naming Arabic.
   - Fill all required EN + AR fields, publish → confirm `/en/work` and `/ar/work/<slug>` render live within 1 minute without code changes.
2. **Work Filtering, No-JS & Language Switch (US1, Q4, SC-004, SC-008)**:
   - On `/en/work`, combine a category filter and a skill filter, copy URL, disable JavaScript, reload → results and navigation still work.
   - Click the language switch → lands on `/ar/work` with the same `category` & `skill` filters active; click a skill on `/ar/resume` → navigates to `/ar/work?skill=<slug>`.
   - Apply a category + skill combination with 0 matches → confirm honest bilingual empty state + one-click reset link.
3. **NDA, Sparse Testimonials & Empty Collections (US4, Q1, Q5, SC-005)**:
   - Publish 1 testimonial → confirm Home renders zero testimonials section/heading; publish a 2nd testimonial → section appears.
   - Publish an NDA case study omitting metrics, decisions, visuals, liveUrl, and repoUrl → confirm 9-part flow renders cleanly with no broken buttons or empty headings.
   - With 0 published services or FAQs, confirm Home omits the empty band while `/en/services` and `/en/faq` show the honest bilingual notice with GitHub and contact links.
4. **About, Services, Resume Print, FAQ & Privacy (US2, Q2, Q3)**:
   - Verify `/en/services` and `/ar/services` render optional bilingual `startingPrice` when set and omit it when blank.
   - Verify `/en/resume` renders shared experience/education/skills, hides missing CV PDF links gracefully, and print preview hides header navigation and footer.
5. **Accessibility, Budgets & Preview Safety (SC-006, SC-007, SC-008, SC-009)**:
   - Verify `axe` reports 0 serious/critical WCAG 2.2 AA violations across all 7 routes + case study in EN/AR and Daylight/Lamp-on, and verify no layout overflow from `320px` to `1920px`.
   - Run Lighthouse CI mobile check on `/en/work` and `/en/work/<slug>` against preview build/deploy: LCP ≤ 2.5 s, CLS ≤ 0.1, TBT/INP within budget, and verify `/en/work/nonexistent` returns HTTP 404 on the preview Worker (`X-Robots-Tag: noindex, nofollow`).
