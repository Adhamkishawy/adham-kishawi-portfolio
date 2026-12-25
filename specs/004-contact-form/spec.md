# Feature Specification: Contact Form & Message Inbox

**Feature Branch**: `004-contact-form`

**Created**: 2026-12-12

**Status**: Implemented

**Input**: User description: "Feature 004 (contact stack): interactive contact form with email notifications, spam protection, and a dashboard message inbox — form submissions are saved in the dashboard and emailed via the locked stack (Resend + Turnstile + honeypot + Zod validation), with WhatsApp deep-link and email fallback channels."

## Clarifications

### Session 2026-12-12

- Q: What is the retention policy for visitor messages in the dashboard? → A: Messages are kept until Adham deletes them manually — no automatic purging — and this is explicitly disclosed in the privacy notice.
- Q: How many messages may the same visitor send before the rate-limit state appears? → A: 6 submissions per hour per visitor.
- Q: What happens when the notification email fails (e.g. daily quota exhausted)? → A: No resend in v1 — the message stays saved with a "not delivered" flag for Adham, and the visitor's success state additionally points to the WhatsApp channel for the fastest direct reply.
- Q: What are the maximum input lengths the form accepts? → A: Message ≤ 2000 characters, name ≤ 100, company/team ≤ 100.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visitor sends a message through the contact form (Priority: P1)

A hiring manager or a prospective freelance client decides to reach Adham. On the site's dedicated contact page, they find a short, honest form: their name, email, optional company or team, why they are reaching out (hiring / freelance project / other), and the message itself. A calm human-verification challenge protects the form without puzzles or friction for real people. On submit, the visitor immediately sees a clear success state with Adham's response-time promise, and receives a friendly bilingual auto-reply email confirming receipt. The message is guaranteed to be **saved in Adham's dashboard first** — even if the email notification fails, nothing a real visitor submitted is ever lost.

**Why this priority**: The form is the primary conversion path of the whole portfolio — every other feature exists so this moment goes well.

**Independent Test**: Fill and submit the form as a visitor in EN and AR; verify the success state, the auto-reply email, the notification email, and the saved message in the dashboard.

**Acceptance Scenarios**:

1. **Given** a visitor completes the form with valid values and passes the verification challenge, **When** they submit, **Then** a success confirmation appears immediately with the response-time promise, an auto-reply email arrives at the visitor's address, a notification email arrives at Adham's address, and the message appears in the dashboard inbox.
2. **Given** the email provider is unavailable or over its daily quota when a visitor submits, **When** the message is saved, **Then** the visitor still sees the success state (their message was received and stored), the dashboard flags the message as "email not delivered", and the success state gently points to the WhatsApp channel for the fastest direct reply.
3. **Given** a visitor submits invalid values (missing name, malformed email, empty or over-length message), **When** the form validates, **Then** clear bilingual per-field errors appear, are announced to assistive technology, and nothing is submitted or stored.
4. **Given** the verification challenge expires or fails on the visitor's device, **When** they submit, **Then** a friendly bilingual message explains the retry step and their typed message is preserved — the visitor never re-types everything.

---

### User Story 2 - Adham reads and manages messages from the dashboard inbox (Priority: P1)

Inside his private two-factor-authenticated dashboard, Adham opens the message inbox: every submission is listed newest-first with sender, intent, language, submission time, read/unread state, and delivery status. He opens a message to read it fully, marks it read, or deletes it. The honest-empty state shows a friendly notice when no messages exist — never fake content (constitution VII).

**Why this priority**: Email can fail or get lost; the dashboard inbox is the durable system of record that guarantees no lead is dropped.

**Independent Test**: Submit messages as a visitor, then sign into the local dashboard and manage them (read, mark, delete).

**Acceptance Scenarios**:

1. **Given** messages exist, **When** Adham opens the inbox, **Then** they are listed newest-first with sender, subject/intent, language, and delivery status, and unread messages are visually distinguished.
2. **Given** a message row, **When** Adham opens it, **Then** the full message is displayed (including the intent, sender email for one-click reply, and submission timestamp) and it becomes marked as read.
3. **Given** no messages exist, **When** Adham opens the inbox, **Then** an honest empty-state notice appears — no fabricated rows.
4. **Given** Adham deletes a message and confirms, **When** the inbox refreshes, **Then** the message is gone and the deletion is final (no trash/purge workflow in v1).

---

### User Story 3 - Visitor reaches Adham through alternative contact channels (Priority: P2)

Not everyone likes forms. The dedicated contact page — and the compact contact band on the Home page (which keeps its studio contact-desk prop and links to the full page rather than embedding the form) — always present the alternative channels: a WhatsApp deep link that opens a chat with a prefilled greeting (and, later, the visitor's unanswered "Ask me" question), the public email address with a one-click copy button, and links to LinkedIn and GitHub. Recruiters who prefer email over forms [research 03 §9] get a first-class path. All channel links and labels come from the dashboard — editing a phone number or channel must never need a code change (constitution III).

**Why this priority**: Redundant channels rescue conversations when the form, email, or a visitor's patience fails; they also serve the no-JS audience.

**Independent Test**: Disable JavaScript and verify every channel link (WhatsApp prefilled text, mailto, copy-email) works and the contact section remains fully legible.

**Acceptance Scenarios**:

1. **Given** a visitor taps the WhatsApp channel, **When** the chat opens, **Then** the message field is prefilled with a bilingual-context greeting so the conversation starts warm.
2. **Given** a visitor taps "copy email", **When** the address is copied, **Then** visible feedback confirms the copy, and the feedback is announced to screen readers.
3. **Given** a visitor browses with JavaScript disabled, **When** they reach the contact surface, **Then** all channel links and information remain visible and usable (the form shows a graceful pointer to the channels rather than a dead submit).
4. **Given** Adham edits a channel value (number, email, link) in the dashboard, **When** the public site refreshes, **Then** the new value appears everywhere the channel is shown.

---

### User Story 4 - Spam protection and abuse limits keep the inbox clean without punishing real visitors (Priority: P2)

The form is protected by layered, invisible defenses: a privacy-friendly human-verification challenge, a hidden honeypot field that bots fill and humans never see, strict server-side validation of every field regardless of client checks, and a fair per-visitor submission rate limit. Real visitors — including screen-reader users and keyboard-only users — complete the challenge without puzzles; automated submissions never reach the inbox or trigger emails. Every defense layer and its free-tier limits are documented with a graceful fallback when a limit is hit (constitution IV).

**Why this priority**: A public form without protection becomes spam within days; heavy-handed protection loses real clients. Both failures cost work.

**Independent Test**: Attempt scripted submissions (invalid fields, honeypot filled, challenge missing/expired, rapid-fire repeats) and verify every one is rejected with an honest error — while a normal assisted submission still succeeds.

**Acceptance Scenarios**:

1. **Given** a submission whose verification challenge is missing, failed, or expired, **When** it is submitted, **Then** the server rejects it, nothing is stored or emailed, and a human visitor is offered a clean retry that preserves their typed message.
2. **Given** a bot fills the hidden honeypot field, **When** the form is submitted, **Then** the submission is silently discarded (no error that teaches the bot anything).
3. **Given** the same visitor exceeds the submission rate limit, **When** they submit again, **Then** a bilingual "too many messages" state appears with the moment they can try again, and no email is sent.
4. **Given** a real visitor using a screen reader or keyboard only, **When** they complete the challenge, **Then** it is operable without a mouse and its state is programmatically announced.

---

### Edge Cases

- **Email daily quota exhausted mid-day**: messages keep saving to the dashboard with a "not delivered" flag; the visitor's success state never lies about receipt. Quota and fallback documented per constitution IV.
- **Verification service outage**: the form degrades honestly (a clear bilingual "verification unavailable, please use WhatsApp/email" state) rather than silently swallowing submissions.
- **Extremely long or oddly-shaped input**: anything over the field limits (message > 2000 chars, name/company > 100) is rejected with a clear bilingual per-field error and nothing stored; within-limit but odd content (emoji-only, RTL/LTR mixed, angle brackets) is stored and displayed safely without breaking layout or the dashboard.
- **Double submit / impatient clicks**: repeated clicks never create duplicate messages or duplicate emails.
- **Reload after success**: refreshing the success state does not resubmit the form.
- **Locale switching**: validation errors, success text, auto-reply and channel labels exist equally in EN and AR; the email the visitor receives matches the language they used.
- **Dashboard unreachable at submission time**: the visitor sees an honest failure state pointing to the alternative channels; nothing pretends to have succeeded.
- **Deleted-message honesty**: the inbox count/empty states always reflect reality; no caching of stale counts.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The contact form MUST present the fields: visitor name, email address, optional company or team, intent (`hiring` / `freelance_project` / `other`), and message — each with a visible bilingual label, a live character counter where a maximum applies (message ≤ 2000 characters, name ≤ 100, company/team ≤ 100), and validation errors that are programmatically associated and announced.
- **FR-002**: The form MUST validate on both the client (fast feedback) and the server (authoritative), and the server MUST reject anything the client accepted wrongly; server-side validation rules MUST be shared, not duplicated in two places.
- **FR-003**: On successful submit, the system MUST save the message to the dashboard inbox **before** attempting any email delivery, and MUST report delivery failure on the saved record instead of failing the submission.
- **FR-004**: The system MUST send two emails per successfully submitted message: a bilingual auto-reply to the visitor confirming receipt (with the response-time promise) and a notification to Adham containing the full message and a one-click reply target — both respecting the language the visitor used.
- **FR-005**: Email sending MUST stay within the provider's free-tier daily/monthly limits, MUST be documented with the exact limits, and MUST degrade gracefully when a limit is hit: the message stays saved with a "not delivered" flag for Adham (no resend in v1), and the visitor's success state — while still honestly confirming receipt — points to the WhatsApp channel for the fastest direct reply.
- **FR-006**: The form MUST be protected by a privacy-friendly human-verification challenge that is fully operable by keyboard and assistive technology, plus a hidden honeypot field; submissions failing verification, or filling the honeypot, MUST be discarded without storing or emailing.
- **FR-007**: The system MUST apply a per-visitor rate limit of **6 submissions per hour**, with a bilingual "try again later" state that names when retries open; limited submissions MUST NOT store or email anything.
- **FR-008**: The dashboard MUST provide a message inbox listing messages newest-first with sender, intent, language, submission time, read/unread state, and email delivery status, with a full-message view, read marking, and final delete — plus an honest empty state when no messages exist.
- **FR-009**: All contact channels (WhatsApp number and prefilled greeting, public email, LinkedIn, GitHub) and the response-time promise MUST come from the dashboard and MUST update on the public site without code changes or redeploying.
- **FR-010**: The WhatsApp channel MUST deep-link with a prefilled bilingual-context greeting; the email channel MUST offer a one-click copy with visible and screen-reader-announced feedback.
- **FR-011**: With JavaScript disabled, the contact surface MUST remain fully legible with every channel link usable, and the form MUST degrade honestly (no dead submit pretending to work).
- **FR-012**: The visitor-facing form flow (challenge, validation, submission, success, failure, rate-limit states) MUST be fully bilingual EN/AR with correct RTL layout and must reuse the existing studio visual language (contact-desk prop zone) without new artwork.
- **FR-013**: The privacy notice MUST be updated to accurately describe what the form stores (message content, sender email, intent, timestamps, rate-limit counters), where it is stored, and how long it is kept — messages are retained **until Adham deletes them manually** (no automatic purging), and the notice says so.
- **FR-014**: The contact flow MUST NOT regress the site's performance budgets: no new render-blocking resources, verification and email logic off the page's critical path, and budgets re-verified on affected pages.
- **FR-015**: The form MUST accept an optional prefilled message parameter so future features (the "Ask me" no-match handoff, intent chips) can route a visitor into the form with context already typed.
- **FR-016**: The full form MUST live on a dedicated contact page reachable from the site navigation in both locales; the Home contact band MUST present the alternative channels and link to the contact page instead of embedding the form.

### Key Entities

- **ContactMessage**: One visitor submission — sender name, sender email, optional sender company or team, intent (`hiring` / `freelance_project` / `other`), message body, submission locale, submission timestamp, read/unread flag, email delivery status (`sent` / `not delivered` / `not attempted`), and verification outcome. Lifecycle: retained until manually deleted (clarified 2026-12-12).
- **ContactSettings**: Dashboard-managed contact configuration — WhatsApp number and prefilled greeting template, public email, social channel links, and the response-time promise shown on success and in the auto-reply.
- **SubmissionAttempt**: The ephemeral rate-limiting record per visitor (counter + window) — strictly necessary, disclosed in the privacy notice, and never part of the public site.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A visitor completes the entire contact flow (form → success state) in under 1 minute on a mobile connection, in either locale.
- **SC-002**: 100% of legitimately submitted messages appear in the dashboard inbox — including when every email fails — with 0 silent losses.
- **SC-003**: Automated accessibility scans of the contact surface in both locales, both lighting moods, mobile and reduced-motion report **0 serious or critical** violations; the verification challenge is fully keyboard-operable.
- **SC-004**: Scripted abuse attempts (invalid payloads, honeypot, failed/missing/expired challenge, over-limit repetition) produce **0 stored messages and 0 sent emails**, while a normal assisted submission still succeeds on the first attempt.
- **SC-005**: Every user-facing string of the flow (labels, errors, states, emails) exists in both EN and AR with automated parity checks passing; auto-reply language always matches the visitor's chosen locale.
- **SC-006**: Affected pages keep meeting the performance budgets (LCP ≤ 2.5 s, CLS ≤ 0.1, INP ≤ 200 ms at p75 mobile), and verification/email machinery adds no measurable cost to first paint.
- **SC-007**: Dashboard edits to channels or the response-time promise appear on the public site within 60 seconds with zero code changes — same standard as the rest of the CMS.

## Assumptions

- **Locked stack** (from `docs/rnd/00-decisions.md` + `02-content-seasons-tooling.md` §D.2): email via **Resend** free tier (3,000/month, 100/day), spam protection via **Cloudflare Turnstile** (invisible/managed mode, free) + honeypot, validation with **Zod**, delivery from a server action, bilingual email templates. The spec's FRs stay provider-agnostic; the plan binds them to these choices.
- **Save-first architecture**: the dashboard inbox (Payload collection, D1) is the system of record; email is a best-effort enhancement on top — this is what makes SC-002 possible within free tiers.
- **Channels** already seeded in `content/seed/site-settings.json` (WhatsApp +20 103 144 5949, public email, LinkedIn, GitHub; Facebook/Instagram as social links) are reused, not re-entered.
- **Out of scope for 004**: mascot reactions to form events (items 14/16/17 of the interaction list belong to Features 005+), the "Ask me" FAQ handoff (Feature 008 — FR-015 only prepares the prefill hook), file/CSV attachments, and any paid tier of any service.
- **Cal.com stays dropped** per the decisions doc.
- **The verification challenge and rate limits are free services/local records**; their free-tier limits get documented alongside Resend's in the feature plan (constitution IV), applying the KV-limit lesson from Feature 003.
- **Scope decisions confirmed by Adham (2026-12-12)**: the dedicated `/contact` page hosts the full form (the Home contact band links to it — option A), and the field set is name + email + **optional company/team** + intent + message (option A).

## Amendments

- **2026-12-25, FR-007:** the hourly limit counts in five-minute buckets, and the "try again" time comes from the server as a full date, so it is right in every time zone.
- **2026-12-25, FR-016:** Home's contact section shows the channels and a "Send a message" link to the contact page. The contact page puts the form and the channels side by side.
- **2026-12-25:** the form checks its fields before sending, and the Turnstile challenge resets after a failed attempt.
- **Open, FR-013:** the privacy text lives in the dashboard. It still has to name Resend, the language cookie and how long the rate-limit counters live. Adham approves the wording.
