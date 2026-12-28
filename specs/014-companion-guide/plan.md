# Plan

- `src/lib/ask/` — `types.ts`, `answer.ts` (pure: what the question means and
  the ready answer), `facts.ts` (pure: the text the model may use), `model.ts`
  (Workers AI, `@cf/google/gemma-4-26b-a4b-it`), `clean.ts` (pure: redaction,
  the model's reply), `action.ts` (server action; posts to the page itself, so
  the proxy's closed `/api` stays closed).
- `src/lib/companion-show.ts` — goes to a place; `studioshow` tells the
  computer and the bookcase what to open.
- `src/components/companion/CompanionTalk.tsx` + `useCompanionTalk.ts` — the panel.
- `src/collections/CompanionQuestions.ts`, `src/globals/CompanionTour.ts`
  (`ask`, `walk`), migration `20261228_120000_companion_guide.ts`.
- Cost: Workers AI's free allocation is 10,000 neurons a day; one answer is
  about 24 (≈1,700 tokens in, ≈120 out). When it is used up the call fails and
  FR-003 applies. Nothing is billed on the free plan.
