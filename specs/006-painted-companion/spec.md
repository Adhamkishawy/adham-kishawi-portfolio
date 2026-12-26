# Feature Specification: Painted Companion — Adham Through the Day

**Feature Branch**: `006-painted-companion`

**Created**: 2026-12-17

**Status**: Implemented, amended 2026-12-25 (see Amendments)

**Input**: User description: "Feature 006 'Painted companion': re-scope the old mascot runtime after the owner's 2026-12-16/17 decisions (chibi retired; elegant, mature tone; painted cut-outs only). Adham's painted figure lives inside the studio painting of feature 005 with one painted pose per station that cross-dissolves as the camera travels — a time-lapse of one working day. Subtle breathing only; static poses for mobile vignettes, reduced motion and no-JS; decorative, never mirrored, hidden in print; pose art from a manual art milestone with a fallback to today's behaviour."

**Supersedes**: the procedural-canvas chibi mascot of branch `006-mascot-runtime` (reverted from master on 2026-12-15). Its perch overlay, rig and canvas renderer are not carried forward.

**Decision provenance**: owner decisions of 2026-12-16 (chibi retired; "elegant, not childish": no bouncing, no cursor-following eyes, no cartoon moves) and 2026-12-17 (queue unfrozen; continue 006 after 005); `docs/rnd/00-decisions.md` §3 (mascot: Concept C outfit, day/night reactions, accessibility), `docs/rnd/05-studio-day-direction.md` (one painted room, stations, art pipeline outside Spec Kit), `specs/005-studio-immersion/spec.md` Amendment A (stations, light plates, night shift, story vs decoration motion gates), constitution Principles I, II, V, VI, VII.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Adham moves through his day as I scroll (Priority: P1)

A desktop visitor scrolls the Home page. The camera of the painted studio travels from the desk to the monitor, the bookshelf, the cork board, the framed work and the door while the light turns from morning to dusk. At each station Adham is already there, doing what that station is about: standing with his coffee at the desk, reading a tablet by the monitor, reading a book at the bookshelf, pinning a card to the board, looking at the framed work with his hands in his pockets, and leaving through the door with his bag at the end of the day. Between stations one pose dissolves calmly into the next, like a time-lapse of a single working day. He is lit by the same light as the room, so at dusk and in the visitor's night theme the lamp warms him.

**Why this priority**: this is the whole feature — the companion that makes the studio feel inhabited, in the mature tone the owner asked for, and the answer to "the figure that moves through the site".

**Independent Test**: on a desktop browser with motion allowed, scroll Home from top to footer in English and in Arabic, by day and in the night theme, and confirm at each station that the matching pose is shown, that only one pose is fully visible at a time, that changes are dissolves (no jumps, no sliding, no bouncing), and that content stays readable and clickable throughout.

**Acceptance Scenarios**:

1. **Given** a desktop visitor at the top of Home, **When** the page loads, **Then** Adham stands with his mug at the desk exactly as in feature 005 and nothing about the first view is slower or different.
2. **Given** the visitor scrolls to a station, **When** that station's view settles, **Then** the pose for that station is fully visible in its place in the room and every other pose is invisible.
3. **Given** the visitor scrolls between two stations, **When** the camera is between them, **Then** the outgoing pose fades out while the incoming pose fades in, with no frame where both read as two separate people standing at full strength.
4. **Given** the night theme (lamp on), **When** any pose is shown, **Then** it carries the same lamp-side warmth and far-side shade as the hero figure does today.
5. **Given** the Arabic page, **When** the visitor scrolls, **Then** the room and every pose look exactly the same as in English (the art is never mirrored); only the page layout follows the reading direction.
6. **Given** the visitor scrolls back up, **When** the camera returns to an earlier station, **Then** that station's pose returns the same way (the sequence is reversible).

---

### User Story 2 - Calm, honest fallbacks everywhere else (Priority: P1)

A visitor on a phone, a visitor who prefers reduced motion or saves data, and a visitor without JavaScript all still meet Adham at each station, but as a still picture: each station's vignette shows the pose that belongs there, with no dissolve and no breathing. Printing a page never prints him.

**Why this priority**: Principles I, V and VI — the site is complete without motion, and low-end or motion-sensitive visitors get a static, complete picture.

**Independent Test**: open Home on a 390 px phone, with reduced motion emulated, and with JavaScript disabled; check each station vignette shows its own pose statically; print-preview Home and see no figure.

**Acceptance Scenarios**:

1. **Given** a phone-sized screen, **When** the visitor scrolls past a station vignette, **Then** that vignette shows the station's pose, still, framed inside the vignette and never covering text or buttons.
2. **Given** reduced motion or save-data, **When** any page renders, **Then** every pose is static, nothing breathes, and no pose changes over time.
3. **Given** JavaScript is off, **When** Home renders, **Then** each station still shows its pose.
4. **Given** a print preview of any page, **When** the page prints, **Then** no part of the figure appears.

---

### User Story 3 - I can let Adham rest (Priority: P2)

> **Amended 2026-12-25 (Adham).** The "Ambient motion" switch stills decoration only: snow and his
> breathing. He keeps his station poses while the camera travels, and he never disappears because of
> the switch (before, hiding him also made the small companion of feature 007 step in). This replaces
> scenarios 1 and 3 below and FR-006 where they say that poses stop.

A visitor who finds the moving figure distracting switches off the existing "Ambient motion" control in the header. Adham then rests: he stops breathing, stops changing poses, and the room behaves as it did before this feature (the hero pose at the desk that fades out as the camera moves on). The choice is remembered on later visits and across languages. Switching it on again brings him back.

**Why this priority**: Principle I requires a persistent hide/rest choice for the mascot; reusing the existing, already-persisted decoration control keeps the header uncluttered.

**Independent Test**: switch "Ambient motion" off, scroll Home, reload, switch language; confirm no pose changes or breathing anywhere; switch it on and confirm poses return.

**Acceptance Scenarios**:

1. **Given** "Ambient motion" is off, **When** the visitor scrolls Home, **Then** only the hero pose is used and it fades out as the camera leaves the desk, as in feature 005.
2. **Given** the visitor switched it off, **When** they reload or switch language, **Then** Adham is still resting.
3. **Given** the visitor switches it back on, **When** they scroll, **Then** the station poses return without a reload.

---

### User Story 4 - Subtle life, never cartoon (Priority: P3)

While a pose is in view and motion is allowed, Adham breathes very slowly — a movement so small that it reads as life, not animation. He never bounces, waves, follows the cursor with his eyes or reacts like a cartoon character.

**Why this priority**: adds presence at almost no cost; strictly secondary to the poses.

**Independent Test**: watch a settled station for 20 seconds with motion allowed; the breathing is visible only on close attention, has a cycle of several seconds, and stops when the tab is hidden, with "Ambient motion" off, or under reduced motion.

**Acceptance Scenarios**:

1. **Given** a settled station with motion allowed, **When** the visitor watches, **Then** the figure's chest rises and falls in a slow cycle of 5–7 seconds with a movement no larger than about 1% of his height.
2. **Given** the tab is hidden, "Ambient motion" is off, or reduced motion is set, **When** the figure is visible, **Then** no breathing runs.

---

### Edge Cases

- **A pose's art has not landed yet**: that station falls back to the feature-005 behaviour (the hero pose fading out); no empty space, broken image or placeholder ever shows.
- **A pose image fails to load**: same fallback as a missing pose; the room and content are unaffected.
- **Home has fewer stations** (for example no featured work, no skills or no services in the dashboard): only the stations that exist get their poses, in room order; poses never appear for stations that are not on the page.
- **Fast scrolling or jumping** (anchor links, End key, back button restoring scroll): the pose shown always matches the camera position; no pose lingers from an earlier position.
- **Theme or language switch while a pose is shown**: the pose keeps its place; only the light changes with the theme.
- **Hero hand-off** (the first scroll from the hero into the stage): the desk pose stays continuous between the hero picture and the stage picture — no double figure and no jump.
- **Very wide or very short screens**: poses keep their place on the room's floor at every camera framing the stage uses; they never float above the floor or get cut by the page.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The studio painting MUST show Adham in one pose per station: desk — standing with a mug (existing hero pose); monitor — reading a tablet; bookshelf — reading a book; cork board — pinning a card; framed work — hands in pockets, looking at the frames; door — leaving with a bag.
- **FR-002**: Each pose MUST have a fixed place in the room, expressed relative to the painting, standing on the room's floor, at the same body scale as the hero pose.
- **FR-003**: On desktop with story motion allowed, the visible pose MUST follow the camera: the pose of the station in view at full strength, others invisible, with a calm cross-dissolve between the two neighbouring stations' poses while the camera travels between them. The sequence MUST be reversible with scroll direction.
- **FR-004**: Poses MUST receive the room's light the same way the hero figure does: the current time-of-day plate and, in the night theme or at the lamp-lit end of the day, the lamp-side warmth and far-side shade.
- **FR-005**: On narrow screens, under reduced motion or save-data, and without JavaScript, each station's vignette MUST show that station's pose statically; no dissolve, no breathing, no change over time.
- **FR-006**: With the "Ambient motion" control off, the companion MUST rest: no breathing, no pose changes; the room MUST behave exactly as in feature 005 (hero pose only). The choice MUST persist across reloads and both languages, and switching it on MUST restore the poses without a reload.
- **FR-007**: While a pose is in view with motion allowed and "Ambient motion" on, the figure MAY breathe: a slow cycle of 5–7 seconds, amplitude no more than about 1% of the figure's height, anchored at the feet. It MUST stop when the tab is hidden.
- **FR-008**: The figure MUST NOT bounce, wave, point, follow the cursor, blink in a cartoon way or show any motion other than the dissolve and the breathing.
- **FR-009**: The figure MUST be decorative to assistive technology (not announced, not focusable), MUST never cover or intercept text, links, buttons or form fields, and MUST be absent from printed pages.
- **FR-010**: The art MUST never be mirrored in either language; pose positions are tied to the painting, not to the reading direction.
- **FR-011**: Pose images MUST NOT be on the critical path of the first view: only the hero pose may load with the page; the other poses MUST load later (after the first view is complete, or as their station approaches) and MUST not cause layout shift.
- **FR-012**: When a pose's art is missing or fails to load, that station MUST fall back to the feature-005 behaviour with no visible gap or broken image.
- **FR-013**: During the hero hand-off the desk pose MUST remain a single, continuous figure between the hero picture and the stage picture.
- **FR-014**: Every pose image MUST be credited (tool, date, references, owner consent for likeness) alongside the existing studio credits, and no private reference photo may be published.

### Key Entities

- **Station pose**: the painted figure for one station — which station it belongs to, its image, its place and size in the painting, and whether its art is available.
- **Companion rest preference**: the visitor's existing, persisted "Ambient motion" choice, now also deciding whether the companion rests.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At each of the six stations, the pose shown matches the station in 100% of checks across English and Arabic, day and night, on desktop.
- **SC-002**: The first view of Home is no slower than before the feature: the largest content paint and the amount of data loaded before it stay within 5% of the feature-005 baseline, and layout shift caused by the figure is 0.
- **SC-003**: Pose images other than the hero's add no more than 300 KB in total to a full Home visit on desktop, and none of them load before the first view is complete.
- **SC-004**: On a 390 px phone, with reduced motion and with JavaScript off, every station vignette shows its pose and nothing changes over 10 seconds of watching.
- **SC-005**: With "Ambient motion" off, zero pose changes and zero breathing are observed while scrolling the whole Home page, and the choice survives a reload and a language switch.
- **SC-006**: Automated accessibility checks report zero serious or critical issues on Home in both languages and both themes, and the figure is never reached by keyboard focus.
- **SC-007**: In an owner review, the figure reads as calm and mature at every station (no cartoon motion), judged against the tone rule.

## Assumptions

- Pose art is produced outside Spec Kit as a manual art milestone (`art/006-poses/`, generated with Antigravity's image tool from the approved hero figure and the owner's consented likeness references), cut out like the hero figure, and placed by eye on the plates. The owner consented on 2026-12-16 to his reference photos being used for his painted figure.
- The day keeps the same outfit at every station (sunglasses clipped to the jacket); the night theme changes only the light, as in feature 005.
- The door pose ("leaving") replaces the end-of-day figure; no separate night pose is drawn.
- A walking animation between stations is out of scope (it needs a consistent frame-by-frame art set the current tools cannot produce); it may come later as its own art milestone.
- The floating mobile dock, the guided tour and speech bubbles belong to feature 007; audio to 008; "Ask me" to 009.
- No dashboard fields are added: the poses are part of the studio art, not content (Principle III covers visitor-facing text; this feature adds none).
- The existing "Ambient motion" control and its persistence are reused unchanged in look; only what it governs grows.

## Amendments

- **2026-12-25, FR-003:** the half-transparent dissolve between two poses read as a ghost. One whole figure stands in the room at any scroll position, and the change is a short timed swap in the middle of the camera move. He stays in place until the next pose has loaded.
- **2026-12-25, phones:** they run the live room too, seen through each section's window.
- **Known limits:** in the still fallbacks (reduced motion, no JavaScript) a pose that fails to load leaves its floor shadow behind, and the light masks load with the page rather than on scroll. SC-002 is unmeasured until a deploy. SC-007 (Adham's look at the tone) is open.
