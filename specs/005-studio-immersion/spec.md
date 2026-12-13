# Feature Specification: Studio Immersion — the Whole Site Becomes the Room

**Feature Branch**: `005-studio-immersion`

**Created**: 2026-12-12

**Status**: Draft

**Input**: User description: "Feature 005 — Studio Immersion: turn the whole site into the inside of Adham's illustrated studio. Full-page continuous room (walls, floor, window, door) as the page background with sections living inside the room on furniture; blueberry blue becomes the primary accent color replacing lens teal (locked-decision change, WCAG AA verified); comprehensive motion layer (living navbar with micro-interactions and scroll state, scroll-driven entrances and room parallax, page transitions + first-visit intro, continuous ambient room life like the breathing lamp working across Daylight/Lamp-on moods, all gated behind prefers-reduced-motion static fallback and perf budgets); coffee footer Easter egg ("Made with lots of coffee" bilingual + coffee icon) with a reserved mascot anchor for a future drinking animation. Decisions from the 2026-12-12 grill session with Adham."

**Decision provenance**: Every scope decision below comes from the recorded grill session with Adham on 2026-12-12 (priority: both tracks in parallel in separate worktrees; dummy preview data: separate chore, already done; blueberry: PRIMARY accent replacing lens teal; immersion: full "inside the room" experience; motion: all four categories; coffee footer now, mascot later; process: full spec-kit feature). Changing the palette and the page-shell art direction amends locked decisions in `docs/rnd/00-decisions.md` and MUST be recorded there in the same change (constitution: Technology & Platform Constraints).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The whole page is the inside of the studio (Priority: P1)

A visitor arrives on any public page (Home, Work, case study, Services, About, FAQ, Resume, Privacy, Contact) and, instead of a hero card plus plain background, the entire page background IS Adham's studio: walls that continue behind the content, a floor line, the window, a door, shelves — and every content section sits inside the room (on furniture, against walls, framed by the existing section props). Scrolling reads as moving through one continuous room, in English LTR and Egyptian Arabic RTL (illustrations never mirrored).

**Why this priority**: This is the single change Adham asked for most emphatically ("عايز أحس إني جوه مكتبي"); it converts the site from "a box with a desk drawing" into the product's core differentiator for both hiring teams and freelance clients.

**Independent Test**: Open Home and two inner pages in both locales; scroll full length; verify the room background is continuous, no plain gaps, sections visually anchored in the room, zero horizontal overflow, and print output stays clean.

**Acceptance Scenarios**:

1. **Given** the Home page on desktop, **When** the visitor scrolls from top to footer, **Then** wall, floor, window, door and furniture layers read as one continuous room with no visible "background" edges or plain gaps, and each section (hero, featured work, services, testimonials, skills, contact, footer) is visually placed inside the room.
2. **Given** the Arabic (RTL) locale, **When** the page renders, **Then** layout direction mirrors but every illustrated layer (window scene, props, room art) keeps its original orientation.
3. **Given** a page whose dashboard content is empty or minimal, **When** it renders, **Then** the room still reads complete and intentional (no broken furniture, no half-painted walls).
4. **Given** a browser print request, **When** printing, **Then** all room backdrops, props and ambient layers are hidden and output is clean black-on-white.

---

### User Story 2 - Blueberry becomes the primary brand color (Priority: P1)

Every primary action, link, key heading accent, badge and interactive border switches from the current "lens teal" to a blueberry blue chosen for WCAG 2.2 AA contrast on both Daylight and Lamp-on moods and across all five season accents. The locked palette decision is amended in `docs/rnd/00-decisions.md` in the same change, with the reason.

**Why this priority**: Adham loves blue and explicitly chose blueberry as the PRIMARY identity color; identity changes must land before (or with) the immersion art so the room is painted once, in final colors.

**Independent Test**: Traverse all pages × both locales × both moods × sample seasons; verify the primary accent is consistently blueberry, contrast checks pass, and no teal remains as a primary accent (teal may survive only where re-cast as a room-art paint tone, not as the interactive accent).

**Acceptance Scenarios**:

1. **Given** any interactive element (button, link, focus ring, active nav state), **When** rendered in Daylight or Lamp-on, **Then** its primary accent is the blueberry tone and text-on-accent contrast is ≥ 4.5:1 (normal text) / ≥ 3:1 (large text and UI borders).
2. **Given** the five season presets, **When** each is active, **Then** the seasonal highlight still reads clearly against the blueberry primary without clashing, and the season badge stays legible.
3. **Given** the dashboard theme preview artifact (`docs/design/theme-preview.html`), **When** the palette changes, **Then** the preview is regenerated/updated to show the approved blueberry Daylight/Lamp-on pair.

---

### User Story 3 - The site feels alive: motion everywhere, respectfully (Priority: P2)

Visitors get a living site: the navbar responds (hover micro-interactions, a scrolled/compact state, an active-page indicator), sections enter with scroll-driven reveals, the room itself parallaxes gently while scrolling, page-to-page navigation has a smooth transition, a first-visit intro opens the studio, and continuous ambient life (the lamp "breathing", plant sway, richer seasonal particles) runs in both Daylight and Lamp-on. Visitors with reduced-motion, save-data, or low-power profiles get the same design as calm static frames with instant transitions, and every long-running animation honors the existing ambient pause control.

**Why this priority**: "الموقع عايش" is the emotional goal Adham stated for impressing both companies and clients — but it builds on top of the room and palette, so it lands second.

**Independent Test**: Interact with the navbar, scroll each page, navigate between pages, and idle on Home for 60s in both moods; then repeat the whole pass with OS reduced-motion enabled and verify zero continuous animation, full usability, and identical content.

**Acceptance Scenarios**:

1. **Given** the navbar, **When** the visitor hovers/focuses items or scrolls down then up, **Then** hover states, the scrolled state and the active-page indicator respond within perceptible-but-calm timing, keyboard focus remains visible, and targets stay ≥ 44×44px.
2. **Given** a scrolled page, **When** sections enter the viewport, **Then** they reveal with subtle motion (no layout shift: CLS ≤ 0.1) and decorative room layers move at a different, gentle rate (parallax).
3. **Given** navigation between two pages, **When** the transition plays, **Then** it is smooth in both locales and never delays content availability beyond existing budgets (LCP ≤ 2.5 s p75 mobile).
4. **Given** a first visit (no stored preference), **When** the Home page opens, **Then** a short studio intro plays once, is skippable, never blocks the headline from being the first-paint element, and never replays on subsequent visits.
5. **Given** `prefers-reduced-motion` (or save-data/low-power), **When** any page loads, **Then** all non-essential motion is absent, transitions are instant, ambient life is static, and the ambient pause control reflects a suppressed/hidden state.
6. **Given** the ambient-effects pause control, **When** paused, **Then** continuous room life stops immediately (0 active animation updates) and the preference persists across reloads in both locales.

---

### User Story 4 - The coffee footer Easter egg (Priority: P3)

At the very bottom of every page, a small bilingual signature — "Made with lots of coffee / صُنع بالكثير من القهوة" — with a coffee icon. It is a reserved anchor: a documented, stable target that the future mascot feature will bind a "holds a cup and drinks" animation to, without this feature building any mascot.

**Why this priority**: A small, self-contained delight that must be planned now (footer layout) but delivers fully only when the mascot arrives.

**Independent Test**: Scroll to the footer in both locales; verify the bilingual line + icon render accessibly; verify a stable anchor exists for the future interaction and is inert in this feature.

**Acceptance Scenarios**:

1. **Given** any page footer, **When** rendered, **Then** the coffee signature shows in the page locale with the coffee icon, meets contrast minimums, and is decorative-only to assistive tech where appropriate (the text remains real, localized text).
2. **Given** the future mascot feature, **When** it binds the drinking animation, **Then** it needs no footer markup/layout change in this feature's output (anchor contract documented in the plan).

---

### Edge Cases

- What happens when JavaScript never loads (scripts disabled)? The full room, palette, all content and links render statically; nothing depends on motion layers; no empty frames.
- What happens when the visitor's device reports reduced motion, save-data, or low power? Static room + instant transitions; the ambient control hides or shows a suppressed state; zero continuous animation updates.
- What happens on very short pages (Privacy, an empty collection) or very long pages (Resume, a long case study)? The room must adapt (extend/repeat wall and floor gracefully) without seams, awkward crops, or overflow at any width from 320px to 1920px.
- What happens in RTL? Only layout/narrative mirror; illustrations stay unmirrored.
- What happens during the Lamp-on mood at night? Room shading changes mood gracefully (no inverted colors) and the lamp's ambient life remains subtle and legible.
- What happens when the visitor pauses ambient effects or hides future decorative layers? Content stays fully readable and the room remains composed.
- What happens at print? All room art, props, ambient overlays and motion are hidden (clean black-on-white).
- What happens when the seasonal highlight and blueberry primary coexist in all 5 seasons × 2 moods × 2 locales (20 combinations)? Contrast minimums hold in every combination.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every public page MUST present the studio room as a continuous full-page scene (walls, floor, window, door, furniture) behind and around its content, replacing the current "hero card on plain background" composition, with each content section visually anchored inside the room through the existing section prop system.
- **FR-002**: The room MUST remain purely decorative: never intercept pointer events, never obscure or delay text, links, focus indicators or interactive elements, and MUST be exposed as decorative to assistive technology.
- **FR-003**: With scripts disabled, slow images, or failed decorative layers, every page MUST remain fully readable, navigable and indexable; the headline must remain the primary first-paint element (no waiting on room art).
- **FR-004**: Across EN (LTR) and AR (RTL), reading flow MUST adapt naturally while NO illustrated layer is mirrored horizontally.
- **FR-005**: The room MUST adapt its length to any page height (short or very long) without visual seams, and MUST maintain zero horizontal overflow and zero element overlap from 320px to 1920px viewport width, desktop and mobile layouts included.
- **FR-006**: The blueberry tone MUST become the single primary interactive accent (buttons, links, badges, active states, focus rings, key highlights) across the whole site, in both Daylight and Lamp-on moods.
- **FR-007**: Every text/link/button/icon combination over or on the blueberry primary, across all 5 seasons × 2 moods × 2 locales, MUST satisfy WCAG 2.2 AA (≥ 4.5:1 normal text, ≥ 3:1 large text and active UI borders), verified by automated contrast checks with 0 failures.
- **FR-008**: The palette amendment (blueberry primary replacing lens teal, and the immersive room art direction) MUST be recorded in `docs/rnd/00-decisions.md` in the same change, with reason and updated swatch values.
- **FR-009**: The dashboard-selected season MUST continue to coordinate its four layers (highlight accent, window scenery, desk/room accents, particles) inside the new room and new palette without code changes or redeploys, within one minute of a dashboard save.
- **FR-010**: The navbar MUST provide hover/focus micro-interactions, a scrolled/compact state, and an active-page indicator, all keyboard-operable with visible focus and ≥ 44×44px touch targets, in both locales.
- **FR-011**: Content sections MUST reveal on scroll with subtle motion that causes zero layout shift, and decorative room layers MAY move at a gentle differential rate (parallax); reveals and parallax MUST be off under reduced-motion.
- **FR-012**: Page-to-page navigation MUST include a smooth transition that never delays content availability beyond the performance budgets, plus a first-visit-only, skippable studio intro that never replays after the first visit and never precedes the headline in first paint.
- **FR-013**: Continuous ambient room life (e.g., a lamp glow that breathes across both moods, gentle plant sway, seasonal particles) MUST be offered by default, remain subtle, pause when the tab is hidden or the area leaves view, and stop completely (0 active updates) when the visitor pauses ambient effects or the device reports reduced motion/save-data/low power.
- **FR-014**: Every page footer MUST show the bilingual coffee signature ("Made with lots of coffee" / "صُنع بالكثير من القهوة") with a coffee icon, real localized text, AA contrast, and a documented stable anchor contract for the future mascot drinking animation; no mascot behavior is built in this feature.
- **FR-015**: Print styles MUST hide all room backdrops, props, ambient overlays and motion, keeping clean black-on-white output (especially the Resume page).
- **FR-016**: All motion work MUST respect the constitutional performance budgets: p75 mobile LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1; decorative/motion layers MUST stay off the critical path (loaded after LCP/idle); a single shared animation loop that pauses when hidden.
- **FR-017**: All new user-facing strings (coffee signature, any motion-related labels) MUST exist in both locales with parity, and no hardcoded visitor-facing content may be introduced (dashboard-driven content remains untouched by this feature).

### Key Entities

- **Studio Room Scene**: The layered, decorative full-page room environment (wall, floor, window, door, furniture bands) that replaces the plain page background, adapting to page length, mood, season and locale direction.
- **Blueberry Primary Accent**: The new locked primary brand tone (with its Daylight and Lamp-on calibrated values) used for interactive emphasis site-wide, recorded as a palette decision amendment.
- **Motion Layer**: The coordinated set of navbar micro-interactions, scroll reveals, room parallax, page transitions, first-visit intro, and continuous ambient room life — one system with one reduced-motion/static fallback path.
- **Coffee Footer Signature**: The bilingual footer line + icon plus its reserved anchor contract for the future mascot "drinking coffee" interaction.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a moderated skim, a first-time visitor on mobile or desktop identifies within 30–60 s that the whole site is "inside Adham's studio" and can name the primary action — with no comprehension loss versus the current site in either locale.
- **SC-002**: Automated contrast verification across all 5 seasons × 2 moods × 2 locales records 0 WCAG 2.2 AA text/UI failures on the blueberry primary.
- **SC-003**: Automated accessibility scans (axe) across the affected pages in EN/AR, both moods, record 0 serious or critical violations; keyboard-only users can traverse navbar, sections, footer and the ambient control.
- **SC-004**: Playwright layout checks across 320–1920px in both locales record 0 horizontal overflow and 0 overlapping elements between room layers, content, and header controls.
- **SC-005**: With reduced motion, save-data or the ambient pause active, instrumentation records 0 active animation updates; with motion active, Core Web Vitals stay within budgets (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 at p75 mobile) and the added decorative payload stays within a stated byte budget agreed in the plan.
- **SC-006**: The first-visit intro plays exactly once per visitor (persisted), is skippable, and never delays the headline beyond budget; page transitions never delay content availability beyond the same budgets.
- **SC-007**: `docs/rnd/00-decisions.md` and the theme preview reflect the blueberry primary and the room art direction at review time, with the amendment reason recorded.

## Assumptions

- The current cel-shaded vector art style continues as the base; richer hand-drawn art from the planned illustration pipeline swaps into the same slots later without structural change (same assumption as Feature 003).
- Blueberry is a blue tone family chosen for AA-compliance on both moods; exact hex values are selected and verified during planning (with the theme-preview artifact updated), not in this spec.
- No new paid services; all motion runs on the existing stack (GSAP + CSS) within free limits.
- The mascot, its rig, and its interactions stay OUT of this feature (only the coffee anchor contract is prepared); the mascot feature follows separately per `docs/rnd/00-decisions.md` v1 plan.
- The existing section props, season infrastructure, ambient pause control, and dashboard-driven content model are reused as-is; no content schema changes.
- Dummy DEMO content currently seeding the preview deploy is unrelated to this feature and removable at any time via its own chore script.
