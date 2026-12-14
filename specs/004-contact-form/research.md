# Research: Contact Form & Message Inbox (Phase 0)

**Feature**: `004-contact-form` · **Date**: 2026-12-12 · Verified against the live repo (001–003).

## §1 Submission transport — Server Action (not an API route)

- **Decision**: the form submits to a Next.js **Server Action** (`'use server'` in `src/lib/contact/action.ts`), posting to the `/contact` page route itself.
- **Rationale**: the deployed Worker's fail-closed proxy (`src/proxy.ts`) answers **404 for every `/api/*` path except `/api/revalidate`** when `DASHBOARD_ENABLED` is unset — an API route would need allowlist surgery on a security boundary. Server actions POST to the page route, which is already served. Zero new public surface; the payload never widens.
- **Alternatives considered**: dedicated `/api/contact` route (rejected: proxy change + wider attack surface); plain HTML form POST + redirect (rejected: needs a route handler anyway and loses progressive error states); third-party form services (rejected: paid/data-residency).
- **Risk note (constitution VIII)**: no server action has shipped to the deployed Worker yet (public pages so far are static/ISR + a client-only lamp). **T001 spike — verified locally 2026-12-12 and on the deployed preview Worker 2026-12-14 (CI deploy run `49393116667`)**: the `/en/contact` page renders `200`, `POST`s the `submitContactMessage` Server Action directly to `/en/contact` through OpenNext on Workers, and returns server-rendered bilingual validation `role="alert"` messages (`a11y` day validation-error state passed live on preview) while `/admin` and `/api/contact-messages` remain fail-closed at `404`. No `/api/contact` proxy bypass is needed.

## §2 Email sender strategy — Resend test subdomain now, custom domain later

- **Decision**: send via **Resend** from its `on.resend.com` test subdomain (e.g. `Adham's Portfolio <contact@adham-kishawi.on.resend.com>`) until Adham buys the project domain (the one planned paid item). Sender + recipient live in env (`EMAIL_FROM` + `EMAIL_FROM_NAME`, already scaffolded in `.dev.vars.example` since 001, with recipient = `SiteSettings.contact.email`), so migrating to a verified custom domain later is a config change, not code.
- **Rationale**: Resend's free tier (3,000/month, 100/day) needs a DNS-verified domain for custom senders; `*.workers.dev` can't be verified. The test subdomain delivers reliably enough for a solo portfolio's volume and keeps $0 intact.
- **Alternatives considered**: wait for the domain purchase (rejected: blocks the feature on an unrelated purchase); SMTP relay via Gmail (rejected: weaker deliverability + app-password handling); Worker `send_email` binding (rejected: only reaches verified account emails).

## §3 Rate-limit storage — D1, not KV

- **Decision**: sliding 1-hour window counter (6 submissions) in a `contact_rate_limits` D1 table keyed by a **salted hash** of the visitor IP (+ `User-Agent` salt pair), with lazy cleanup.
- **Rationale**: KV free tier allows **1,000 writes/day** — the exact limit that blocked a Feature 003 deploy. Every form submit would burn a KV write and share that fragile budget with deploys + ISR. D1 free tier allows 100,000 row writes/day: effectively unbounded for this volume, and it keeps all contact data in one auditable store.
- **Alternatives considered**: KV counters (rejected above); in-memory (rejected: Workers instances are ephemeral); Turnstile-only, no rate limit (rejected: spec FR-007 + scripted-abuse SC-004 require it).

## §4 Turnstile integration — managed mode + official test keys

- **Decision**: Cloudflare **Turnstile managed** widget (invisible when confident, interactive challenge only when suspicious), loaded with a deferred script on `/contact` only; server verifies via the `siteverify` REST endpoint. Local dev + e2e use Cloudflare's **official test keys** — site always-pass `1x00000000000000000000AA` (22 chars), secret always-pass `1x0000000000000000000000000000000AA` (35 chars — the short 22-char form is a SITE key and siteverify rejects it with `invalid-input-secret`; verified live 2026-12-12) — no mocking library needed; production keys are wrangler secrets + `.dev.vars`.
- **Rationale**: managed mode keeps real visitors friction-free while remaining keyboard/SR operable (constitution V); the test keys make honest pass/fail e2e deterministic (SC-004) without fake-network interception.
- **Alternatives considered**: invisible-only mode (rejected: fails closed on ambiguity, worse for AT users to recover); explicit checkbox (rejected: needless friction); honeypot-only (rejected: spec FR-006 requires the challenge).

## §5 Email templates — React Email components

- **Decision**: bilingual templates as React Email components (`src/emails/*.tsx`) rendered to HTML server-side; locale selected by the submission's locale; the notification carries `Reply-To: <visitor>` for one-click reply.
- **Rationale**: typed, composable, previewable templates matching the React/TS stack; plain-string HTML invites injection and drift.
- **Alternatives considered**: hand-written HTML strings (rejected: no escaping discipline, duplication); markdown→email libs (rejected: extra dep, less control).

## §6 Inbox read/unread + delete — Payload-native pattern

- **Decision**: `ContactMessages` is an admin-only Payload collection; **read/unread = a nullable `readAt` timestamp** flipped on first open, list default-sorted newest-first with filters (intent, delivery status, unread); delete is Payload's normal admin delete (final, no trash — clarified scope).
- **Rationale**: zero custom admin UI (dashboard is Payload admin); a timestamp beats a boolean by recording *when*; the honest empty state comes free with Payload's list views + 002's `EmptyCollectionNotice` convention on the public side (not needed here — admin side already shows empty tables honestly).
- **Alternatives considered**: custom inbox React view (rejected: violates local-admin simplicity, duplicates Payload); boolean `read` (rejected: loses the when).

## §7 Validation — one shared Zod schema

- **Decision**: a single Zod schema (`src/lib/contact/schema.ts`) is the authority for fields, lengths (message ≤ 2000, name ≤ 100, company ≤ 100), intent enum, email shape and locale enum; the client imports it for instant feedback + counters, the server action re-validates every submission with the same object (FR-002).
- **Rationale**: one definition can't drift; satisfies "shared, not duplicated".
- **Alternatives considered**: separate client/server schemas (rejected: drift); HTML5 validation only (rejected: FR-002 requires authoritative server rules).

## §8 No-JS behavior — honest degrade, channels first

- **Decision**: server actions require JS, so with JS disabled the form container renders a `<noscript>`-style honest notice pointing at the always-SSR channels block (WhatsApp/mailto/copy); every channel is a plain link usable without JS (FR-011).
- **Rationale**: the constitution's "complete without enhancement" applies to content + contact paths; the channels *are* the no-JS contact path, the form is enhancement.
- **Alternatives considered**: HTML-form POST fallback (rejected: needs the API route rejected in §1); hiding the form entirely (rejected: dishonest about capability).

## §9 Locale-aware auto-reply + prefill hook

- **Decision**: the auto-reply language equals the submission locale (`en`/`ar` stored on the message), subjects included; the form accepts `?message=` (+ optional `?intent=`) prefill, truncated to schema limits, so Feature 008 ("Ask me" no-match) and the hero intent chips can route visitors in with context typed (FR-015).
- **Alternatives considered**: single-language auto-reply (rejected: bilingual parity); POST-based prefill (rejected: URL param is shareable and simpler).

## §10 Free-tier ledger (constitution IV — the Feature 003 lesson, applied)

| Service | Free limit | Consumed by | Fallback when hit |
|---|---|---|---|
| Resend | 100 emails/day · 3,000/month | 2 emails per accepted submission | Save-without-email + `not_delivered` flag + WhatsApp nudge (spec FR-005); quota resets 00:00 UTC |
| Turnstile | unlimited verifications (free) | every submit | n/a — outage degrade state points to channels (spec edge case) |
| D1 | 100k row writes/day | rate-limit counters + message rows | effectively unreachable at portfolio volume |
| KV | 1,000 writes/day | **untouched by 004** (ISR cache only, as before) | deploys still own this budget (quickstart.md §3) |
