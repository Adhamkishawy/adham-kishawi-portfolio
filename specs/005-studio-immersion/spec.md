# Feature Specification: Studio Immersion — the Whole Site Becomes the Room

**Feature Branch**: `005-studio-immersion`

**Created**: 2026-12-12

**Status**: Implemented — amended 2026-12-16/17 (Amendment A: "A Day in the Studio", see below)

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

### Amendment A — "A Day in the Studio" (2026-12-16/17, Adham)

Adham made "A Day in the Studio" ([docs/rnd/05-studio-day-direction.md](../../docs/rnd/05-studio-day-direction.md)) the completion bar of this feature: 005 is not done until the studio reaches an Awwwards-level quality bar. Tone rule (direction §4b): elegant and mature, never childish. The build/art contract is [studio-day.md](studio-day.md). Content decisions: no testimonials section, no education section, real portrait, Craft Crew named in experience.

### User Story 5 - Scroll is the clock: a camera through one painted room (Priority: P1)

A visitor scrolls the Home page and travels through one wide painted studio room: each content section is a station (monitor = featured work, bookshelf = skills, cork board = services + process, picture frames = experience, door = contact). The light moves from morning to night as they scroll and the desk lamp switches on by itself at the door. In the Lamp-on theme the whole film is a night shift.

**Independent Test**: On desktop with motion allowed, scroll the Home page in EN and AR and confirm the camera travels one way (left to right through the room), each section sits on its own readable surface, the light changes with scroll, and in Lamp-on the room is night from top to bottom.

**Acceptance Scenarios**:

1. **Given** a desktop visitor (≥ 1024 px, fine pointer, motion allowed), **When** they scroll, **Then** a calm camera (no overshoot) moves between stations in room order and every section's text stays on an opaque surface (axe clean at every station, day and night).
2. **Given** a phone, reduced motion, save-data or no JavaScript, **When** the page renders, **Then** each station shows a static framed vignette of its own moment of the day and no smooth-scroll engine or scrub runs.
3. **Given** Arabic, **When** the stations render, **Then** the painting is never mirrored.

### User Story 6 - "The studio wakes up": a hero worth opening the site for (Priority: P1)

The first viewport is the opening shot of that film: the painted room fills the screen with Adham's mature painted figure standing in it and a display-scale headline. In Daylight the room opens at night and dawn comes in (the lamp fades, a sun beam crosses the wall); in Lamp-on the room falls into night and the lamp blooms. Scrolling continues the same shot into the first station.

**Independent Test**: Load `/en` and `/ar` in Daylight and Lamp-on on desktop and phone; confirm the intro plays once per load, the headline, navigation and CTAs are usable at once, the room art differs by theme, and scrolling hands off into the stations without a seam.

**Acceptance Scenarios**:

1. **Given** any visitor, **When** the page first paints, **Then** the painted room (not the text) is the LCP element and loads within the LCP budget, and the hero is a complete static frame before any script runs.
2. **Given** reduced motion, save-data or no JavaScript, **When** the hero renders, **Then** it shows the final frame at once (morning in Daylight, night in Lamp-on) with zero running animations.
3. **Given** the visitor's theme is Lamp-on, **When** the hero and stations render, **Then** the room is shown at night (night plate, lamp on) — never the daylight painting.

### User Story 7 - My bookshelf (Priority: P2)

On the About page, a visitor finds a large, elegant bookshelf of the Arabic literature Adham reads (Ahmed Khaled Tawfik and Dr. Mohamed Taha first). Each spine can be pulled from the shelf to see title, author and year. No opinions or reviews are shown — the shelf is part of his love of reading. The owner manages the books from the dashboard.

**Independent Test**: Open `/ar/about` and `/en/about`, operate the shelf by mouse and keyboard (arrows follow reading direction, Enter opens, Escape closes and returns focus), and add/remove a book in the local dashboard.

**Acceptance Scenarios**:

1. **Given** published books, **When** the About page renders, **Then** the shelf shows every published book as an accessible button and omits the section when none exist.
2. **Given** reduced motion, **When** a spine is focused or opened, **Then** nothing moves and the open state is shown by a ring.

### User Story 8 - The selling essentials on Home (Priority: P2)

A business visitor finds what strong freelance portfolios show: a short experience timeline (frames station), "How we'll work" process steps (board station), optional starting prices (off until the owner enables them), Adham's local time in Cairo, "All work (N)", and a one-click copy of his email.

**Independent Test**: Load Home in EN/AR, confirm each piece renders from dashboard content (or is omitted when empty), toggle "show service prices" in the local dashboard and confirm prices appear only when on.

**Acceptance Scenarios**:

1. **Given** the price toggle is off (default), **When** services render, **Then** no starting price is shown anywhere, even if one is filled in.
2. **Given** the Clipboard API is unavailable, **When** the visitor activates copy email, **Then** the action falls back gracefully and a polite status is announced when copying succeeds.

### User Story 9 - The snow switch pauses decoration, not the story (Priority: P2)

A visitor who pauses ambient effects (the header's weather/snow control) still gets the site's storytelling motion: section reveals, the About comic's 3D camera, the studio-day camera, smooth scroll and page transitions. Only decoration (snow, frost, room-life loops) stops. Reduced motion and save-data still stop everything.

**Independent Test**: Pause ambient effects, navigate and scroll; confirm snow/loops stop while reveals, transitions, the comic and the stage keep running; then enable OS reduced motion and confirm everything is static.

**Acceptance Scenarios**:

1. **Given** ambient effects are paused, **When** the visitor navigates and scrolls, **Then** story motion runs and decoration does not.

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
- **FR-012**: Page-to-page navigation MUST include a smooth transition that never delays content availability beyond the performance budgets. *(Amended 2026-12-16: the first-visit studio intro veil is retired; the composed hero intro of FR-024 replaces it.)*
- **FR-013**: Continuous ambient room life (e.g., a lamp glow that breathes across both moods, gentle plant sway, seasonal particles) MUST be offered by default, remain subtle, pause when the tab is hidden or the area leaves view, and stop completely (0 active updates) when the visitor pauses ambient effects or the device reports reduced motion/save-data/low power. *(Amended 2026-12-17, see FR-028: the ambient pause stops decoration only; story motion stops only for reduced motion/save-data.)*
- **FR-014**: Every page footer MUST show the bilingual coffee signature ("Made with lots of coffee" / "صُنع بالكثير من القهوة") with a coffee icon, real localized text, AA contrast, and a documented stable anchor contract for the future mascot drinking animation; no mascot behavior is built in this feature.
- **FR-015**: Print styles MUST hide all room backdrops, props, ambient overlays and motion, keeping clean black-on-white output (especially the Resume page).
- **FR-016**: All motion work MUST respect the constitutional performance budgets: p75 mobile LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1; decorative/motion layers MUST stay off the critical path (loaded after LCP/idle); a single shared animation loop that pauses when hidden.
- **FR-017**: All new user-facing strings (coffee signature, any motion-related labels) MUST exist in both locales with parity, and no hardcoded visitor-facing content may be introduced (dashboard-driven content remains untouched by this feature).

#### Amendment A requirements (2026-12-16/17)

- **FR-018**: The Home sections after the hero MUST be stations of one wide painted room, ordered to match the room left to right (monitor → shelf → board → frames → door); sections without content are omitted from the camera route.
- **FR-019**: On desktop with motion allowed, the camera MUST move between stations with calm eased glides (no bounce or overshoot), animating only transform/opacity on a single animation loop, paused off-screen.
- **FR-020**: Five aligned light plates (morning, noon, golden, dusk, night) MUST cross-fade with scroll in Daylight; in Lamp-on the stations MUST stay at night with the lamp on throughout.
- **FR-021**: Phones, reduced motion, save-data and no-JS MUST get static framed vignettes per station; no smooth-scroll engine or scrub runs there.
- **FR-022**: Lenis MUST be the only smooth-scroll engine, wired to ScrollTrigger, created only under the story gate with a fine pointer, and destroyed on gate change or unmount.
- **FR-023**: The hero MUST be full-bleed (painted room + Adham's mature painted figure + display-scale headline over a readable scrim), never mirror the art in RTL, and keep text and figure from overlapping at 1024–2560 px in both directions.
- **FR-024**: The hero MUST play a composed intro (≤ ~2.6 s desktop, ≤ 1.4 s mobile) whose room art differs by theme (dawn in Daylight, lamp blooming into night in Lamp-on), never blocking input, and MUST show its final frame immediately under reduced motion, save-data or no JS.
- **FR-025**: Scrolling out of the hero MUST continue the same camera into the first station without a visible seam or an empty band.
- **FR-026**: The About page MUST show a dashboard-driven bookshelf (collection `books`: title, author, year, spine colour, favourite, order, status) with keyboard-operable spines (roving tabindex, reading-direction arrows, Enter/Escape), no cover images and no opinion text.
- **FR-027**: Home MUST show, from dashboard content: an experience timeline at the frames station, process steps at the board station, "All work (N)", a click-to-copy email with a polite status, and Adham's local time in Cairo (hydration-safe, no layout shift); service starting prices MUST be shown only when the settings toggle `showServicePrices` (default off) is on.
- **FR-028**: Motion MUST be split into two gates: the **story gate** (reveals, page transitions, comic and stage cameras, Lenis, header strokes) obeys only reduced motion and save-data; the **decoration gate** (snow, frost, room-life loops, ambient particles) additionally obeys the visitor's ambient pause and tab visibility.
- **FR-029**: Every generated image served by the site MUST be listed with tool, sources and date in `public/studio/CREDITS.md`; plates are served at 3200 px with 1344 px variants for small viewports via `srcset`.

### Key Entities

- **Studio Room Scene**: The layered, decorative full-page room environment (wall, floor, window, door, furniture bands) that replaces the plain page background, adapting to page length, mood, season and locale direction.
- **Blueberry Primary Accent**: The new locked primary brand tone (with its Daylight and Lamp-on calibrated values) used for interactive emphasis site-wide, recorded as a palette decision amendment.
- **Motion Layer**: The coordinated set of navbar micro-interactions, scroll reveals, room parallax, page transitions, first-visit intro, and continuous ambient room life — one system with one reduced-motion/static fallback path.
- **Station**: A Home section anchored to a focal point of the painted room (id, focal x/y, zoom), with a camera pose and a moment of the day.
- **Light Plate**: One lighting state of the wide room painting (morning, noon, golden, dusk, night), all aligned to the same composition.
- **Book**: A dashboard entry on the About bookshelf (title, author, year, spine colour, favourite, order, status).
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

- **SC-008**: Home LCP on the dev server is the hero painting and stays ≤ 2.5 s at 1440×900 and 390×844 in Daylight; the preview deploy is measured with LHCI before release.
- **SC-009**: axe records 0 serious/critical violations at every station, on the bookshelf with a book open, and on the new Home pieces, in EN/AR × Daylight/Lamp-on.
- **SC-010**: With ambient effects paused, story motion still runs (`data-motion-active="true"`), while with reduced motion the hero and stations record 0 running animations.
- **SC-011**: In Lamp-on, every station and the hero show the night plate (automated plate-mix unit tests + visual QA frames).
- **SC-012**: Every station's camera route is strictly left to right through the room (unit-tested focal order).

## Assumptions

- The current cel-shaded vector art style continues as the base; richer hand-drawn art from the planned illustration pipeline swaps into the same slots later without structural change (same assumption as Feature 003).
- Blueberry is a blue tone family chosen for AA-compliance on both moods; exact hex values are selected and verified during planning (with the theme-preview artifact updated), not in this spec.
- No new paid services; all motion runs on the existing stack (GSAP + CSS) within free limits.
- The mascot, its rig, and its interactions stay OUT of this feature (only the coffee anchor contract is prepared); the mascot feature follows separately per `docs/rnd/00-decisions.md` v1 plan.
- The existing section props, season infrastructure, ambient pause control, and dashboard-driven content model are reused as-is. *(Amendment A adds two schema changes: the `books` collection and the `showServicePrices` settings toggle, each with a forward D1 migration that must run on the remote D1 before deploy.)*
- Dummy DEMO content currently seeding the preview deploy is unrelated to this feature and removable at any time via its own chore script.

## Amendment B: split framing (2026-12-25)

Adham asked for a bolder look: "many things look ordinary, not wow". The Home panels covered the painting and the figure, so they are gone.

- **From 1024 px:** the copy sits on calm paper on the inline-start side; the painted room and Adham, whole, hold the other side at every station (`SPLIT_FRAMING` in `src/lib/studio-day.ts`). In Arabic the camera moves to the other side; the art is never mirrored.
- **Below 1024 px:** each section opens with a window onto the room, then the copy. After the last window the camera steps closer, so his face stands above "Get in touch" at the end of the page (`farewellPose`).
- **Live monitor:** the painted screen on his desk shows the cover of the project being read.
- **Featured work:** large prints replace the fan carousel.
- **Inner pages:** each opens on a wall-to-wall crop of the room, and the footer stands on its painted floorboards.
- **Reduced motion, no JavaScript, save-data:** still paintings, up to 21rem high.
- **Known limits (FR-016, SC-005, SC-008):** field performance is measured after a deploy. Local and CI runs use software rendering, which cannot prove it.
