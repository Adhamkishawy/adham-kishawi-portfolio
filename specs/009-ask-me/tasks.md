# Tasks: 009 — "Ask me" (Tier 1)

Built on the `007b-alive-motion` branch on 2026-12-23. The commit for each task is in brackets.

## Phase 1: Matching (US2)

- [X] T001 [US2] Map Arabic-Indic and Persian digits to ASCII in `normalizeFaqText` (`src/lib/faq-search.ts`), with unit tests [1e84cd2]
- [X] T002 [US2] Add stopwords (English, Egyptian Arabic, Franco), synonym groups, Arabic proclitic stripping and the 60 % relaxed fallback in `src/lib/faq-search.ts`; tests in `tests/unit/faq-search.test.ts` [083f26a]
- [X] T003 [US2] Add `MAX_FAQ_QUERY` and `readFaqQuery` (first value, trimmed, capped) with unit tests; widen the synonyms so "how much" and "website" match the real "price a project" wording [6c28137]

## Phase 2: FAQ page (US2, US3)

- [X] T004 [US2] Read `?q=` on the server in `src/app/(frontend)/[locale]/faq/page.tsx` and pass `initialQuery` to `FaqSearch` [6c28137]
- [X] T005 [US2] Turn the search into a GET form (`name="q"`, `role="search"`, hidden submit), drop the invisible-until-hydrated gating, make "clear" a link (`src/components/portfolio/FaqSearch.tsx`) [6c28137]
- [X] T006 [US3] Add "Didn't find your answer? — Ask Adham directly" linking to the contact form with `intent=other&message=<q>` [6c28137]
- [X] T007 [US3] Add "Or ask on WhatsApp" with the question prefilled, shown only when a phone is set
- [X] T008 [P] Add the bilingual strings `faq.searchSubmit`, `faq.askDirectHint`, `faq.askDirect`, `faq.askWhatsApp` in `messages/en.json` and `messages/ar.json` [6c28137]

## Phase 3: Companion (US1)

- [X] T009 [US1] Replace the dialog's FAQ teaser link with the Ask box (GET form to `/{locale}/faq`, client navigation with `?q=`) in `src/components/companion/CompanionDock.tsx` [6c28137]
- [X] T010 [US1] Reword the `askTeaser` defaults to an Ask label and rename the dashboard field label (`src/lib/companion-tour-defaults.ts`, `src/globals/CompanionTour.ts`); add `companion.askPlaceholder`, `companion.askSubmit`; drop the unused `companion.faqCta` [6c28137]

## Phase 4: Verification

- [X] T011 Add `tests/e2e/us11-ask-me.spec.ts`: `?q=` prefill and hand-off, search without JavaScript, instant filter and clear (both desktop locales) [6c28137]
- [X] T012 CI green on GitHub (typecheck, lint, parity, unit, integration, the three e2e shards)
- [X] T013 Merge to `master` with 007b

## Phase 5: Repairs and Spec Kit close (2026-12-25)

- [X] T014 Open the best answer's topic first and use proper Arabic plurals in the match count [b1c731e]
- [X] T015 Match natural questions more safely [83e4dd1]
- [X] T016 Write `plan.md`, `validation.md` and `checklists/requirements.md`
