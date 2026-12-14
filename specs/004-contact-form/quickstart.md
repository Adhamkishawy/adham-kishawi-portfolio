# Quickstart & Validation Guide: Feature 004 (`004-contact-form`)

**Branch**: `004-contact-form` · **Spec**: [spec.md](spec.md) · **Plan**: [plan.md](plan.md) · **Data Model**: [data-model.md](data-model.md) · **Contracts**: [contact-form.md](contracts/contact-form.md), [email-notifications.md](email-notifications.md)

## 1. Prerequisites & secrets

- Node `24.24.0` + `pnpm 11.29.0`; dev on `3100`, admin e2e on `3101`; never port `3000`.
- New deps: `pnpm add resend zod react-email @react-email/components` (all free/OSS; no install scripts).
- Local secrets in `.dev.vars` (git-ignored; copy the pattern from `.dev.vars.example`):
  - `RESEND_API_KEY` (Resend dashboard → API keys)
  - `EMAIL_FROM` + `EMAIL_FROM_NAME` (already scaffolded since 001; e.g. `contact@adham-kishawi.on.resend.com` — research §2)
  - `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` — **Cloudflare official test keys for local + e2e** (public dummy values; the secret is 35 chars, the site key 22): site pass = `1x00000000000000000000AA`, secret pass = `1x0000000000000000000000000000000AA`, secret fail = `2x0000000000000000000000000000000AA`
  - `RATE_LIMIT_SALT` (random string)
- Production secrets: `wrangler secret put` for each (same names).
- After the schema lands: `pnpm payload migrate` (contact_messages + contact_rate_limits), `pnpm generate:types`, `pnpm seed` (adds `responseTimePromise` + the privacy disclosure baseline; never overwrites).

## 2. Automated quality gates

1. `pnpm typecheck` — zero errors.
2. `pnpm lint` — ESLint + logical-CSS check (form uses logical properties only; honeypot hidden without physical offsets).
3. `pnpm check:parity` — every new `contact.*`, `nav.contact` and validation string in EN + AR.
4. `pnpm test:unit` — Zod schema matrix (limits, enum, locale), rate-limit window math (6/h sliding, retryAt), email template render (EN/AR subjects + `dir`), prefill parse/truncation, public-settings contract for `responseTimePromise` (+ legacy fallback).
5. `pnpm test:int` — `ContactMessages` admin-only access, default `not_attempted`, `SiteSettings.responseTimePromise` validation + `revalidateTag('site-settings')` on save.
6. `pnpm test:e2e` — the 6-project matrix:
   - **us1 form flow** (EN/AR desktop + mobile + reduced-motion): happy path with the pass-key Turnstile → success + promise; invalid fields → announced bilingual errors with input preserved; expired challenge (fail key) → retry preserves input; `?message=` prefill.
   - **us2 inbox** (`admin-en`/`admin-ar`): seeded message listed newest-first with delivery badge, open → `readAt` set, delete → gone, empty → honest state.
   - **us3 channels** (incl. JS disabled): WhatsApp deep link with prefill, copy-email + announced feedback, every channel reachable, Home band links to `/contact`.
   - **us4 abuse**: honeypot filled → silent discard (nothing stored); missing/expired token → nothing stored; 7th submit within the hour → `RATE_LIMITED` with retry time and nothing stored/sent.
   - **a11y/layout**: axe on `/contact` (day/night, EN/AR) — 0 serious/critical; 320–1920 width matrix includes the form island.
7. **Server-action spike (T001)** — deploy the minimal action to the preview and POST it (research §1) **before** building the form on it.

## 3. Core Web Vitals & remote verification (`preview`)

- CI build + deploy per the standard flow (AGENTS.md commands; deploy needs Adham's approval).
- Preview checks: `E2E_BASE_URL=…` suite (form specs run with the **production** Turnstile keys — `always-pass` test keys are local/e2e only) + Lighthouse CI on `/en` and `/en/contact` (LCP ≤ 2.5 s, CLS ≤ 0.1, TBT ≤ 200 ms).
- **Free-tier ledger while verifying** (constitution IV; the 003 lesson): deploys + ISR still consume the shared KV 1,000 writes/day; Resend adds 2 emails per accepted submit (100/day cap) — budget one deploy + one full verification pass per UTC day; the D1 rate-limit table is effectively unlimited.

## 4. Manual smoke (10 minutes, worth it)

1. Local: submit with the pass key → check Resend "Emails" tab (auto-reply + notification), inbox row `sent`, success shows the promise.
2. Set the fail key → submit → retry state preserves your text.
3. Submit 7× within an hour → 7th shows the localized retry time; inbox has exactly 6 rows.
4. Kill `RESEND_API_KEY` (wrong value) → submit → success + WhatsApp nudge; inbox row `not delivered`.
5. Dashboard: edit `responseTimePromise` → public page + next auto-reply reflect it within 60 s.
