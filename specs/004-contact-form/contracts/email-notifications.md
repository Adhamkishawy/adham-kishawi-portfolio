# Contract: Email Notifications (auto-reply + notification)

**Feature**: `004-contact-form` · Bound to Resend free tier (research §2/§10).

## §1 Senders & recipients

| Email | From | To | Reply-To |
|---|---|---|---|
| Auto-reply (visitor confirmation) | `EMAIL_FROM` + `EMAIL_FROM_NAME` env (already scaffolded in 001) — `on.resend.com` subdomain until the custom domain exists | the visitor's `email` | — (do not invite replies to a no-reply-ish sender; the body carries the channels) |
| Notification (Adham's alert) | `EMAIL_FROM` + `EMAIL_FROM_NAME` env | **`SiteSettings.contact.email`** (dashboard-driven, SC-007) | **the visitor's `email`** (one-click reply) |

Both send only after the message is saved (pipeline §4 step 5→6); neither retries in v1.

## §2 Language rule

The **submission locale** (`en` | `ar`, stored on the message) selects subjects + bodies for both emails — the visitor always receives their language (SC-005); Adham's notification is bilingual-aware but defaults to the submission locale so he sees what the visitor saw.

## §3 Subjects (bilingual templates)

| Email | EN | AR |
|---|---|---|
| Auto-reply | `Message received — {{responsePromise}}` | `وصلت رسالتك — {{responsePromise}}` |
| Notification | `[{{intentLabel}}] New message from {{name}}` | `[{{intentLabel}}] رسالة جديدة من {{name}}` |

`responsePromise` = `SiteSettings.contact.responseTimePromise[locale]` (fallback string when unset).

## §4 Template blocks (React Email, `src/emails/`)

- **AutoReply**: greeting by name → receipt confirmation → the response promise → the contact channels (WhatsApp + email) → closing line. No tracking pixels, no external images (privacy + speed).
- **Notification**: every stored field (name, email, company, intent, message, locale, submission time) in a scannable block + "Reply" affordance (the Reply-To above) + delivery note when this send itself is the recovery path for a missed one.
- Both: plain, semantic HTML (email clients), logical direction (`dir="rtl"` for AR), no JS.

## §5 Quota & failure contract (spec FR-005 + clarified 2026-12-12)

- One attempt per message, immediately after save. Any failure (quota `429`, network, validation) ⇒ `deliveryStatus = 'not_delivered'` — **terminal in v1** (no retry, no resend button).
- Visitor-side effect: the success state adds the WhatsApp nudge (contact-form.md §3). Adham-side effect: the red `not delivered` badge in the inbox.
- The two sends are **independent**: a failed auto-reply does not cancel the notification attempt (and vice-versa); the stored status reflects the notification email (the one that matters operationally), with the auto-reply result logged in the attempt.
- Limits ledger + fallbacks live in `research.md` §10 and `quickstart.md` §3 (constitution IV).
