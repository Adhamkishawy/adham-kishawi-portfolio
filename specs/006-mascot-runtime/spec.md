# Feature Specification: Mascot Runtime (rig, render, perches)

**Feature Branch**: `feat/006-mascot-runtime`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Feature 006: the code-rigged 2D mascot of Adham as a progressive enhancement on top of the finished studio site — a cut-out skeletal rig drawn on one small canvas overlay, a perch/platform registry that reads the real page, locomotion along the page, and the always-available hide/rest, reduced-motion and focus-avoidance controls. Behaviours, tour, audio and Q&A are later features (007+)."

## Scope

In scope: the runtime foundation only — rig + renderer + animation clock, perch registry, locomotion and basic idle/look/blink/sunglasses/lamp states, the visitor controls (rest/call back, reduced-motion portrait), and the Payload-managed settings it needs. Out of scope (007+): the intent-chip tour and statechart, speech bubbles content, audio/voice, "Ask me", form reactions, seasonal outfits. Final production art is a manual milestone outside spec-kit; this feature ships with replaceable placeholder rig parts and a documented part manifest.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The site stays complete, fast and calm without the mascot (Priority: P1)

A visitor (or a crawler, or a screen-reader user) loads any page. Every piece of content, link and form works exactly as it does today. The mascot never delays the first paint, never covers or steals focus from content, and is invisible to assistive technology.

**Why this priority**: The constitution makes the mascot strictly progressive enhancement; this guards every other story.

**Independent Test**: Load `/en` and `/ar` with the mascot disabled, then enabled; compare Core Web Vitals and run the existing e2e suites unchanged.

**Acceptance Scenarios**:

1. **Given** the mascot is enabled, **When** a page loads, **Then** the mascot appears only after the main content is painted and the browser is idle, and the page's LCP, INP and CLS stay within budget (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1).
2. **Given** a screen-reader or keyboard user, **When** they navigate, **Then** the mascot is not in the reading order, is never focus-trapping, and all existing keyboard flows are unchanged.
3. **Given** scripting fails or the mascot assets cannot load, **When** the page renders, **Then** no error is shown and the page is identical to the mascot-less site.

---

### User Story 2 - Visitor sees Adham's mascot come alive in the studio (Priority: P1)

On a capable device the mascot walks in once per visit, stands on the studio floor line at the edge of the viewport, blinks, looks toward the cursor when idle, wears sunglasses in daylight and takes them off (clipped to the collar, mug in hand) when the lamp is on, following the existing theme switch. It moves along the page as the visitor scrolls, in the scroll direction.

**Why this priority**: This is the visible payoff of the whole mascot concept and unblocks every later behaviour feature.

**Independent Test**: Open the site on desktop, wait for the entrance, scroll, toggle the lamp, and move the cursor; observe each state in EN (LTR) and AR (RTL).

**Acceptance Scenarios**:

1. **Given** a first visit in the session, **When** the page becomes idle, **Then** the mascot walks in from the reading-start side, waves once, and the entrance can be skipped with any input without blocking content.
2. **Given** the mascot is visible, **When** the visitor scrolls, **Then** he walks or jogs along the floor line in the scroll direction and stands still when scrolling stops.
3. **Given** daylight mode, **When** the visitor flips the lamp switch, **Then** the sunglasses come off and are clipped to the collar, a mug appears, a warm rim light is applied and a single yawn plays once per visit; flipping back restores the sunglasses.
4. **Given** the Arabic locale, **When** the page is in RTL, **Then** the entrance side and layout follow the reading direction while the illustration itself is never mirrored.
5. **Given** the mouse is idle on desktop, **When** the cursor moves, **Then** his head and eyes track it smoothly within natural limits.

---

### User Story 3 - Visitor stays in control (Priority: P1)

A visible, labelled control lets the visitor send Adham to rest and call him back; the choice persists across pages and visits. Visitors who prefer reduced motion get a static portrait with crossfades only. The mascot steps out of the way of whatever the visitor is focusing or typing in.

**Why this priority**: Required for accessibility and for trust; it ships with the mascot or the mascot does not ship.

**Independent Test**: Click rest, reload and navigate; enable reduced motion and reload; tab into form fields near the mascot's position.

**Acceptance Scenarios**:

1. **Given** the mascot is active, **When** the visitor activates "Send Adham to rest", **Then** he waves and walks off, a docked "Call Adham" control remains, and the choice persists across pages and reloads.
2. **Given** `prefers-reduced-motion`, **When** the page loads, **Then** only a static corner portrait is shown, state changes are crossfades, and no walking or looping animation plays.
3. **Given** keyboard focus or a text caret lands on an element the mascot overlaps, **When** that happens, **Then** the mascot moves clear so the focused element is fully visible and unobscured.
4. **Given** the tab is hidden or the mascot is fully off-screen, **When** that persists, **Then** the animation loop pauses and resumes without a jump when visible again.

---

### User Story 4 - Mascot knows the page: perch registry (Priority: P2)

Page components can declare places the mascot may stand or point at (project card, shelf, footer). The runtime keeps their positions correct through scrolling, resizing, locale switch and pinned/animated sections, so later features can send him to a perch without any hard-coded coordinates.

**Why this priority**: Foundation for tour/perch behaviours in 007, but not user-visible alone.

**Independent Test**: Inspect the registry while scrolling through pinned sections, resizing the window and switching EN↔AR; each perch reports a position that matches its element.

**Acceptance Scenarios**:

1. **Given** elements marked as perches, **When** the page scrolls, resizes, switches locale or a pinned section engages, **Then** the registry's positions stay aligned with the elements within 2 px at rest.
2. **Given** a perch scrolls out of view, **When** queried, **Then** it is reported unavailable and the mascot never targets it.

---

### User Story 5 - Adham tunes the mascot from the dashboard (Priority: P3)

From the local dashboard, Adham can enable or disable the mascot globally, and choose whether it appears on mobile, with all texts bilingual and nothing hardcoded.

**Why this priority**: Required by "nothing hardcoded", lowest user-visible impact.

**Independent Test**: Toggle the setting in the dashboard, revalidate, and confirm the public site follows.

**Acceptance Scenarios**:

1. **Given** the mascot is disabled in settings, **When** any page loads, **Then** no mascot code is requested or rendered.
2. **Given** mobile display is off, **When** a small-screen visitor loads the site, **Then** only the docked, static avatar (or nothing, per setting) appears and no animation loop runs.

---

### Edge Cases

- Very small or very short viewports: the mascot scales down or hides rather than covering content or controls.
- Very low-power devices (frame time over budget for a sustained period): automatically degrade to the static portrait and remember it for the session.
- Print: the mascot is hidden.
- Window resize or device rotation mid-walk: the figure re-snaps to the floor line without teleporting through content.
- Page transitions (existing view transitions): the mascot persists across navigations without restarting its entrance.
- Locale switch mid-animation: the figure is not mirrored; only side-of-screen preference changes.
- Season/theme set to unknown values: fall back to default look.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The mascot MUST be a progressive enhancement: all content and functions work identically with it absent, disabled, failed, or hidden.
- **FR-002**: The mascot MUST load only after the main content is painted and the browser is idle, and MUST NOT run before then.
- **FR-003**: The mascot MUST be excluded from assistive technology and MUST NOT take, trap or steal keyboard focus.
- **FR-004**: The mascot MUST be a cut-out figure composed of replaceable layered parts driven by code, with at least: walk, idle breathe, blink, head/eye look, wave, sunglasses on/off, mug, yawn and a seated pose.
- **FR-005**: The mascot MUST use one animation loop that pauses when the tab is hidden or the figure is off-screen and uses a per-frame budget under 4 ms of script time.
- **FR-006**: The mascot MUST perform a skippable entrance once per visit and MUST walk along the floor line in the scroll direction while scrolling.
- **FR-007**: The mascot MUST follow the existing day/night theme: sunglasses on in daylight; off, clipped to collar, mug, warm rim light and one yawn per visit in lamp-on mode.
- **FR-008**: The mascot MUST track the cursor with head and eyes on desktop when idle.
- **FR-009**: A visible, labelled control MUST let the visitor send the mascot to rest and call him back, and the choice MUST persist.
- **FR-010**: Under reduced motion the mascot MUST show a static portrait and use crossfades only.
- **FR-011**: The mascot MUST move out of the way of focused or text-editing elements it overlaps.
- **FR-012**: The runtime MUST provide a perch registry fed by declarative markers on page elements, kept accurate across scroll, resize, locale switch and pinned sections.
- **FR-013**: Illustrations MUST never be mirrored in RTL; side-of-screen choices follow reading direction.
- **FR-014**: All visitor-facing labels (rest/call controls, accessible names) MUST exist in both English and Egyptian Arabic.
- **FR-015**: The dashboard MUST expose a global enable switch and a mobile-display setting; no mascot value is hardcoded.
- **FR-016**: The runtime MUST self-degrade to the static portrait when sustained frame time exceeds budget, and MUST fail silently if assets or scripting fail.
- **FR-017**: The mascot MUST be hidden in print.
- **FR-018**: The feature MUST ship with placeholder rig parts and a documented part manifest so final art can be dropped in without code changes.

### Key Entities

- **Rig part**: a named image layer with pivot, parent and draw order; the part manifest lists all required parts.
- **Pose / animation clip**: a named set of part transforms over time (walk, blink, wave, yawn, seated).
- **Perch**: a page-declared standing/pointing location with a kind, a live position and an availability flag.
- **Mascot preferences**: the visitor's persisted rest/active choice and session flags (entrance seen, yawn seen).
- **Mascot settings**: global enable and mobile-display options managed in the dashboard.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With the mascot on, p75 LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1 on `/en` and `/ar`, and the Lighthouse performance score does not drop by more than 2 points versus the mascot-off baseline.
- **SC-002**: Mascot script time stays under 4 ms per frame on the reference mid-range laptop during walking.
- **SC-003**: With the mascot disabled or failed, 100% of existing automated test suites pass unchanged.
- **SC-004**: 100% of visitors with reduced-motion enabled see no walking or looping animation.
- **SC-005**: Rest/call is reachable by keyboard in ≤ 2 tab stops from the page start region and the state persists in 100% of reloads.
- **SC-006**: Perch positions match their elements within 2 px at rest in 100% of tested scroll, resize and locale-switch scenarios.
- **SC-007**: An automated accessibility scan reports zero new violations with the mascot active.

## Assumptions

- Final mascot art is a manual milestone outside spec-kit; this feature uses placeholders matching the locked base design `concepts/concept-c-mascot-pop.png` and the part manifest.
- The theme switch, locale routing, view transitions and the studio floor line from feature 005 already exist and are reused.
- Behaviours, tour, speech bubbles, audio, forms reactions and Q&A are delivered in 007–010 and consume the perch registry and states built here.
- Deployment follows the existing manual GitHub Actions flow and is only done with Adham's approval.
