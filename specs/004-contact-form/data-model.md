# Data Model: Contact Form & Message Inbox

**Feature**: `004-contact-form` · Aligned with `spec.md` entities and `contracts/contact-form.md`.

## §1 `ContactMessages` (new Payload collection, admin-only)

The durable system of record — **saved before any email is attempted** (spec FR-003).

| Field | Type | Rules |
|---|---|---|
| `name` | text, required | ≤ 100 chars, trimmed, single-line |
| `email` | email, required | valid email (Zod + Payload email), ≤ 254 chars |
| `company` | text, optional | ≤ 100 chars, single-line; empty stays empty (honest) |
| `intent` | select, required | `hiring` · `freelance_project` · `other` (labels bilingual in admin) |
| `message` | textarea, required | ≤ 2000 chars, trimmed |
| `locale` | select, required | `en` · `ar` — the submission locale; drives the auto-reply language |
| `readAt` | timestamp, optional | `null` = unread; set on first admin open (research §6) |
| `deliveryStatus` | select, required, default `not_attempted` | `not_attempted` · `sent` · `not_delivered` (see §5 transitions) |
| `verifiedVia` | select, read-only, default `turnstile` | audit trail that the challenge passed before save (spec entity parity) |
| `_sentAt` / `_savedAt` | timestamps | Payload `timestamps: true` (createdAt doubles as submission time in list views) |

- **Access**: read/update/delete = authenticated admin only; **create is never exposed over the Payload REST API on the Worker** (proxy 404s `/api/*`; the server action writes via the local Payload API inside the app).
- **Admin UX**: list view newest-first, filterable by `intent` + `deliveryStatus` + unread (`readAt` empty), row shows sender, intent, locale, time, delivery badge; full view shows every field with `mailto:` reply link; delete is final (no trash — clarified 2026-12-12).
- **Honesty**: no seeding of fake messages; the admin empty list is the honest empty state (spec US2/AC3).

## §2 `SiteSettings` addition (existing `contact` group)

| Field | Type | Rules |
|---|---|---|
| `contact.responseTimePromise` | text, localized (en/ar), required | ≤ 100 chars per locale, e.g. "I reply within 24 hours" / "برد خلال ٢٤ ساعة" |

- Existing `contact.email` (recipient), `contact.phone`, `contact.whatsappPrefill` and the `social` group (linkedin/github/facebook/instagram) are **reused unchanged** — 004 adds exactly one field (research: repo-verified 2026-12-12).
- Saving the global keeps the existing `revalidateTag('site-settings')` path → public pages + email templates reflect edits within 60 s (SC-007).

## §3 `PublicSiteSettings` mapping + 001 contract

- `settings.ts` maps `responseTimePromise` as a **locale-resolved string** (with a safe bilingual fallback applied at mapping time for unset/legacy rows — mirroring the `ambientEffects` 'subtle' legacy pattern from 003) alongside the existing contact/social fields.
- `specs/001-site-foundation/contracts/public-settings.schema.json` gains a locale-resolved `contact.responseTimePromise` (`string`, 1–100, required — the fallback guarantees it).
- Unit tests extend `tests/unit/public-settings.test.ts` for the new field + legacy fallback.

## §4 `contact_rate_limits` (new D1 table, not a Payload collection)

Sliding 1-hour window, 6 submissions per visitor (clarified 2026-12-12) — research §3.

| Column | Type | Notes |
|---|---|---|
| `visitor_hash` | text PK part | HMAC(ip + UA fragment, `RATE_LIMIT_SALT`) — never the raw IP (privacy, §6) |
| `window_start` | text PK part | ISO hour bucket (rolling 60-min check via `window_start + count` read pattern below) |
| `count` | integer | increments per accepted-window submission |
| `updated_at` | timestamp | lazy cleanup: rows older than 2 h are deleted on touch |

- **Algorithm**: read the row for this hash within the last hour → if `count ≥ 6` reject with `RATE_LIMITED` + `retryAt = window_start + 1h`; else upsert `count + 1` **before** the save (rejected attempts never reach the DB write of a message, but do count — that is the point).
- **Ordering guarantees**: rate limit → Turnstile verify → honeypot (silent) → Zod → save → email (see `contracts/contact-form.md` §4); the counter increments only after Turnstile passes, so scripted failures can't exhaust a victim's quota.
- Salt comes from `.dev.vars` locally and a wrangler secret in production (same handling as `AUTH_EVENT_SALT`).

## §5 State transitions

```text
deliveryStatus:  not_attempted ──(email attempt)──▶ sent
                       └────────(quota/error)─────▶ not_delivered      [terminal in v1 — no retry]
readAt:          null ──(first admin open)──▶ timestamp               [terminal]

SubmissionAttempt (ephemeral): created ▶ counted | expired (1h) ▶ deleted lazily (2h)
```

- A message row is only ever created in `not_attempted` and moves at most once (single send attempt, flag-only failure — clarified 2026-12-12).
- Deletes are physical (Payload delete); no soft-delete states in v1.

## §6 Privacy surface (feeds FR-013)

- **Stored**: message content, sender name/email, optional company, intent, locale, timestamps, read state, delivery status, verification method — all visible & deletable in the dashboard.
- **Ephemeral**: salted rate-limit hash (no raw IP, no UA string retained), deleted ≤ 2 h after its window closes.
- **Retention**: until Adham deletes the message manually — no automatic purging (clarified 2026-12-12); disclosed verbatim in the seeded `PrivacyPolicy` baseline (`content/seed/portfolio-content.json`) alongside the existing `VisitorPreferences` disclosures.
- **Disclosure rule**: the privacy text must name every field group above and the retention sentence — the seed update is a task with its own parity check.
