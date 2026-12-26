# Feature Specification: Content Lives on the Room's Objects

**Feature Branch**: `012-room-objects`
**Created**: 2026-12-25
**Input**: `docs/rnd/06-into-the-painting.md` ("Content", "Process") and Adham on 2026-12-25: "الشكل كويس بس اكيد مش ده النهائي مستني اكتر من كده".

On Home each section is a real thing in the room. The camera first shows it where it hangs, then
comes in until it fills the view and reads like a normal page, then steps back.

### User Story 1 - Services pinned on the board (Priority: P1)

The offers are notes pinned on the cork board; below them the steps of working together follow a
string from pin to pin. A chosen note comes off the board and unfolds.

1. **Given** the board station, **When** the visitor scrolls on, **Then** the camera comes in on the board until its text reads at normal size, with no jump between painting and page.
2. **Given** a note, **When** it is chosen, **Then** it unfolds with what is included, the time and (if switched on) the price; Escape puts it back.
3. **Given** no JavaScript, **Then** every note leads to the Services page and the steps are an ordered list.

### User Story 2 - Projects on his monitor (Priority: P1)

The featured projects play on the monitor of his desk. Dragging pulls one away like liquid and
brings the next.

1. **Given** the desk, **When** the camera arrives, **Then** the project on screen shows its picture, name, result and link.
2. **Given** touch, mouse or keyboard, **Then** projects change by dragging, buttons or arrow keys.
3. **Given** reduced motion or no JavaScript, **Then** all featured projects are listed.

### User Story 3 - Experience in the frames (Priority: P2)

Roles hang in the wall's frames beside two pictures of the illustrated story.

### User Story 4 - A letter in the mailbox (Priority: P2)

When the contact form is sent, the message folds into an envelope and drops into the painted
mailbox by the door.

### User Story 5 - The same things on the inner pages (Priority: P2)

The inner pages are made of the same objects, still: offers are pinned sheets and the way of
working hangs on the cork board (Services), a project's cover plays on the monitor and its facts
are an index card (case study), his portrait and roles hang in wooden frames (About).
The resume stays plain, for print.

## Requirements

- **FR-001**: Content stays in document flow as HTML. At rest it carries no transform, so text is sharp, selectable and reachable by keyboard and screen reader in reading order.
- **FR-002**: While the camera moves, an object's HTML MUST stay exactly on its place in the painting.
- **FR-003**: Reduced motion, Save-Data and no JavaScript get the same objects still, in the page.
- **FR-004**: All content comes from the dashboard; any number of offers, steps and roles must fit.
- **FR-005**: No new dependency; transform and opacity only while scrolling.

## Success Criteria

- **SC-001**: No serious or critical axe violation at any object, day and night, both languages.
- **SC-002**: No horizontal overflow from 320 to 1920 px.
