# Feature Specification: Work Orbit and Project Pictures

**Feature Branch**: `011-work-orbit`
**Created**: 2026-12-25
**Input**: `docs/rnd/06-into-the-painting.md` (Work page, Projects, open question on uploads).

### User Story 1 - Projects circle Adham (Priority: P1)

The Work page opens on Adham in his studio with up to five projects circling him, passing in front
of him and behind. The visitor drags the ring or uses the arrows; the project in front shows its
name and opens its case study.

**Acceptance Scenarios**:

1. **Given** at least three published projects, **When** Work opens, **Then** up to five of them circle Adham: featured ones first, then dashboard order.
2. **Given** the ring, **When** it is dragged, flicked, or moved with the arrows or the keyboard, **Then** one project always comes to rest in front, with its name and link.
3. **Given** "Ambient motion" is off or reduced motion, **Then** the ring never turns by itself.
4. **Given** no JavaScript, **Then** every project is a readable link in place.
5. **Given** fewer than three projects or an active filter, **Then** the page keeps its plain opening.
6. The small companion is not on screen while Adham stands here.

### User Story 2 - Adham changes projects and pictures himself (Priority: P1)

In the dashboard he uploads a picture for a project; it is made web-ready and appears on the site.

**Acceptance Scenarios**:

1. **Given** a project's picture field, **When** he picks a photo or screenshot, **Then** it is resized, converted and stored, and the field shows a preview.
2. **Given** a visitor or a session without the second sign-in step, **Then** uploading is refused.
3. **Given** a file that is not a picture or is too large, **Then** a clear message appears in his language.

### User Story 3 - Demo projects until the real ones arrive (Priority: P2)

Demo projects fill the ring to five locally. They carry the DEMO mark and are never shown by the
production site, even if they reach its database.

## Requirements

- **FR-001**: Order, choice and number (up to five) come from the dashboard: `featured`, `sortOrder`, `status`.
- **FR-002**: Storage MUST be free and need no payment card.
- **FR-003**: No database change.
- **FR-004**: Every string exists in English and Arabic; art and pictures are never mirrored.
- **FR-005**: Production MUST leave out projects whose slug starts with `demo-`.

## Success Criteria

- **SC-001**: LCP ≤ 2.5 s on Work; the ring moves only transform and opacity.
- **SC-002**: No serious or critical axe violations, day and night, both languages.
