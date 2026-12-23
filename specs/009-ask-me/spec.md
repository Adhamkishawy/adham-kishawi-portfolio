# Feature Specification: 009 — "Ask me" (Tier 1)

**Feature Branch**: `007b-alive-motion` (built on the 007b branch because it reuses the companion dialog and the 007b review fixes; merged with it)

**Created**: 2026-12-23

**Status**: In verification

**Input**: `docs/rnd/00-decisions.md` row "Ask me": free, two-tier. **Tier 1** is an instant keyword search over Adham's FAQ (Arabic normalisation and Franco aliases). **No match → route straight to contact** (WhatsApp or the form, prefilled with the question). Tier 2 (an opt-in in-browser semantic model, ~118 MB) is not part of v1. Adham's mandate of 2026-12-23: finish every planned feature until the site is production ready.

## Decision provenance

- `docs/rnd/00-decisions.md` §2 ("Ask me" row) and the v1 scope line ("Tier-1 'Ask me'").
- Feature 007: the companion dialog's teaser line `askTeaser` ("clicking opens the tour (later 'Ask me')").
- Feature 004: the contact form already accepts `?message=&intent=` (FR-015 prefill).
- `.specify/memory/constitution.md`: bilingual parity, accessibility, honest content, no new paid services, no new dependencies.

## User scenarios

### US1 — Ask the companion a question (P1)

**Where:** the companion's tour dialog, on inner pages.

**What the visitor sees:** under the tour choices, a labelled box ("Got a quick question? Ask me here") with a submit arrow. Typing a question and pressing Enter (or the arrow) closes the dialog and opens the FAQ page searching for that question.

**Acceptance:**
1. The box has a visible label, a 200-character limit, and a 44 × 44 px submit button with an accessible name.
2. Submitting an empty box opens the FAQ page unfiltered.
3. The labels are bilingual; the label line stays editable in the dashboard (`companion-tour` global, `askTeaser`).

### US2 — The FAQ answers natural questions (P1)

**Where:** `/{locale}/faq`, with or without `?q=`.

**What the visitor sees:** the answers that match their question, even when it is phrased naturally in English, Egyptian Arabic or Franco ("how much does a website cost?", "الموقع بكام؟", "se3r el mawke3").

**Acceptance:**
1. Filler words are ignored; synonyms across the three spellings match each other (price, time, website/project, Arabic, editing, AI, starting, tech, hiring).
2. Arabic proclitics (ال، و، ب، ف، ل، ك and their combinations) are stripped, Arabic-Indic and Persian digits read as ASCII digits.
3. When no answer contains every word, answers that contain most of them (≥ 60 %) are shown; unrelated questions show nothing.
4. `?q=` is read on the server (trimmed, at most 200 characters), so the filtered page is in the HTML and works without JavaScript. The search box is a GET form; with JavaScript the list filters as you type and Enter does not reload.
5. "Clear" is a link back to the full list, so it works before hydration too.

### US3 — No answer? Ask Adham directly (P1)

**What the visitor sees:** whenever a question is typed, below the results: "Didn't find your answer? — Ask Adham directly" (and "Or ask on WhatsApp" when a phone is set).

**Acceptance:**
1. "Ask Adham directly" opens `/{locale}/contact?intent=other&message=<question>`, and the message box arrives prefilled.
2. The WhatsApp link opens `wa.me` with the question as the prefilled text, in a new tab.
3. Unanswered questions reach Adham through the contact inbox (the dashboard's contact submissions). No new public write endpoint is added, and individual searches are never logged.

## Requirements

- **FR-001** The companion dialog offers an Ask box that navigates to the FAQ search with `?q=` (US1).
- **FR-002** The FAQ matching handles stopwords, synonym groups, Arabic proclitics, digits and a relaxed fallback (US2).
- **FR-003** The FAQ page reads `?q=` on the server and renders the filtered list; the search works without JavaScript (US2).
- **FR-004** Every typed question offers the contact hand-off, prefilled, and WhatsApp when available (US3).
- **FR-005** All new strings exist in English and Arabic (`check:parity`); RTL keeps the arrow mirrored.
- **FR-006** No new dependency, no new endpoint, no tracking of search queries.

## Success criteria

- **SC-001** The natural questions in `tests/unit/faq-search.test.ts` find the right entry, and unrelated ones find none.
- **SC-002** `tests/e2e/us11-ask-me.spec.ts` passes in both locales: `?q=` prefill, no-JS search, contact hand-off with the message prefilled.
- **SC-003** The FAQ page and the open tour dialog keep passing the axe scans in `tests/e2e/a11y.spec.ts` and `us10-companion-dock.spec.ts`.

## Out of scope

- Tier 2 (the in-browser semantic model, opt-in, ~118 MB): a later feature, only with visitor consent and never on save-data.
- A dashboard list of unanswered searches: it would need a public write endpoint and per-visitor logging. The contact hand-off covers the need without either.
