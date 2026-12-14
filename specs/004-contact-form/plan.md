# Implementation Plan: Contact Form & Message Inbox

**Branch**: `004-contact-form` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/004-contact-form/spec.md`

## Summary

Close the portfolio's conversion loop on a dedicated `/contact` page: a bilingual, accessible, spam-protected form that **saves first** into a new admin-only `ContactMessages` Payload collection (the durable system of record on D1), then best-effort sends two emails via Resend (bilingual auto-reply to the visitor + notification to Adham) rendered with React Email. Spam defense layers: Cloudflare Turnstile (managed mode), a hidden honeypot, shared Zod validation (client + server), and a D1-backed 6-per-hour sliding rate limit per visitor. Existing `SiteSettings.contact` fields (`email`, `phone`, `whatsappPrefill`) are reused; only `responseTimePromise` (bilingual) is added and exposed on the public settings contract.

## Technical Context

**Language/Version**: TypeScript (Node `24.24.0`, `pnpm 11.29.0`)
**Primary Dependencies**: Next.js `16.5.1` (App Router Server Action), Payload `3.95.0` + its existing **`@payloadcms/email-resend` adapter** (emails go through `payload.sendEmail` — no separate Resend SDK), **new free/OSS deps**: `zod` (shared validation) and `react-email` v6 (bilingual HTML templates — the deprecated `@react-email/components` alias was removed); Cloudflare Turnstile via its widget script + `siteverify` REST (no SDK)
**Storage**: D1 (new `contact_messages` Payload collection + `contact_rate_limits` sliding-window table — D1, not KV: 100k writes/day free vs KV's 1,000, the Feature 003 lesson); KV unchanged (ISR cache only)
**Testing**: Vitest (`unit` + `int` on Miniflare D1), Playwright (`en-desktop`, `ar-desktop`, `mobile-360`, `reduced-motion`, `admin-en`, `admin-ar`) with Turnstile official test keys (always-pass / always-fail), Lighthouse CI
**Target Platform**: Cloudflare Workers Free (public form must work deployed) + local two-factor dashboard (`DASHBOARD_ENABLED=true`)
**Project Type**: Full-stack bilingual Next.js + Payload web app (existing)
**Performance Goals**: `/contact` meets the constitution budgets (LCP ≤ 2.5 s, CLS ≤ 0.1, INP ≤ 200 ms p75 mobile); Turnstile widget loads non-blocking only on `/contact`; email + verification stay fully off the critical path; zero new client JS on other pages
**Constraints**: `$0` stack (Resend free 100/day · 3,000/mo; Turnstile free; both documented with fallbacks per constitution IV); `CLIENT_NAMESPACES` stays `['unavailable']`; logical CSS only; EN/AR parity; never mirror artwork; save-before-send; nothing visitor-facing hardcoded (recipient = `SiteSettings.contact.email`, promise = `SiteSettings`); server action submits to the page route, which the deployed Worker already serves (no `/api/*` allowlist change — see research.md §1)
**Scale/Scope**: 1 new Payload collection (admin-only), 1 additive SiteSettings field group, 1 new public route (`/contact`) + nav entry + `PUBLIC_PAGES` allowlist entry, 1 D1 rate-limit table, 2 email templates, ~5 new e2e spec files

## Constitution Check

*GATE: Passed before Phase 0 and re-verified after Phase 1 design — zero exceptions required.*

| Principle | Status | How Feature 004 Complies |
|---|---|---|
| **I. Content First, Mascot as Enhancement** | ✅ PASS | Channels (WhatsApp/mailto/socials) are plain SSR links usable before/without JS; the form is progressive enhancement with an honest no-JS pointer to channels (FR-011); no mascot dependency either way. |
| **II. Bilingual Parity** | ✅ PASS | Every form label, validation error, state, email subject/body and channel label ships in EN + AR (`check-locale-parity`); auto-reply locale = submission locale; RTL layout via logical properties. |
| **III. Dashboard-Driven Content** | ✅ PASS | Recipient address, WhatsApp prefill, response promise, social channels all live in `SiteSettings` and propagate within 60 s via the existing `site-settings` revalidate path (SC-007). Message content itself is dashboard data by definition. |
| **IV. Zero-Cost Stack** | ✅ PASS | Resend free tier + Turnstile free + D1 rate limits; every limit documented in `quickstart.md` §3 with graceful fallbacks (save-without-email, honest verification-unavailable state). Rate limiting deliberately avoids KV to spare its 1,000 writes/day. |
| **V. Accessible by Default** | ✅ PASS | Turnstile managed mode is keyboard/SR operable; per-field errors programmatically associated and announced (`aria-describedby` + `aria-live`); honeypot hidden from AT (`aria-hidden` + `tabindex=-1`); success/rate-limit states announced. |
| **VI. Performance Budgets** | ✅ PASS | Form is one client island on `/contact` only; Turnstile script `defer` + widget mounts idle; server-side email sending never blocks the response contract (visitor gets success once saved); budgets re-verified by LHCI on `/en` + `/en/contact`. |
| **VII. Honest & Authentic** | ✅ PASS | Success state never claims an email was sent when it wasn't (it confirms receipt + WhatsApp nudge on delivery failure); inbox has a real empty state; privacy notice describes exactly what is stored and for how long (until manual delete). |
| **VIII. Prove Risk Early, Keep It Simple** | ✅ PASS | The one unproven risk — server actions through the deployed Worker/proxy — gets a time-boxed spike task (first task batch) on the preview before the form is built on it. No resend queue, no retry scheduler, no new services: flag-only failure (clarified 2026-12-12). |

## Project Structure

### Documentation (this feature)

```text
specs/004-contact-form/
├── spec.md                       # Specification + 4 clarified decisions (Session 2026-12-12)
├── checklists/requirements.md    # Spec quality checklist (14/14)
├── plan.md                       # This implementation plan
├── research.md                   # Phase 0 decisions (action transport, Resend domain, rate-limit store, Turnstile mode…)
├── data-model.md                 # ContactMessages, SiteSettings addition, rate-limit table, state transitions
├── quickstart.md                 # Local & preview validation scenarios + free-tier ledger
└── contracts/
    ├── contact-form.md           # Field/limit/error-code contract, states, prefill param, no-JS behavior
    └── email-notifications.md    # Senders, bilingual subjects, template blocks, quota-failure contract
```

### Source Code (repository root)

```text
src/
├── globals/
│   └── SiteSettings.ts                  # contact group += responseTimePromise (bilingual)
├── migrations/
│   ├── 20261212_..._contact_stack.ts    # contact_messages collection + contact_rate_limits table
│   └── index.ts                         # Register migration
├── lib/
│   ├── settings.ts                      # Map responseTimePromise onto PublicSiteSettings
│   ├── contact/
│   │   ├── schema.ts                    # Shared Zod schema (fields, limits, intent, locale)
│   │   ├── action.ts                    # 'use server' submit action: verify → rate-limit → save → email
│   │   ├── rate-limit.ts                # D1 sliding 1-hour window (6/h), salted visitor hash
│   │   ├── turnstile.ts                 # siteverify call + outage degrade
│   │   └── email.ts                     # Resend send (auto-reply + notification), delivery status
│   └── public-routes.ts                 # PUBLIC_PAGES += '/contact'
├── emails/
│   ├── ContactAutoReplyEmail.tsx        # React Email, EN/AR variants
│   └── ContactNotificationEmail.tsx     # React Email, all fields + Reply-To visitor
├── components/
│   └── contact/
│       ├── ContactForm.tsx              # 'use client' island: progressive form, counters, honeypot, Turnstile
│       └── ContactChannels.tsx          # Server: WhatsApp deep link, copy-email, socials (from SiteSettings)
├── app/(frontend)/[locale]/
│   ├── contact/page.tsx                 # New public page: channels + form + response promise
│   └── page.tsx                         # Home contact band links to /contact (FR-016)
├── components/SiteHeader.tsx            # NAV_ITEMS += contact
├── messages/en.json & ar.json           # contact.* + nav.contact + validation strings
├── content/seed/
│   ├── site-settings.json               # responseTimePromise baseline
│   └── portfolio-content.json           # Privacy baseline: form storage disclosure
└── collections/
    └── ContactMessages.ts               # Admin-only collection, list filters, read/delete
specs/001-site-foundation/contracts/
├── public-settings.schema.json          # += responseTimePromise
└── routes.md                            # §2 pages += /contact; §3 nav += Contact
tests/
├── unit/   (schema, rate-limit window math, email template render, prefill parse)
├── int/    (ContactMessages access + SiteSettings revalidation)
└── e2e/    (us1 form flow, us2 inbox admin, us3 channels/no-JS, us4 abuse/rate-limit, a11y/layout/preview)
```

**Structure Decision**: Extends the single Next.js + Payload app; the form's client surface is one island (`ContactForm`) on one new route, everything else reuses 001–003 infrastructure (settings mapping, revalidate path, header/nav, studio contact-desk prop zone, seed pipeline). The one structural guard is `src/lib/public-routes.ts` + `contracts/routes.md`, which gate every public page — both get the `/contact` entry in the same change.

## Complexity Tracking

No Constitution violations or exceptions — all 8 principles are satisfied directly without extra complexity.
