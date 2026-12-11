# Contract: Contact Form Submission & States

**Feature**: `004-contact-form` · Consumer of `data-model.md` §1/§4 · Producer for the e2e suites.

## §1 Fields & limits (single source: the shared Zod schema)

| Field | Required | Limits | Notes |
|---|---|---|---|
| `name` | ✔ | 1–100 chars | trimmed; single line |
| `email` | ✔ | valid email, ≤ 254 | lower-cased locally for storage |
| `company` | ✖ | 0–100 chars | optional single line |
| `intent` | ✔ | enum `hiring` \| `freelance_project` \| `other` | radio group, not free text |
| `message` | ✔ | 1–2000 chars | textarea; live character counter visible from 80% of the limit |
| `website` (honeypot) | ✖ | — | visually + AT hidden (`aria-hidden`, `tabindex="-1"`, autocomplete="off"); **any non-empty value ⇒ silent discard** |
| `turnstileToken` | ✔ | server-only | from the widget; never a visible field |

## §2 Result envelope (server action return shape)

```ts
type ContactActionResult =
  | { ok: true;  deliveryStatus: 'sent' | 'not_delivered'; whatsappHref: string }
  | { ok: false; code: ContactErrorCode; fieldErrors?: Partial<Record<keyof ContactFields, string>>; retryAt?: string }
```

`ContactErrorCode`:

| Code | Meaning | Visitor-facing state |
|---|---|---|
| `VALIDATION` | Zod rejected | per-field bilingual errors (associated + announced), typed input preserved |
| `VERIFICATION_FAILED` | Turnstile missing/expired/failed | friendly retry — **widget refreshes; all typed input preserved** |
| `RATE_LIMITED` | 6/hour quota hit | "too many messages" + the localised time retries open (`retryAt`) |
| `SERVICE_UNAVAILABLE` | save path failed (D1 unreachable) | honest failure + channels (WhatsApp/email) offered; never claims success |

Honeypot trips return `{ ok: true, deliveryStatus: 'not_delivered' }` with **nothing** stored or sent — the bot learns nothing (spec US4/AC2).

## §3 Success state contract

- Always shows: bilingual confirmation + `SiteSettings.contact.responseTimePromise`.
- When `deliveryStatus === 'not_delivered'`: additionally points to the WhatsApp channel ("for the fastest reply…") — still honestly confirming **receipt** (spec FR-005).
- Is a terminal client state: no resubmission possible without reload (edge: double-submit / reload-after-success).

## §4 Pipeline order (authoritative)

```text
1 rate-limit check (counter increments ONLY after step 2 passes)
2 Turnstile siteverify (outage ⇒ SERVICE_UNAVAILABLE-style honest degrade)
3 honeypot (silent discard)
4 Zod validation (server authority; client copy for UX only)
5 SAVE to ContactMessages (status: not_attempted)
6 email attempt (auto-reply + notification) → deliveryStatus: sent | not_delivered
7 return envelope (§2)
```

Every reject before step 5 stores nothing and sends nothing (SC-004).

## §5 Prefill hook (FR-015)

`/{locale}/contact?message=<urlencoded text>[&intent=<enum>]` — applied on mount, truncated to schema limits, never auto-submits. Reserved for Feature 008 + hero intent chips.

## §6 No-JS behavior (FR-011)

With JS disabled: channels block fully usable (SSR links); form area shows an honest notice directing to the channels — no dead submit, no spinner lies.

## §7 Route & chrome contract

- Page: `/en/contact` + `/ar/contact` — added to `PUBLIC_PAGES` (`src/lib/public-routes.ts`) and `contracts/routes.md` §2 in the same change.
- Nav: `NAV_ITEMS` gains `contact` (label `nav.contact`); order per updated `routes.md` §3.
- Home: the existing contact band links to `/contact` (FR-016) — no embedded form.
- The studio `contact-desk` prop zone stays; the page reuses it without new artwork (FR-012).
