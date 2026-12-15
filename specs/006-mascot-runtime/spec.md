# Feature Specification: Mascot Runtime — Cut-Out Rig, DOM Perches & Progressive Presence

**Feature Branch**: `006-mascot-runtime`

**Created**: 2026-12-15

**Status**: Draft

**Input**: User description: "Feature 006 - Mascot Runtime: custom cut-out skeletal rig on a small canvas, idle-deferred progressive enhancement, DOM perch registry, mobile corner dock, reduced-motion static portrait, hide/rest toggle, day/night and seasonal rig hooks"

**Decision provenance**: Grounded in `.specify/memory/constitution.md` (Principles I–VIII) and locked product/stack decisions in `docs/rnd/00-decisions.md` (§3, §4, §6 spikes #2 & #4, §7), `docs/rnd/01-tech-research.md` (§1.3, §2, §6, §7), and `docs/rnd/03-visual-concept.md` (§4, §6, §8 items 3–5, 13, 20), consuming the contracts established in `specs/005-studio-immersion/contracts/` (`room-dom.md`, `motion-layer.md`, `coffee-footer.md`) and canonical `[data-perch]` identifiers in `src/lib/studio-assets.ts`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Animated Mascot Companion on Desktop Studio Perches (Priority: P1)

A desktop visitor arrives on any public page (in English LTR or Egyptian Arabic RTL). After the headline, text content, and studio room paint and become interactive, a compact cut-out animated character of Adham (matching `concepts/concept-c-mascot-pop.png`: beige zip jacket with epaulettes, white henley, dark brown trousers, black sneakers, silver navigator sunglasses) enters seamlessly without causing layout shift. As the visitor scrolls past registered sections (`hero-stage`, `featured-monitor`, `skills-shelf`, `process-board`, `testimonials-cards`, `timeline-calendar`, `about-photo`, `faq-notebook`, `contact-desk`, `footer-doormat`, and the `data-coffee-anchor` coffee line), the mascot tracks the visible studio perch, runs smooth idle life (breathing, blinking, subtle eye/head cursor tracking, pointing/thinking/coffee-cup poses), and steps aside smoothly whenever keyboard focus lands near him. In Arabic RTL, the layout placement mirrors gracefully (entering from the reading start side / docking on the inline-end edge) while the character artwork and facing rules never distort or mirror text/asymmetric marks.

**Why this priority**: This establishes the live skeletal mascot runtime and DOM perch system — the foundational technical milestone (Spikes #2 and #4) needed before branching tours (`007`) and audio (`008`) can attach.

**Independent Test**: Load Home and Work in EN and AR on desktop; confirm the headline paints first without waiting on mascot assets, inspect that scrolling moves the mascot smoothly to visible registered perches, verify cursor tracking and focus avoidance via keyboard Tab, and confirm zero horizontal overflow, zero content obscuration, and zero console errors.

**Acceptance Scenarios**:

1. **Given** a desktop visitor with motion allowed, **When** a public page loads, **Then** primary content and interactive controls render immediately from the server, and the mascot initializes only after initial load/idle with zero layout shift (CLS = 0 contribution).
2. **Given** visible sections with registered perch markers (`data-perch`), **When** the visitor scrolls down or switches locale/viewport size, **Then** the mascot updates its target perch accurately without per-frame layout thrashing and steps clear of any focused interactive element.
3. **Given** the Arabic RTL locale, **When** pages render and scroll, **Then** perch discovery recalculates cleanly for mirrored layouts and keeps inline-start/end semantics without flipping typography or breaking alignment.

---

### User Story 2 - Visitor Rest/Hide Control & Calm Static Fallbacks (Priority: P1)

Every visitor stays in full control of whether the animated companion appears. A prominent, keyboard-accessible toggle ("Rest Adham" / "Call Adham" in English; "ريّح أدهم" / "نادي أدهم" in Egyptian Arabic) with a touch target of at least 44×44 px lets the visitor send Adham to rest (stopping animation work and collapsing to a minimal rest state) or call him back, persisting the choice across page loads and locale switches. Visitors whose devices prefer reduced motion, save data, or have paused ambient motion via the existing header control automatically see a calm static corner portrait (when not resting) with zero continuous animation updates. Visitors with JavaScript disabled or printing pages never see mascot chrome or broken placeholders.

**Why this priority**: Constitutional Principle I ("Content first, mascot as enhancement") and Principle V ("Accessible by default") require the hide control and static fallbacks to ship alongside the first runtime frame — never bolted on later.

**Independent Test**: Toggle "Rest Adham", reload and navigate across EN/AR pages verifying persisted resting state and 0 animation frames; toggle back to "Call Adham" verifying restoration. Repeat with `prefers-reduced-motion: reduce`, ambient-pause toggle active, print emulation, and JS disabled.

**Acceptance Scenarios**:

1. **Given** any public page, **When** a visitor activates the Rest/Call control via mouse or keyboard (`Enter`/`Space`), **Then** the mascot stops animating immediately when resting (or resumes when called), the accessible button state updates clearly, and the preference survives navigation and reloads in both locales.
2. **Given** `prefers-reduced-motion: reduce`, save-data, or paused ambient motion, **When** the page loads, **Then** no animation loop runs, a calm static portrait appears when the mascot is not rested, and full site usability is unaffected.
3. **Given** JavaScript disabled or a browser print preview, **When** the page renders or prints, **Then** the mascot overlay produces zero visual clutter, no empty frames, and clean printed output.

---

### User Story 3 - Mobile Corner Companion Dock (Priority: P2)

A mobile visitor (`< 1024 px` viewport or coarse pointer device) sees a lightweight, docked corner companion positioned cleanly at the bottom inline-end corner. Unlike desktop, the mobile companion does not platform across DOM content sections, never covers primary calls to action, navigation controls, or form inputs, and discreetly tucks/fades slightly during fast scroll so reading remains uninterrupted.

**Why this priority**: Mobile visitors on narrow screens and data plans need an unobtrusive, distraction-free layout without DOM platforming collisions while preserving brand personality.

**Independent Test**: Open Home, Work, and Contact on a 360×740 mobile viewport in EN and AR; verify compact corner placement at bottom inline-end, 0 px horizontal overflow, zero overlap with CTAs/form submit/footer links, and clean respect for Rest/Call and reduced-motion states.

**Acceptance Scenarios**:

1. **Given** a 360px or tablet portrait viewport, **When** any public page renders, **Then** the mascot renders only inside its compact inline-end corner dock without overlapping content cards, forms, CTAs, or navigation controls.
2. **Given** fast vertical scrolling on mobile, **When** scroll velocity exceeds a gentle threshold, **Then** the companion tucks slightly toward the edge cleanly without trapping focus or shifting layout, returning smoothly when scroll settles.

---

### User Story 4 - Mood & Season Rig Reactions (Priority: P2)

Whenever the studio lighting mood toggles between Daylight and Lamp-on (via the header pull-string switch or initial OS preference) or the active studio season (`default`, `winter`, `spring`, `summer`, `autumn`) is configured, the mascot's visual state reflects the room automatically without re-downloading heavy assets. In Daylight, the mascot wears his silver navigator sunglasses in crisp cool window light. When switched to Lamp-on (Night), he unclips his sunglasses onto his collar, holds a warm mug, receives warm amber rim highlights matching the desk lamp direction, and performs a single gentle yawn on the first Lamp-on switch of the visit (under reduced motion, swapping cleanly to the night static pose).

**Why this priority**: Connects the mascot visually to Features 003 and 005 so "the site IS the studio" feels unified across Day, Night, and seasonal presets.

**Independent Test**: Toggle Daylight ↔ Lamp-on while observing the mascot on desktop and reduced-motion portrait; verify sunglasses state (worn in Day vs clipped on collar + mug + amber rim + one-per-visit yawn in Night) across EN and AR, plus seasonal tint hook response.

**Acceptance Scenarios**:

1. **Given** Daylight mood, **When** the mascot renders (animated or static reduced-motion portrait), **Then** his silver navigator sunglasses are worn over his eyes with cool neutral rim lighting.
2. **Given** a transition to Lamp-on mood, **When** rendered under active motion, **Then** he clips his sunglasses onto his collar, holds a coffee mug, receives warm amber rim lighting, and plays a single gentle yawn on the first Lamp-on transition of the session; under static/reduced-motion mode, he swaps directly to the Lamp-on static pose without continuous motion.
3. **Given** a configured studio season (`data-season` attribute on the document), **When** the mascot initializes or renders, **Then** his rim/scarf/accent props read the active season hook without requiring separate code deploys.

---

### Edge Cases

- What happens if JavaScript fails or takes several seconds to download on a slow mobile network? All pages, props, content, and navigation work 100% natively before and without the mascot runtime.
- What happens if the visitor focuses an input or link underneath or near a desktop perch (WCAG 2.4.11 Focus Not Obscured)? The perch solver detects overlap with the focused element's bounding rectangle and shifts the mascot offset smoothly clear of focus.
- What happens when fonts finish loading or window dimensions change after initial mount (e.g., browser resize, Arabic glyph metrics settling, expandable FAQ disclosures opening)? Registered perch geometry invalidates and recomputes automatically without stale off-target coordinates.
- What happens when transitioning between routes? The mascot overlay persists smoothly across client navigations via stable `view-transition-name: mascot` isolation (`animation: none`) without flickering or duplicating canvases.
- What happens when the visitor switches tabs (`document.hidden`) or toggles Rest while walking/yawning? The single shared animation loop pauses cleanly (`0` active tick work) and resumes cleanly without giant `dt` frame jumps on return.
- What happens when multiple future hand-drawn Concept-C part PNGs/WebPs are supplied outside this feature? The cut-out skeletal rig loads modular part definitions from a clean manifest so swappable raster part sheets drop in without rewriting kinematics, perches, or React mount logic.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The application MUST render the mascot strictly as progressive enhancement inside an `aria-hidden="true"`, non-blocking fixed overlay (`pointer-events: none` root) dynamically loaded only after page load and idle so first content paint and headline interactivity are never delayed.
- **FR-002**: A custom, dependency-minimal in-house cut-out skeletal rig MUST drive modular Concept-C character parts (head, hair front/back, eyes/brows, mouths, torso, jacket flaps, arms, hands, legs, feet, silver sunglasses in worn/clipped states, and optional hand-held mug) using forward kinematics and procedural/keyframed tracks (idle breathing, blink, subtle eye/head cursor tracking, walk cycle, wave, point, thinking, and single-shot yawn) without paid runtimes or splash screens (no Rive/Spine runtime).
- **FR-003**: The rig MUST support clean visual parity with `concepts/concept-c-mascot-pop.png` via self-contained procedural canvas vector cut-out parts by default while exposing a manifest-driven raster slot override so external Gemini/Krita part sheets drop in later with zero runtime rewrites.
- **FR-004**: Desktop viewports (`>= 1024 px`, non-coarse pointer) MUST run a `data-perch` DOM registry discovering existing registered anchors (`hero-stage`, `featured-monitor`, `skills-shelf`, `process-board`, `testimonials-cards`, `timeline-calendar`, `about-photo`, `faq-notebook`, `contact-desk`, `footer-doormat`, and `data-coffee-anchor`) in document space, tracking visible candidates, and selecting target perch placements smoothly during scroll.
- **FR-005**: The perch geometry cache MUST invalidate and recompute reliably on resize, font readiness, route navigation, ScrollTrigger/layout refreshes, and EN ↔ AR locale switches without running layout reads on every animation frame.
- **FR-006**: Whenever keyboard focus moves to an interactive element (`:focus-visible` or interactive focusable inside `main`/`header`/`footer`), the mascot positioning solver MUST ensure its rendered frame does not obscure the focused element (WCAG 2.4.11 Focus Not Obscured).
- **FR-007**: Mobile and coarse-pointer viewports (`< 1024 px` or coarse pointer) MUST confine the companion to a compact bottom inline-end dock with no DOM platforming over content, zero overlap with CTAs/forms/footer links, and subtle tucking during fast vertical scroll.
- **FR-008**: A visible, keyboard-operable visitor control ("Rest Adham" / "Call Adham" · "ريّح أدهم" / "نادي أدهم") with hit area ≥ 44×44 px and localized accessible labels MUST pause/hide or restore the companion and persist the state across reloads and locale changes.
- **FR-009**: The mascot runtime MUST obey `MotionGate` (`prefers-reduced-motion`, `saveData`, ambient-effects pause control, tab hidden, or visitor rested): when motion is gated to static (and the visitor has not rested the mascot), it renders a calm static portrait (`0` rAF ticks); when resting, the canvas loop stops and collapses cleanly to the Call button.
- **FR-010**: With JavaScript disabled or during browser printing (`@media print`), mascot UI and portrait MUST be completely absent.
- **FR-011**: The rig and static portrait MUST react automatically to `appearancechange` (`day` → sunglasses worn, cool neutral light; `night` → sunglasses clipped to collar, mug held, warm amber rim highlight, plus one gentle yawn on the first `day → night` transition per visit under full motion) and expose a hook for the active `<html data-season>`.
- **FR-012**: In both English LTR and Egyptian Arabic RTL, all mascot toggle labels and controls MUST pass bilingual parity checks, layout offsets MUST use logical edge alignment (`inline-start` / `inline-end`), and character parts MUST remain crisp and un-distorted (never horizontally mirroring text/labels).
- **FR-013**: All live rig updates MUST execute inside a single shared frame loop (using the existing ticker / clamped delta time) taking `< 4 ms` per frame on target viewports and producing `0` updates while tab-hidden or resting.

### Key Entities

- **Mascot Rig State**: Skeletal bone hierarchy and active track state (`pose`: `idle | walk | wave | point | thinking | yawn | coffee`, `mood`: `day | night`, `season`: `default | winter | spring | summer | autumn`, `blinkPhase`, `gazeOffset`, `yawnPlayed`).
- **Mascot Perch**: Document-space anchor descriptor `{ id, x1, x2, y, isVisible, anchorEdge }` resolved from `[data-perch]` / `[data-coffee-anchor]` DOM elements alongside focus-avoidance clearance rectangles.
- **Mascot Visitor Preferences**: Client-persisted visitor state (`resting: boolean`, preserved alongside future tour/audio keys in `localStorage['mascot:v1']`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Primary headline and content render and hydrate cleanly with the mascot bundle deferred post-idle; CLS remains `<= 0.1` (`0` layout shift caused by mascot mount or movement).
- **SC-002**: Per-frame JS kinematics + canvas draw time stays `< 4 ms` per frame (verified via unit timing benchmarks and browser instrumentation), and drops to `0` active ticks when resting, paused, reduced-motion, or tab-hidden.
- **SC-003**: Playwright checks across desktop EN, desktop AR, mobile-360, and reduced-motion pass with `0` horizontal overflow, `0` CTA/focus overlaps, persisted Rest/Call behavior, and Day ↔ Night sunglasses/mug state updates.
- **SC-004**: Automated accessibility scans (`axe-core`) record `0` serious or critical violations across EN/AR in both Day and Night moods with the mascot mounted.
- **SC-005**: Unit test suites cover 100% of pure rig kinematics, perch cache & focus-avoidance geometry, and persisted store/gating transitions, with bilingual message parity checks passing at 100%.

## Assumptions

- The manual art generation pipeline (`concepts/concept-c-mascot-pop.png` → Gemini/SDXL/Krita PNG part sheets) runs outside spec-kit per `docs/rnd/00-decisions.md` §7 and `.specify/memory/constitution.md`; this feature delivers the full production runtime with faithful procedural Concept-C canvas parts plus a manifest override slot so future PNG sheets drop in cleanly.
- Scripted tour statechart dialogs and DOM speech bubbles belong to Feature `007`; voice/SFX audio belongs to Feature `008`; FAQ search belongs to Feature `009`.
- The mascot toggle ("Rest Adham" / "Call Adham") mounts cleanly in the persistent floating dock / studio chrome without requiring CMS schema migrations; no paid external services are added.
