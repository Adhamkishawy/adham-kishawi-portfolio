# Feature Specification: The Small Companion Has a Life

**Feature Branch**: `014-companion-life`
**Created**: 2026-12-27
**Input**: Adham, 2026-12-27: at least 50 different acts on the site, more things to stand on and more things to do, with a soul; elegant and mature, never childish.

### User Story 1 - He does what the place asks for (Priority: P1)

He waters the plant by the books, straightens a frame, reads his notes at the board, checks a
letter by the door. What he does depends on what is in front of the visitor, the season and the hour.

1. **Given** any page, **When** he is at rest, **Then** his next act suits the place, and none of his last nine comes back.
2. **Given** an act that touches something, **When** his hand is raised, **Then** he stands next to a real thing in the page and that thing answers.
3. **Given** the whole site, **Then** he has at least 50 different things he does.

### User Story 2 - He uses the page as a room (Priority: P1)

He climbs on cards, frames, the bookcase and the computer, sits or stands there, and rides along
while the page scrolls.

1. **Given** something wide enough with free space above it, **Then** he can land on it; he never covers words.
2. **Given** what he sits on scrolls away, **Then** he comes down by himself.

### User Story 3 - He answers the visitor (Priority: P2)

He thanks for a sent letter, gives a thumb up when the address is copied, and does something new
when asked from his menu ("Surprise me").

### Requirements

- **FR-001** Every act is a painted frame of the same man at the same size (`public/studio/mascot/acts/`), at most 25 KB each.
- **FR-002** Frames are fetched shortly before they are needed, never with the page.
- **FR-003** Reduced motion, a paused ambience and his corner button keep the meaning they had (007).
- **FR-004** No bouncing, no eyes that follow the pointer, no gags.
