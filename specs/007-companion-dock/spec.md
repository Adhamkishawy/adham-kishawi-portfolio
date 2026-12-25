# Feature Specification: Living Painted Companion & Branching Tour

**Feature Branch**: `007-companion-dock`

**Created**: 2026-12-18

**Status**: Implemented (approved via `/grill-me` on 2026-12-18), amended 2026-12-25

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

## Requirements

- **FR-001:** The companion MUST load after the page has loaded and gone idle, and never be needed to read or use the page.
- **FR-002:** He MUST never be on screen together with the big painted figure.
- **FR-003:** From 640 px with motion allowed he moves (walk, sit, jump, react). Below 640 px, under reduced motion and with save-data he MUST be a still in the corner.
- **FR-004:** Clicking him, or pressing Enter on him, MUST open the tour. Escape, Close and a page change close it and return the focus.
- **FR-005:** The tour MUST offer three branches (hiring, a project, just looking), with every line editable in both languages in the dashboard.
- **FR-006:** A corner button MUST show or hide him on every page. The choice survives reloads and language changes.
- **FR-007 (2026-12-25):** Below 1280 px he MUST step aside while text or a control is under him. The corner button then calls him over, and he stays until the visitor scrolls on. He never steps aside while his dialog is open, while he is dragged or while he holds the focus.
- **FR-008:** He MUST be hidden in print and never mirrored in Arabic.

## Success criteria

- **SC-001:** `tests/e2e/us10-companion-dock.spec.ts` passes in English, Arabic, on a 360 px phone and with reduced motion.
- **SC-002:** The open tour has no serious accessibility findings, by day and by night.
- **SC-003:** The first sprite set stays under 200 KB in total.
- **SC-004:** On a phone, no page text stays covered by him for more than a second after scrolling stops.

## Edge cases

- Art that fails to load: he does not appear, and the page is unaffected.
- Dropped outside the window, or the window is resized: he lands back inside it.
- Private browsing without storage: the show/hide choice lasts for the visit only.
