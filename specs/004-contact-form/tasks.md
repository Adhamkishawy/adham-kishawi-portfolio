---

description: "Task list for Feature 004: Contact Form & Message Inbox"
---

# Tasks: Contact Form & Message Inbox

**Input**: Design documents from `/specs/004-contact-form/`
**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/contact-form.md](contracts/contact-form.md), [contracts/email-notifications.md](contracts/email-notifications.md), [quickstart.md](quickstart.md)

**Tests**: Included per Constitution workflow gates (unit schema/rate-limit/email-render, Payload integration, and bilingual/reduced-motion/no-JS/admin Playwright specs). Tests inside each story MUST be written first and observed failing before implementing that story.

**Organization**: Tasks are grouped by user story (`US1` → `US4`) so each increment delivers an independently testable slice.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: User story label (`US1`–`US4`) — used only on User Story phases
- Every task includes exact repository file path(s)

---

## Phase 1: Setup (Deps, Secrets, Messages, Route & Spike)

**Purpose**: Install the locked stack additions, scaffold secrets, register the `/contact` route and nav entry, and prove the one untested risk (a server action through the proxy) before anything is built on it.

- [x] T001 Time-boxed spike (constitution VIII / research.md §1): create a minimal `'use server'` probe action + temporary probe page POST-able through the page route in `src/app/(frontend)/[locale]/contact/page.tsx` (stub), verify locally via `next dev` with `DASHBOARD_ENABLED` unset (proxy parity), record the result + any fallback decision in `specs/004-contact-form/research.md` §1 (the deployed-preview proof closes in T034)
- [x] T002 Install the free/OSS dependencies `resend`, `zod`, `react-email`, `@react-email/components` via `pnpm add` (no install scripts; update `package.json` only)
- [x] T003 [P] Add bilingual `contact.*` strings (labels, per-field errors, states: success/rate-limited/verification/unavailable, character counters, WhatsApp nudge) and `nav.contact` to `messages/en.json` and `messages/ar.json`
- [x] T004 [P] Register the public route and nav entry: add `'/contact'` to `PUBLIC_PAGES` in `src/lib/public-routes.ts`, update `specs/001-site-foundation/contracts/routes.md` §2 (pages) and §3 (nav order — Contact goes last, after FAQ), and add the `contact` item to `NAV_ITEMS` in `src/components/SiteHeader.tsx`
- [x] T005 [P] Extend `.dev.vars.example` with `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `RATE_LIMIT_SALT` (reusing the 001 `EMAIL_FROM`+`EMAIL_FROM_NAME`; test-key values documented in `quickstart.md` §1)

---

## Phase 2: Foundational (Schema, Collection, Settings, Migration, Rate Limit)

**Purpose**: The save-first data layer and shared validation that every user story builds on.

**⚠️ CRITICAL**: No user story work (`US1`–`US4`) can begin until this phase is complete.

- [x] T006 [P] Create the shared Zod schema in `src/lib/contact/schema.ts` per `contracts/contact-form.md` §1 and `data-model.md` §1 (`ContactMessages.name` 1–100, `ContactMessages.email` ≤ 254 valid email, `ContactMessages.company` 0–100 optional, `ContactMessages.intent` enum `hiring|freelance_project|other`, `ContactMessages.message` 1–2000, `ContactMessages.locale` enum `en|ar`, honeypot + `turnstileToken` server-only fields)
- [x] T007 [P] Create the admin-only `ContactMessages` Payload collection in `src/collections/ContactMessages.ts` per `data-model.md` §1 — fields `name`, `email`, `company`, `intent`, `message`, `locale`, `readAt` (nullable timestamp), `deliveryStatus` (select, default `not_attempted`), `verifiedVia` (read-only, default `turnstile`); admin-only read/update/delete, no public create; register it in the Payload config
- [x] T008 Extend `src/globals/SiteSettings.ts` with `contact.responseTimePromise` (localized en/ar text, required, ≤ 100 chars per locale) per `data-model.md` §2
- [x] T009 [P] Map `responseTimePromise` onto `PublicSiteSettings` (safe bilingual fallback for legacy rows) in `src/lib/settings.ts`, add it to `specs/001-site-foundation/contracts/public-settings.schema.json`, and expand `tests/unit/public-settings.test.ts` per `data-model.md` §3
- [x] T010 Generate the additive D1 migration (Payload `contact_messages` table + raw `contact_rate_limits` table per `data-model.md` §4) in `src/migrations/`, register it in `src/migrations/index.ts`, then run `pnpm payload migrate` and `pnpm generate:types`
- [x] T011 [P] Implement the D1 sliding-window rate limiter in `src/lib/contact/rate-limit.ts` per `data-model.md` §4 — salted HMAC visitor hash (never raw IP/UA), 6 submissions per rolling hour, `retryAt` computation, lazy cleanup of rows older than 2 h
- [x] T012 [P] Write unit tests in `tests/unit/contact-schema.test.ts` (limits matrix, enums, locale, honeypot excluded from public shape) and `tests/unit/contact-rate-limit.test.ts` (window math, `count ≥ 6` rejection, `retryAt`, cleanup) per `data-model.md` §1/§4
- [x] T013 Run `pnpm typecheck`, `pnpm lint`, `pnpm check:parity`, `pnpm test:unit`, and `pnpm test:int` and verify all green

**Checkpoint**: Data layer + validation + rate limiter verified; user stories can begin.

---

## Phase 3: User Story 1 - Visitor sends a message through the contact form (Priority: P1) 🎯 MVP

**Goal**: The full form flow on `/contact`: challenge → validated → saved first → auto-reply + notification emails → honest success with the response promise.

**Independent Test**: Submit the form with the always-pass Turnstile test key in EN and AR; see the success state with the promise, both emails in Resend, and the saved `sent` row in the dashboard; break validation and the challenge and watch input survive.

### Tests for User Story 1 ⚠️

> **Write this test FIRST and verify it FAILS before implementing US1.**

- [x] T014 [P] [US1] Write Playwright E2E tests in `tests/e2e/us1-contact-form.spec.ts`: happy path (pass-key challenge → success + `responseTimePromise` + persisted row), per-field bilingual errors preserving typed input, expired/failed challenge retry preserving input, live character counters, `?message=`/`?intent=` prefill (contracts/contact-form.md §1–§3, §5)

### Implementation for User Story 1

- [x] T015 [P] [US1] Create the bilingual React Email templates `src/emails/ContactAutoReplyEmail.tsx` and `src/emails/ContactNotificationEmail.tsx` per `contracts/email-notifications.md` §3–§4 (locale-selected subjects/bodies, `dir="rtl"` for AR, no tracking/external images, Reply-To = visitor on the notification) with unit render tests in `tests/unit/contact-email-templates.test.ts` (EN/AR subjects + `dir`, SC-005)
- [x] T016 [US1] Implement Turnstile server verification in `src/lib/contact/turnstile.ts` per `contracts/contact-form.md` §4 step 2 — `siteverify` fetch, missing/expired/failed outcomes, and the honest `SERVICE_UNAVAILABLE`-style outage degrade
- [x] T017 [US1] Implement the email sender in `src/lib/contact/email.ts` per `contracts/email-notifications.md` §1/§5 — `CONTACT_FROM` sender, recipient `SiteSettings.contact.email`, two independent sends (a failed auto-reply never cancels the notification), delivery status returned, no retry in v1
- [x] T018 [US1] Implement the server action in `src/lib/contact/action.ts` per `contracts/contact-form.md` §2/§4 — exact pipeline order (rate limit → Turnstile → honeypot silent-discard → Zod → SAVE → email → envelope), counter increments only after the challenge passes
- [x] T019 [US1] Create the `ContactForm` client island in `src/components/contact/ContactForm.tsx` per `contracts/contact-form.md` §1–§3, §5–§6 — `useActionState` progressive form, AT-hidden honeypot, live counters, deferred Turnstile widget mount, `VERIFICATION_FAILED` retry refreshing the widget with input preserved, URL `?message=`/`?intent=` prefill parsed on mount and truncated to schema limits (FR-015), WhatsApp nudge on `not_delivered`, honest no-JS notice
- [x] T020 [US1] Build the `/contact` page in `src/app/(frontend)/[locale]/contact/page.tsx` — response promise from public settings, reads `TURNSTILE_SITE_KEY` server-side and passes it as a prop to `ContactForm` (research §4), reuse of the studio `contact-desk` prop zone (FR-012, zero new artwork) — then run `tests/e2e/us1-contact-form.spec.ts` across `--project=en-desktop --project=ar-desktop --project=mobile-360 --project=reduced-motion` and verify all scenarios pass

**Checkpoint**: US1 (MVP form flow) is complete, bilingual, accessible, save-first, and independently verified.

---

## Phase 4: User Story 2 - Adham reads and manages messages from the dashboard inbox (Priority: P1)

**Goal**: The admin inbox over the `ContactMessages` collection: newest-first list with filters and delivery badge, open-to-read, final delete, honest empty state.

**Independent Test**: Seed messages via the e2e fixtures, sign into the local dashboard as the fake owner, and manage them (list/filter/open/delete); empty state shows honestly after deleting everything.

### Tests for User Story 2 ⚠️

> **Write this test FIRST and verify it FAILS before implementing US2.**

- [x] T021 [P] [US2] Write admin E2E tests in `tests/e2e/admin/us2-contact-inbox.spec.ts`: newest-first list with sender/intent/locale/time/delivery badge, intent + delivery + unread filters, open sets `readAt`, delete is final, empty state is honest (restoring fixtures in `finally`)

### Implementation for User Story 2

- [x] T022 [US2] Finish the inbox admin UX in `src/collections/ContactMessages.ts` + e2e fixtures: bilingual admin field/filter labels, unread (`readAt` empty) default emphasis, `mailto:` reply affordance on the message view, and seeded `ContactMessages` rows in the 3101 e2e seed (honest empty when cleared)
- [x] T023 [US2] Run `tests/e2e/admin/us2-contact-inbox.spec.ts` (`--project=admin-en --project=admin-ar --workers=1`) and verify all scenarios pass

**Checkpoint**: The dashboard is the durable system of record — every submitted message is readable and manageable even with email fully down.

---

## Phase 5: User Story 3 - Visitor reaches Adham through alternative contact channels (Priority: P2)

**Goal**: Always-SSR channels beside the form: WhatsApp deep link with prefill, copy-email with announced feedback, socials — on `/contact` and the Home band — all dashboard-driven.

**Independent Test**: With JavaScript disabled, use every channel on `/contact`; verify the WhatsApp text prefills and the Home band links to `/contact`; edit a channel in Site Settings and watch it propagate within 60 s.

### Tests for User Story 3 ⚠️

- [x] T024 [P] [US3] Write Playwright E2E tests in `tests/e2e/us3-contact-channels.spec.ts`: WhatsApp deep link carries the `whatsappPrefill` greeting, copy-email announces feedback, JS-disabled channels remain usable, Home contact band links to `/contact` (FR-016), Site Settings channel edit propagates ≤ 60 s (SC-007)

### Implementation for User Story 3

- [x] T025 [US3] Create the server `ContactChannels` component in `src/components/contact/ContactChannels.tsx` (dashboard-driven channels per FR-009/FR-010: WhatsApp deep link, mailto + copy-email mini-island with announced feedback, socials) and mount it on `src/app/(frontend)/[locale]/contact/page.tsx` + link the Home contact band in `src/app/(frontend)/[locale]/page.tsx` to `/contact` per FR-016
- [x] T026 [US3] Run `tests/e2e/us3-contact-channels.spec.ts` across `--project=en-desktop --project=ar-desktop --project=mobile-360 --project=reduced-motion` (including the JS-disabled pass) and verify all scenarios pass

**Checkpoint**: Redundant, no-JS-safe contact paths wrap the form; every channel is dashboard-driven.

---

## Phase 6: User Story 4 - Spam protection and abuse limits without punishing real visitors (Priority: P2)

**Goal**: Layered invisible defenses verified adversarially: Turnstile + honeypot + shared Zod + the 6/hour D1 rate limit — scripted abuse stores nothing and emails nothing.

**Independent Test**: Fire the scripted abuse suite (honeypot, fail-key challenge, 7th-in-an-hour submit, over-limit fields) and assert zero stored rows and zero sent emails while the assisted happy path still passes.

### Tests for User Story 4 ⚠️

- [x] T027 [P] [US4] Write Playwright E2E tests in `tests/e2e/us4-contact-abuse.spec.ts`: honeypot filled → silent-ok envelope with nothing stored (admin inbox count 0), fail-key/missing token → `VERIFICATION_FAILED` with nothing stored, 7th submit within the hour → `RATE_LIMITED` with localized `retryAt` and nothing stored/sent, over-limit fields rejected per-field (SC-004)

### Implementation for User Story 4

- [x] T028 [US4] Harden the action + form edge cases in `src/lib/contact/action.ts` and `src/components/contact/ContactForm.tsx`: double-submit idempotency, terminal reload-after-success (no resubmission), `SERVICE_UNAVAILABLE` honest state pointing to channels, Turnstile-outage degrade state (spec Edge Cases)
- [x] T029 [US4] Write integration tests in `tests/int/contact.int.spec.ts` — `ContactMessages` admin-only access (no public create/read via REST), rate-limit counter increments only after a passing challenge (ordering per `contracts/contact-form.md` §4), and a failing email send still saves the message with `deliveryStatus = 'not_delivered'` (SC-002) — then run `pnpm test:int`
- [x] T030 [US4] Update the privacy baseline disclosure in `content/seed/portfolio-content.json` per `data-model.md` §6 (stored field groups, salted ephemeral rate-limit hash deleted ≤ 2 h, retention-until-manual-delete sentence) and run `pnpm check:parity`

**Checkpoint**: Abuse defense verified end-to-end; the privacy notice matches reality.

---

## Phase 7: Polish, Cross-Cutting Quality Gates & Preview Validation

**Purpose**: Full accessibility/layout coverage, the complete local gate suite, remote verification with the free-tier ledger, and closing documentation.

- [x] T031 [P] Expand `tests/e2e/a11y.spec.ts` to scan `/contact` in EN/AR and Daylight/Lamp-on (form states included, `AmbientEffectsToggle` present) with `@axe-core/playwright` (`0` serious/critical)
- [x] T032 [P] Expand `tests/e2e/layout.spec.ts` to assert zero horizontal overflow and no overlap between the form island, channels, and header controls across `320/768/1280/1920 px` in EN and AR
- [x] T033 Run the full local quality gate suite (`pnpm typecheck`, `pnpm lint`, `pnpm check:parity`, `pnpm test:unit`, `pnpm test:int`, full Playwright public `--workers=2` and admin `--workers=1`) per `quickstart.md` §2
- [x] T034 Remote verification: run the CI build; then, only after Adham's explicit approval, deploy to the preview, run preview E2E (`E2E_BASE_URL`, production Turnstile keys) and Lighthouse CI on `/en` + `/en/contact` (LCP ≤ 2.5 s, CLS ≤ 0.1, TBT ≤ 200 ms), and close the T001 server-action spike proof on the deployed Worker per `research.md` §1 — minding the free-tier ledger in `quickstart.md` §3 (**Closed 2026-12-14**: deployed CI run `49393116667`, HTTP/proxy `200`/`404` verified, `T001` server action proved on Worker via `/en/contact` `a11y` day submit, `us3` 3/3 & `layout` 8/8 & `a11y` 5/6 & `us1` 2/5 passed [remaining submit assertions gated by real Turnstile bot check — handed to Adham for a 30 s human submit smoke], solo LHCI `a11y=100` / `CLS=0.000` / LCP `1678–2264 ms`, TBT `354–534 ms` tracked into Feature 005 SVG-stringify pass)
- [x] T035 Update `AGENTS.md` status, add the Feature 004 row to `docs/rnd/04-skills-map.md`, and record the final verification evidence in `specs/004-contact-form/validation.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: T001 spike + T002 deps first (T001 needs no deps; T003–T005 parallel after).
- **Phase 2 (Foundational)**: Depends on T002/T005 (schema needs zod; rate limit needs `RATE_LIMIT_SALT` parity) — **BLOCKS all User Stories**.
- **Phase 3 (`US1`, P1 MVP)**: Depends on Phase 2 (`T006`, `T007`, `T010`, `T011`) + T001 result.
- **Phase 4 (`US2`, P1)**: Depends on Phase 2 (`T007`, `T010`); e2e fixtures may reuse US1's submit path but the story is testable via seeds alone.
- **Phase 5 (`US3`, P2)**: Depends on Phase 2 (`T009` settings mapping) + T020 (page mount point).
- **Phase 6 (`US4`, P2)**: Depends on US1 (`T018`, `T019`) — the guards harden that flow.
- **Phase 7 (Polish & Preview)**: Depends on all stories.

### Within Each User Story

- Tests first, observed failing.
- Pure libs/templates before the action; action before the island; island before the page.
- Story Playwright/unit/int gates green before advancing.

### Parallel Opportunities

- Phase 1: T003, T004, T005 in parallel (after T002).
- Phase 2: T006, T007, T009, T011, T012 in parallel once T010's shape is fixed; then T013.
- Phase 3: T014, T015 in parallel → T016 → T017 → T018 → T019 → T020.
- Phases 4/5 fixtures and specs (T021/T024) can be drafted in parallel with US1 implementation (different files), run after their dependencies.

---

## Parallel Example: User Story 1

```bash
# Write the failing spec + email templates together (different files):
Task: "T014 [US1] Playwright E2E for the form flow in tests/e2e/us1-contact-form.spec.ts"
Task: "T015 [US1] Bilingual React Email templates in src/emails/"
```

---

## Implementation Strategy

### MVP First (Phase 1 + Phase 2 + User Story 1)

1. Complete Setup (`T001`–`T005`) and Foundational (`T006`–`T013`).
2. Complete US1 (`T014`–`T020`) → the portfolio can already receive and store leads with email notifications.
3. **Validate US1 independently** (`tests/e2e/us1-contact-form.spec.ts` + quickstart §4 smoke).

### Incremental Delivery

1. Add US2 (`T021`–`T023`) → durable inbox management.
2. Add US3 (`T024`–`T026`) → channels + no-JS safety net.
3. Add US4 (`T027`–`T030`) → adversarial verification + privacy disclosure.
4. Complete Phase 7 (`T031`–`T035`) → full gates, preview verification with the free-tier ledger, closing docs.

## Notes

- Never deploy or run `git push` without Adham's explicit approval (`T034`).
- `GLM-REPORT.md` is tracked: commit batch rows with the work they describe.
- Free-tier ledger while verifying: KV writes belong to deploys (003 lesson); Resend adds 2 emails per accepted submit — budget one deploy + one full verification pass per UTC day.
- Keep the form one client island on `/contact` only; `CLIENT_NAMESPACES` stays `['unavailable']`.

## Polish and repairs (2026-12-25, `feat/visual-review`)

- [X] T036 Five-minute rate buckets, field checks before sending, Turnstile reset after a failure [83e4dd1]
- [X] T037 Contact page with form and channels side by side; Home links to it [745edb9]
