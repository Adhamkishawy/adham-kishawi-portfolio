# Implementation plan: 009 — Ask me (tier 1)

**Spec**: [spec.md](./spec.md)

## Approach

1. **Matching:** `src/lib/faq-search.ts`, plain functions with no dependency. It normalises Arabic, drops filler words, groups synonyms across English, Arabic and Franco, and relaxes to 60 % of the words when no answer has them all.
2. **Page:** the FAQ page reads `?q=` on the server and renders the filtered list. `FaqSearch.tsx` is a normal GET form that also filters while typing.
3. **Companion:** the box in his dialog leads to the same page.
4. **No answer:** the visitor continues to the contact form or WhatsApp with the question filled in.

## Decisions

- **MiniSearch dropped:** the FAQ is a short list, and word overlap finds the right entry.
- **Unanswered questions are not logged.** The original decision asked for a dashboard list. That needs a public write endpoint and a record of what visitors type. The contact hand-off reaches Adham without either. Recorded in `docs/rnd/00-decisions.md`.

## Constitution check

All eight principles pass: no service, no dependency, no tracking, both languages, works without JavaScript.
