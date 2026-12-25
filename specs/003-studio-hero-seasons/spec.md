# Feature Specification: Studio Hero, Reusable Section Props & Seasons Infrastructure

**Feature Branch**: `003-studio-hero-seasons`

**Created**: 2026-12-11

**Status**: Implemented, amended 2026-12-25 (section props retired, see Amendments)

**Input**: User description: "Feature 003: Studio Hero ('The Studio, Unfolded'), reusable section props across public sections, and dashboard-driven seasons infrastructure (active season palette accents, hero window views, seasonal room props, and accessible ambient particles)."

## Clarifications

### Session 2026-12-11

- Q: What artwork source should ship with Feature 003 for the studio hero and section props? → A: Ship bespoke, stylized cel-shaded vector studio scenes and section props tailored to the Daylight and Lamp-on palettes right now, structured in swappable visual slots so externally illustrated artwork can drop in later without layout or code changes.
- Q: Where should the visitor ambient-effects pause/resume control appear so it is easy to discover without cluttering the layout? → A: Place it in the site header next to the Lamp switch (visible only when ambient effects are enabled in the dashboard and the visitor's device does not enforce reduced motion), with a 44×44 px minimum touch target and clear bilingual labeling.
- Q: Where should seasonal ambient particles appear, and how should intensity be controlled in the dashboard? → A: Display subtle ambient particles across all public pages (low-capped and auto-paused when hidden or off-screen), controlled via a three-level dashboard selector (`off` / `subtle` / `normal`, defaulting to `subtle`).
- Q: Should the active season replace the primary brand accent color or act as a secondary decorative/highlight accent? → A: Keep the primary brand action/link accent locked (Lens Teal in Daylight, Warm Amber in Lamp-on) and apply the active season color as a secondary seasonal highlight accent (hero window glow, subtle borders, seasonal badges, and prop highlights) calibrated for WCAG 2.2 AA contrast in both lighting moods.
- Q: How should the studio hero frame on small mobile screens (320px–640px) alongside the headline and primary CTAs? → A: Use a dedicated compact portrait mobile studio composition (a hybrid of compact backdrop and full-room character) with its own swappable visual slot, keeping the studio workspace recognizable on mobile while ensuring the headline, availability badge, and primary calls to action stay immediately visible above the fold with the headline text as the primary first-paint element.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visitor experiences the illustrated studio hero on the Home page (Priority: P1)

A recruiter, technical lead, or prospective freelance client opens Adham's portfolio Home page to evaluate him within 30 to 60 seconds. Instead of a generic blank text banner, the opening screen welcomes them inside an illustrated developer studio ("The Studio, Unfolded"): a layered workspace scene featuring a back wall, window overlooking the outside mood, desk, monitor, chair, shelf, potted plant, desk lamp, and studio accents. Over an uncluttered, dedicated reading area of that composition sits the crisp readable headline, Adham's positioning intro, his live availability badge, clear primary calls to action (including hiring and project tracks plus a resume shortcut), and plain intent shortcuts ("Hiring", "I have a project", "Just browsing").

The hero feels calm, fast, and complete even before the interactive mascot is added in a later feature, while leaving clean visual room on the workspace stage for the mascot to inhabit later. Whether the visitor reads English (left-to-right) or Egyptian Arabic (right-to-left), or switches between Daylight (cool natural window light) and Lamp-on (warm evening room lighting without awkward color inversion), the text layout mirrors naturally for the active language while the studio illustration itself never mirrors backward. On small mobile phones (`320px`–`640px`), the hero uses a dedicated compact portrait studio composition tailored to narrow screens (in its own swappable artwork slot) so the room character remains clearly recognizable while keeping the headline text as the primary first-paint element above the fold with the availability status and primary actions immediately legible and zero layout jumps.

**Why this priority**: The hero sets the visitor's first impression and establishes Adham's distinctive studio identity for both hiring teams and freelance clients while keeping the 30–60 second skim clear and fast.

**Independent Test**: Open the Home page in English and Egyptian Arabic across mobile and desktop screen widths, toggle between Daylight and Lamp-on lighting moods, verify the headline and primary calls to action appear immediately above the fold over the illustrated studio scene, and confirm switching language rearranges text alignment without flipping the studio artwork horizontally.

**Acceptance Scenarios**:

1. **Given** a visitor opens the Home page on desktop or mobile, **When** the page renders, **Then** they see the layered studio workspace illustration with the readable headline, availability badge, positioning intro, primary calls to action, and intent shortcuts placed in a clear reading zone that does not collide with studio props.
2. **Given** a visitor views the Home page in Egyptian Arabic (right-to-left reading order), **When** compared with the English layout, **Then** text alignment and reading flow adapt to right-to-left while the illustrated room objects preserve their natural, unmirrored orientation.
3. **Given** a visitor toggles between Daylight and Lamp-on modes, **When** the lighting mood changes, **Then** the studio scene transitions to its warm evening lamp mood (with visible lamp glow and dim room shading) while keeping headline, intro, badge, and action contrast legible.
4. **Given** a visitor opens the Home page with scripts disabled or before secondary enhancements finish loading, **When** the page loads, **Then** the complete studio backdrop, headline, availability badge, and all navigation/intent links remain immediately usable.

---

### User Story 2 - Visitor sees consistent, reusable studio props across content sections without coupling content to artwork (Priority: P1)

As the visitor scrolls through the Home page and explores dedicated portfolio pages (Work, Case Studies, About, Services, Resume, FAQ, Privacy), every major section shares one understated visual motif from the same studio world: the lead featured project sits inside a monitor bezel resting along the desk baseline; skills sit neatly on a studio shelf beside a small plant; the work process on Services evokes a cork board with pinned cards; published client testimonials (when at least two exist) appear as pinned postcards; the About timeline echoes a wall calendar and any owner portrait sits in a desk photo frame; FAQ entries read like a studio notebook; the closing contact band pairs a mailbox and phone vignette; and the footer carries a subtle studio doormat pairing with the header lamp pull-string.

Crucially, every prop is strictly generic and structural: when Adham adds, reorders, edits, or removes projects, skills, services, testimonials, timeline entries, or FAQs from the private dashboard, existing pages adapt automatically with zero new artwork or code changes. Each section also provides clean visual resting spots so the future mascot (delivered in later features) can interact with cards, shelves, and footers without changing page structure. Props remain subtle, purely decorative to assistive technologies, never cover interactive buttons or text, and disappear cleanly when printing the Resume.

**Why this priority**: Content-agnostic reusable props turn isolated clean pages into one cohesive studio narrative while strictly honoring the rule that new dashboard entries never require commissioning new illustrations.

**Independent Test**: Publish multiple projects, skills, services, process steps, timeline items, FAQs, and at least two testimonials from the dashboard; verify every corresponding section displays its generic studio prop cleanly across English, Arabic, Daylight, and Lamp-on; add another project and skill group from the dashboard and verify it renders inside the same reusable frames without new artwork.

**Acceptance Scenarios**:

1. **Given** published content exists across Home, Work, About, Services, FAQ, and Resume, **When** a visitor views each section in English or Arabic, **Then** each populated section displays its matching generic studio prop accent without obscuring headings, text, or interactive links.
2. **Given** Adham creates or edits projects, skills, services, or FAQs in the dashboard, **When** the public pages refresh, **Then** the new items render seamlessly inside the existing reusable section frames without requiring any artwork updates or code deployments.
3. **Given** an optional section has no eligible public content (for example, zero published projects or fewer than two published testimonials), **When** the page renders, **Then** both the empty section and its decorative prop are omitted completely—leaving zero empty bezels, blank postcards, or orphan frames.
4. **Given** a visitor opens print preview on the Resume page, **When** printing or exporting to paper, **Then** decorative studio props and page chrome disappear so the printed CV stays crisp black ink on white paper.

---

### User Story 3 - Adham controls the active season and ambient seasonal atmosphere from the private dashboard (Priority: P1)

From the single Site Settings screen inside his private two-factor-authenticated dashboard, Adham selects which season the studio currently reflects—`default`, `winter` (the initial active season), `spring`, `summer`, or `autumn`—alongside the site-wide ambient effects intensity level (`off`, `subtle`, or `normal`, defaulting to `subtle` for gentle floating snow, petals, sun motes, leaves, or dust motes). Choosing a season and saving updates four coordinated layers across the public site within one minute without touching code or redeploying:

1. **Seasonal color accents**: while the core brand action/link accent stays locked for consistent identity across Daylight and Lamp-on moods, a dedicated secondary seasonal highlight accent adjusts subtly for window glow, seasonal badges, decorative borders, and prop accents while preserving WCAG 2.2 AA readability contrast.
2. **Studio window view**: the hero studio window updates to show the active season's outside atmosphere (clear sky for default, cold blue dusk and light snow for winter, blossoms for spring, bright summer light, or warm autumn foliage).
3. **Seasonal room props**: small, swappable seasonal studio details appear near the hero desk/window (such as a winter scarf on the chair and steaming mug, spring flowers on the plant, summer fan and iced glass, or warm autumn throw/leaves), and clear cleanly when switched back to `default`.
4. **Ambient seasonal motion**: gentle, low-capped particles drift softly across all public pages without blocking pointer clicks, keyboard focus, or reading, and pause automatically when the browser tab is hidden or out of view.

Seasonal changes to the mascot's clothing remain deferred to a future post-launch phase so v1 focuses squarely on the studio environment itself.

**Why this priority**: Manual seasonal control is a core product promise from `00-decisions.md` (`winter` live at launch) that keeps the studio feeling alive year-round directly from the dashboard.

**Independent Test**: Sign into the private dashboard, switch the active season through `winter`, `spring`, `summer`, `autumn`, and `default` (plus change ambient effects across `off`, `subtle`, and `normal`), verify the public Home and inner pages update within one minute to reflect the active accent color, window scene, desk props, and ambient effect state across both Daylight and Lamp-on moods.

**Acceptance Scenarios**:

1. **Given** Adham sets the active season in dashboard Site Settings (for example `winter` or `spring`) and selects `subtle` or `normal` ambient effects, **When** he saves and a visitor loads public pages within one minute, **Then** the hero window view, seasonal desk props, season-tinted color accents, and matching low-density ambient motif across public pages reflect the saved settings in both English and Arabic.
2. **Given** any of the five season options (`default`, `winter`, `spring`, `summer`, `autumn`) is active in either Daylight or Lamp-on mode, **When** a visitor views any public page, **Then** all foreground text, links, badges, and buttons using seasonal accents satisfy WCAG 2.2 AA readability contrast.
3. **Given** Adham switches the active season to `default` or sets ambient seasonal effects to `off` in the dashboard, **When** visitors view the site, **Then** seasonal desk props disappear cleanly on `default`, the default clear window view appears, and ambient seasonal particles remain off whenever set to `off`.

---

### User Story 4 - Visitors control ambient motion and receive calm, accessible fallbacks (Priority: P2)

Because gentle ambient seasonal motion continues longer than five seconds, visitors always have an immediate, clearly labeled bilingual control in the site header next to the Lamp switch (with a 44×44 px minimum touch target, accessible by keyboard, screen reader, touch, and mouse) to pause or hide ambient effects, as well as turn them back on. When ambient effects are disabled in the dashboard or suppressed by a reduced-motion device setting, this control stays hidden to avoid header clutter. A visitor's choice persists across visits on their device and takes priority over the dashboard default.

Visitors who configure reduced motion in their operating system, enable data-saver/low-bandwidth preferences on mobile, use low-capability devices, or browse with scripts disabled automatically receive the complete illustrated studio room, active seasonal window view, seasonal room props, and seasonal accent palette in clean static form with zero continuous particle animation and zero impact on reading or navigation.

**Why this priority**: Accessible motion control is both an ethical commitment and a strict WCAG 2.2 AA requirement (avoiding distraction and honoring reduced-motion and bandwidth constraints on mobile data).

**Independent Test**: Load the Home page with reduced-motion enabled in browser/OS settings, verify continuous ambient particles stay disabled while static studio visuals remain intact; then test in normal motion mode by activating the visitor motion control via keyboard (`Enter`/`Space`), refreshing the page, and verifying the paused state persists across reloads and navigation.

**Acceptance Scenarios**:

1. **Given** ambient seasonal effects are active on a visitor's device, **When** the visitor activates the pause/hide effects control via click, tap, or keyboard, **Then** continuous particle animation stops cleanly and the paused preference persists across page reloads and subsequent navigation.
2. **Given** a visitor prefers reduced motion or has data-saving mode active, **When** they visit any page regardless of dashboard ambient settings, **Then** continuous particle animation does not play and lighting-mood transitions happen immediately, while all static studio illustrations and seasonal colors remain visible.
3. **Given** a visitor switches to another browser tab or scrolls the studio stage completely out of view, **When** ambient effects are active, **Then** background animation work pauses until the visitor returns, saving battery and device responsiveness.

---

### Edge Cases

- **Missing optional content**: When Featured Projects has 0 entries, Testimonials has fewer than 2 entries, Skills has 0 groups, or About has no owner photo, those bands and their associated monitor bezel, postcards, shelf, or photo frame must omit completely rather than showing empty decorative shells.
- **Very long bilingual copy or tight viewports (320 px wide)**: Long owner headlines, roles, or case-study titles must wrap gracefully within the designated reading zone without overlapping foreground studio furniture or causing horizontal scrolling on mobile.
- **Right-to-left switching**: Switching between English and Egyptian Arabic swaps text placement and layout alignment naturally, while hero studio furniture, props, and window views stay unmirrored in both directions.
- **Season × Lighting combination**: Switching quickly between all 5 seasons (`default`, `winter`, `spring`, `summer`, `autumn`) and both Daylight / Lamp-on moods must never produce unreadable text-on-accent contrast or clipped illustrations.
- **Visitor override vs. dashboard toggle**: When a visitor pauses ambient effects locally and Adham later edits settings or switches seasons in the dashboard, the visitor's local pause choice must continue to suppress particles on that browser while still showing the updated static seasonal window, props, and colors.
- **Data store unavailable fallback**: When site settings cannot be reached temporarily on a cold request, the public fallback page must remain clean, legible, and error-free with neutral defaults rather than displaying broken scenes or raw errors.
- **Print Resume**: Printing the Resume page in any active season or lighting mood must suppress studio backdrops, section props, and ambient particles cleanly.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The Home page opening MUST present a bespoke cel-shaded illustrated studio room environment ("The Studio, Unfolded") with separate swappable desktop and dedicated compact portrait mobile visual slots containing core workspace elements (back wall, window opening, desk surface, monitor, chair, shelf with plant, desk lamp, and clean space reserved for the future interactive companion) while keeping accessible, selectable text and standard links (headline, availability badge, positioning statement, primary calls to action, and plain intent navigation links) prominent, crisp, and scannable above the fold with the headline text as the primary first-paint element.
- **FR-002**: The studio hero MUST remain fully readable, navigable, and indexable when scripts are disabled, decorative artwork is suppressed, or images load slowly; primary text and calls to action MUST NOT depend on decorative visuals finishing loading before appearing.
- **FR-003**: Across English (left-to-right) and Egyptian Arabic (right-to-left), text layout and reading flow MUST adapt naturally while studio illustrations and decorative props MUST NOT be mirrored horizontally.
- **FR-004**: Both the studio hero lighting and all section prop treatments MUST adapt smoothly between Daylight (cool window light) and Lamp-on (warm amber desk-lamp atmosphere shaded gracefully without inverted colors).
- **FR-005**: Major public sections MUST apply reusable, content-agnostic cel-shaded studio prop treatments drawn from the same studio visual system (structured in swappable visual slots): lead featured project framing (monitor bezel + desk baseline), skills grouping (shelf + plant), services work process (cork-board / pinned steps), testimonials when 2 or more exist (pinned postcards), experience timeline (wall calendar motif), optional About owner photo (photo frame), FAQ container (notebook motif), contact section (mailbox & phone desk accent), and footer (doormat pairing with the header lamp switch).
- **FR-006**: Adding, editing, reordering, or unpublishing any project, skill, service, testimonial, timeline item, or FAQ entry in the dashboard MUST work inside the existing section prop treatments without requiring new artwork or code updates; omitting or emptying an optional collection MUST omit its associated prop cleanly.
- **FR-007**: Decorative studio layers and section props MUST be exposed as purely decorative to screen readers and assistive technologies and MUST never intercept pointer clicks, obscure keyboard focus indicators, or block interactive elements.
- **FR-008**: Populated sections carrying studio props MUST expose consistent structural attachment targets so future interactive mascot features can anchor to section props without altering page layouts or markup contracts later.
- **FR-009**: The private dashboard Site Settings screen MUST allow Adham to select the active season (`default`, `winter`, `spring`, `summer`, `autumn`) and select the site-wide ambient seasonal effects intensity (`off`, `subtle`, or `normal`, defaulting to `subtle`) in both English and Arabic labels without touching code or redeploying; public pages MUST reflect saved changes within one minute.
- **FR-010**: Each of the five season presets MUST coordinate four visual layers cleanly across public pages: (a) a secondary season highlight accent calibrated separately for Daylight and Lamp-on moods while keeping primary brand action and link colors locked, (b) matching studio window scenery in the hero, (c) matching seasonal desk/room accents (cleared when `default` is selected), and (d) matching gentle ambient seasonal particles when ambient effects are active.
- **FR-011**: Every text, link, seasonal badge, decorative border, and button color combination across all five season highlights in both Daylight and Lamp-on modes MUST satisfy WCAG 2.2 AA contrast minimums (at least 4.5:1 for normal text and 3:1 for large text and active UI borders/icons).
- **FR-012**: Ambient seasonal particles MUST render across public pages (when not set to `off` or suppressed by visitor/device preferences) purely as background visual enhancement after initial page readiness, remain non-interactive (never intercepting clicks, taps, or keyboard focus), stay subtle and low-capped according to the active intensity level so content legibility is never harmed, and pause background updates whenever the browser tab is hidden or the rendered area leaves view.
- **FR-013**: Because ambient effects continue beyond 5 seconds, public pages MUST provide a keyboard-accessible, bilingual toggle control in the site header next to the Lamp switch (meeting a 44×44 px minimum touch target) allowing visitors to pause/hide ambient seasonal effects and re-enable them, persisting that preference on their device across reloads and visits; the control MUST stay hidden when ambient effects are disabled in the dashboard or suppressed by OS reduced-motion, and a visitor's paused choice MUST override the dashboard's default enabled state.
- **FR-014**: Visitors whose device specifies reduced motion or data-saving mode, or who browse on constrained low-power environments or without scripts, MUST automatically receive static studio and seasonal visuals with zero continuous particle motion and instant lighting transitions.
- **FR-015**: Print styles across public pages (especially the Resume page) MUST hide all studio backdrops, decorative section props, and ambient effect overlays so printed output stays clean black-on-white.
- **FR-016**: Public fallback error/unavailable screens (such as when settings cannot be loaded) and the Privacy notice MUST remain completely functional and accurately reflect any persisted strictly necessary motion/effects preference.

### Key Entities

- **Season Settings**: Site-wide editorial controls managed in the private dashboard consisting of the manually selected `activeSeason` (`default`, `winter`, `spring`, `summer`, `autumn`) and an `ambientEffects` selector (`off`, `subtle`, `normal`, defaulting to `subtle`) governing whether and at what density decorative seasonal particles are offered by default.
- **Season Visual Preset**: A deterministic visual configuration for each season specifying a secondary Daylight highlight color, a secondary Lamp-on highlight color (separate from the locked primary brand accent), window scene theme, optional seasonal room prop accents, and particle motif (with bilingual accessible metadata where needed).
- **Studio Hero Scene**: The layered Home opening environment combining dedicated desktop and compact portrait mobile visual slots, wall/floor surfaces, daylight/evening lighting mood shading, window slot, reusable furniture/prop layers, seasonal accent slot, reserved mascot stage zone, and protected text reading area.
- **Section Prop Frame**: A reusable, decorative structural framing pattern associated with a content section type (featured monitor bezel, shelf plank, cork board, postcard list, calendar timeline, photo frame, notebook FAQ, mailbox/phone contact vignette, doormat footer), automatically omitted whenever its section has no eligible public content.
- **Visitor Motion Preference**: A strictly necessary per-device visitor preference recording whether the visitor has paused or enabled ambient seasonal effects independently of OS-level reduced-motion settings.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: New visitors opening the Home page on mobile or desktop immediately identify Adham's role, availability status, and primary actions over the studio opening scene above the fold, completing primary intent navigation within a 30–60 second skim.
- **SC-002**: 100% of dashboard content updates (adding or modifying projects, skills, services, testimonials, timeline entries, FAQs, or switching active season across all 5 options) appear across the live public site within 60 seconds with **zero new artwork files** and **zero code changes**.
- **SC-003**: Across all 20 combinations of 5 active seasons × 2 lighting moods (Daylight and Lamp-on) × 2 locales (English LTR and Arabic RTL), automated accessibility checks record **0 serious or critical WCAG 2.2 AA violations** and **100% compliant text/button contrast**.
- **SC-004**: Across desktop and mobile screen widths from `320px` to `1920px`, Home and all dedicated portfolio pages carrying studio props maintain **0 horizontal overflow** and **0 overlapping elements** between headings, props, and navigation controls, with hero illustrations remaining unmirrored in Arabic.
- **SC-005**: Mobile Core Web Vitals remain within strict performance budgets (**LCP ≤ 2.5 s**, **CLS ≤ 0.1**, **INP ≤ 200 ms**) on affected pages, with the headline text rendering as the primary first-paint element without waiting for decorative layers or ambient effects.
- **SC-006**: Activating reduced motion, data-saving mode, or the visitor ambient-effects pause control stops continuous ambient motion immediately (**0 active animation updates** while paused, hidden, or in reduced-motion), and the paused preference persists reliably across page reloads in both locales.
- **SC-007**: With scripts disabled, 100% of core studio visuals, seasonal palette accents, static window views, section props, and interactive links remain readable and operable with zero broken empty frames.

## Assumptions

- **Zero-cost asset delivery**: All illustrated studio backdrops, window views, and section prop artwork live as lightweight site-hosted visual assets within the existing zero-cost hosting setup, requiring no paid media storage or external CDN.
- **Pipeline separation**: Feature 003 ships bespoke, stylized cel-shaded vector studio layers and section props built to the locked Daylight and Lamp-on palettes and studio composition so the full architecture works end-to-end immediately; refined artwork exported later from the manual illustration workflow (`concept-c-mascot-pop` style) swaps cleanly into those visual slots without layout, structural, or code changes.
- **Explicit v1 scope boundaries**:
  - **In scope for Feature 003**: Illustrated studio hero environment (without the animated mascot yet), reusable generic props across all MVP sections (including stable anchor points for future mascot perching), and complete manual seasons infrastructure (dashboard season + ambient controls, 5 season presets across both lighting moods, window views, seasonal room props, optional subtle ambient particles, and visitor pause/reduced-motion controls).
  - **Deferred to later features / v2**: Interactive contact form and email notifications (Feature 004), animated cut-out mascot rig, perched walking, hover/scroll reactions, and guided tour (Features 005–006), audio/voice reactions (Feature 007), FAQ search (Feature 008), seasonal mascot outfits (v2), automatic holiday/occasion date detection for Ramadan/Eid (optional later occasion layer), and interactive "Explore the studio" clickable room mode (v2).
- **Privacy continuity**: Storing the visitor's ambient-motion preference locally alongside existing appearance and language choices counts as a strictly necessary interface preference requiring no cookie consent banner while being transparently noted in the Privacy page copy.

## Amendments

- **2026-12-25, section props retired (US2, FR-005, FR-006, FR-008):** the drawn plant, mug and shelf ornaments were vector art. Adham's rule since 2026-12-16 is painted or generated art only, and the painted room of feature 005 now carries every section. The components, their generator script and `us2-section-props.spec.ts` are deleted (commit `cf60e80`); `contracts/studio-slots.md` describes retired slots.
- **2026-12-25, FR-010 (b) and (c):** the season changes the highlight colour, the particles and the frost on the header. It does not repaint the window or the desk: the painted room has one window view for all seasons. `windowTheme` and `propTheme` in `src/lib/seasons.ts` are kept as names only. Painting one room per season is a separate art job, and Adham decides whether he wants it.
