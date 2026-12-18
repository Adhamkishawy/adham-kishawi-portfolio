# Feature Specification: Living Painted Companion & Branching Tour

**Feature Branch**: `007-companion-dock`

**Created**: 2026-12-18

**Status**: In verification (approved via `/grill-me` on 2026-12-18)

**Input**: User request to ship the small living full-body Adham companion with natural 60fps physics, page activities, pointer drag/throw reactions, header hide/show toggle, and Payload-editable branching tour.

## Decision Provenance

- `docs/rnd/00-decisions.md` §1 (audiences: Hiring + Freelance client + Just browsing), §3 amendment (2026-12-18 `/grill-me`: approved Awwwards full-body hand-painted miniature Adham with jet-black curly hair, 26 WebP sprites including matched 3-frame walk cycle, free-roaming desktop physics with card perching and drag/throw reactions, stationary corner fallback on mobile `< 640px` and reduced-motion/save-data, header/drawer toggle persisted across reloads/locales, XState v5 statechart, Payload CMS tour copy), §7 (order: 007 after 006).
- `.specify/memory/constitution.md` Principles I–VIII.

## User Scenarios & Testing

### User Story 1 - Living desktop companion with physics, perching, and branching tour (Priority: P1)

On desktop viewports (`>= 640px`) with motion allowed, Adham's full-body hand-painted miniature mascot loads after `load` + browser idle on every page (Home + inner pages). He greets visitors with one polite wave, breathes organically with subtle cursor-proximity lean and hover perk-up, walks with a smooth distance-locked stride cycle (`walkA -> walkB -> walkC -> walkB` with vertical hip bob, lean, dust puffs, and grounded dynamic contact shadow), crouches in anticipation before leaping onto visible card edges, and settles into page-specific activities (`sitLaptop` on `/work` & `/resume`, `sitBook` on `/about`, `coolGuide` on `/services` day, `sitCoffee` with warm rising steam on Home & `/contact`).

Quick-clicking opens the Payload-editable branching tour (`Hiring` / `I have a project` / `Just browsing`), closing on `Escape`, Close button, or route change while restoring keyboard focus to the trigger.

### User Story 2 - Interactive pointer drag, collar pendulum, and throw reaction (Priority: P1)

Grabbing and dragging Adham suspends him from his jacket collar (`transform-origin: 50% 14%`) with damped harmonic pendulum physics. Releasing throws him along a parabolic gravity arc with wall-bounce impact squash and dust bursts, landing into his `angry` pose with a bilingual speech bubble (`throwAngry`), followed by `dustOff` (`dustOff` reaction line + sleeve specks), then calming back to `idle`.

### User Story 3 - Calm mobile & reduced-motion fallback + persistent header toggle (Priority: P1)

- On mobile (`< 640px`), `prefers-reduced-motion`, or `save-data`, Adham stays calm and stationary in the logical bottom-end corner (`data-companion-mode="corner"`), fetching ONLY `idle.webp` under reduced-motion/save-data, with zero overflow and full branching tour access.
- A persistent show/hide button (`[data-companion-toggle]`) floats free in the logical bottom-end corner on every page and screen size (moved out of the header nav on 2026-12-18); the corner figure sits beside it. Preference persists in `localStorage` across reloads and EN/AR switches.
- He is never on screen together with the big painted figure (decisions §3): he fades away while it shows (in practice the whole Home page) and returns on inner pages. The header snow/ambient switch never moves him.
- Never mirrors illustrations for RTL (`dir="ltr"` sprite box; flips horizontally only while physically moving left). Steps aside on overlapping keyboard focus. Hidden completely in `@media print`.

### User Story 4 - Dashboard-driven tour & reaction copy (Priority: P2)

All tour greeting text, route hints, three intent branches, CTAs, and physics reaction lines (`nightHint`, `askTeaser`, `throwAngry`, `dustOff`) live in Payload CMS global `companion-tour` (`src/globals/CompanionTour.ts`) with bilingual EN + Egyptian Arabic fields, D1 migration, starter seed, and `revalidateTag('companion-tour')`.
