# Feature Specification: Into the Painting

**Feature Branch**: `010-into-the-painting`
**Created**: 2026-12-25
**Status**: In progress (Adham saw the prototype on 2026-12-25 and approved it: "مبهر كمل شغل")
**Input**: `docs/rnd/06-into-the-painting.md` (all decisions) and `prototype/into-the-painting/` (the approved look).

This feature replaces the flat hero and stage of feature 005 on Home. Work's orbit, the five
dashboard projects and picture uploads are a separate feature (011). The small companion's redrawn
moves belong to 007b.

## User Scenarios & Testing

### User Story 1 - Walk in through the window (Priority: P1)

The visitor opens Home on a snowy house wall at dawn: a lit window with Adham inside, and his name
in ink beside it. Scrolling opens the window, carries them through it and stops in front of him in
the morning room. The same room, with real depth, then stays behind every Home section.

**Why this priority**: it is the site's one signature idea.
**Independent Test**: open `/en` and `/ar`, scroll from the top to the footer.

**Acceptance Scenarios**:

1. **Given** the first viewport, **When** the page has painted, **Then** the name, what he does, his availability and both calls to action are readable and usable without scrolling, and none of them covers Adham.
2. **Given** full motion, **When** the visitor scrolls through the entry, **Then** the sashes open, the camera passes the window without a visible edge or jump, and Adham stands beside the welcome text.
3. **Given** a station, **When** its picture is centred, **Then** its pose of Adham stands beside the copy and the light matches that time of day; Lamp-on is night everywhere.
4. **Given** Arabic, **Then** the camera frames the other side; nothing in the art is mirrored.
5. **Given** reduced motion, Save-Data or no JavaScript, **Then** the page opens on the still window, one viewport high, followed by the still picture of each section.
6. **Given** "Ambient motion" is off, **Then** the snow and breathing stop and Adham stays (006 T027).

### User Story 2 - His bookcase (Priority: P2)

On Home, the bookcase section holds his real books and one book per skill. A book slides out and
opens; a skill book opens as a paper pop-up with something small to try.

**Independent Test**: open a book and a skill book by mouse, touch and keyboard in both languages.

**Acceptance Scenarios**:

1. **Given** the shelf, **When** a book is chosen, **Then** it slides out and opens with its title, author and year; Escape or the close button puts it back and returns focus.
2. **Given** a skill book, **When** it opens, **Then** it shows what he uses the skill for, a small demo to try and a link to the work done with it. No ratings or percentages.
3. **Given** no JavaScript, **Then** all books and skills are readable as lists.

### User Story 3 - Ink lettering (Priority: P2)

Large headings soak into the paper and get wet again under the pointer, by whole words.

**Acceptance Scenarios**: 1. The accessible name is the unsplit text. 2. Reduced motion shows dry, final ink.

### User Story 4 - How we'll work, drawn in pencil (Priority: P3)

The process steps from the dashboard appear with pencil drawings that draw themselves as they are reached.

## Requirements

- **FR-001**: All copy MUST be server-rendered HTML; the scene MUST be `aria-hidden` and never needed to use the page.
- **FR-002**: The scene MUST never be mirrored; only the camera changes side.
- **FR-003**: While scrolling, only transform and opacity may change, on the page's one ticker; nothing runs while the tab is hidden or nothing moves.
- **FR-004**: Phones MUST get small art files (under 350 KB for the whole room).
- **FR-005**: The big painted Adham and the small companion MUST never be on screen together.
- **FR-006**: Every new string MUST exist in English and Arabic.
- **FR-007**: Skill books and book data MUST come from the dashboard; adding one needs no new art.

## Success Criteria

- **SC-001**: LCP ≤ 2.5 s, CLS ≤ 0.1, INP ≤ 200 ms on Home (constitution VI).
- **SC-002**: No serious or critical axe violations at any station, day and night, in both languages.
- **SC-003**: No horizontal overflow from 320 to 1920 px.
