# Feature Specification: 007b — Alive in Motion

**Feature Branch**: `007b-alive-motion`

**Created**: 2026-12-18 (decisions); spec written 2026-12-23 from the decisions and the built code

**Status**: In verification

**Input**: Adham, `/grill-me` 2026-12-18 and 2026-12-19: the small companion of feature 007 walks, sits, jumps, falls and dusts off as swapped stills; make him feel alive with hand-painted in-between frames and a soft warp, without losing the painted style.

## Decision provenance

- `docs/rnd/00-decisions.md` §3: the 007b notes of 2026-12-18 and 2026-12-19, including the "Awwwards craft revision".
- `specs/007-companion-dock/mesh-warp-plan.md` §9–§12. §12 is the final direction: 12 fps "On Twos" hand-painted frames plus a 60 fps Canvas-2D strip soft-warp. There is no AI video and no video of Adham.
- Feature 007 (`specs/007-companion-dock/`) still holds for everything this spec does not change: the dock, the tour, the never-with-the-big-figure rule, the corner fallback and the show/hide button.
- `.specify/memory/constitution.md` Principles I–VIII (performance budgets, accessibility, bilingual parity, honest content).

## User scenarios

### US1 — He moves like a drawn character, not a slideshow (P1)

**Where:** on desktop (≥ 640 px, motion allowed).

**What the visitor sees:**
- He walks with an 8-frame hand-painted cycle played "on twos" (about 12 fps), with no cross-dissolve ghosting.
- Sitting on a card or the floor, jumping, and falling then getting up and dusting off each use their own painted frames.
- Standing up plays the sit frames in reverse.
- Between frames, a 60 fps strip warp adds weight: the body leans, the head follows, the legs trail when he is held.

**Acceptance:**
1. Each action plays its painted frames in order at the "on twos" pace, and returns to idle without a visible pop.
2. The frames for an action are fetched only the first time that action plays.
3. On the first visit he greets with one wrist wave, and his body does not jump.
4. Every frame matches idle in height, baseline, skin tone and palette.

### US2 — Calm modes stay calm (P1)

**Where:** below 640 px, with `prefers-reduced-motion`, or with save-data.

**Acceptance:**
1. The dock shows the single still `idle.webp`.
2. No action frames are fetched, and no warp canvas is created.

### US3 — Craft pass on inner pages (P2)

These were added on the same branch:
- An instant bilingual FAQ search. It is progressive: without JavaScript the full list stays.
- OpenGraph and Twitter metadata with a painted studio image.
- Editorial polish on Services, About, the timeline, case studies, FAQ, the 404 page and the empty states.

## Functional requirements

- **FR-001:** Painted frames per action:
  - walk 8
  - sit 3 on a card plus 3 on the floor
  - jump 5
  - fall and dust-off, 8 promoted to 14 with in-betweens

  They are served as WebP with alpha from `public/studio/mascot/`, and loaded lazily per action.
- **FR-002:** Frames play at about 12 fps ("on twos"). Physics, warp and layout run at 60 fps.
- **FR-003:** The warp is Canvas 2D (not WebGL). It works on a strip mesh with per-pose landmarks, and the feet stay pinned to the floor.
- **FR-004:** No animation loop runs while the tab is hidden. Every frame loop, listener and observer is released on unmount.
- **FR-005:** Below 640 px, under reduced motion and with save-data, only `idle.webp` is fetched and no canvas is mounted.
- **FR-006:** The art is never mirrored in RTL, is hidden in print, and is decorative (`aria-hidden`). The dock's controls stay keyboard reachable.
- **FR-007:** The art comes from Claude-drawn mannequin guide sheets painted over by the image generator. It never uses `references/` photos or video of Adham. Sources are kept in `art/007b-frames/`.
- **FR-008:** The FAQ search works without JavaScript (the full list) and normalises Arabic (alef forms, taa marbuta, diacritics).
- **FR-009:** The metadata uses absolute URLs, per-locale alternates and a 1200×630 OpenGraph image.

## Success criteria

- **SC-001:** No action shows a hard pose swap in the live preview. Adham approves the walk, sit, jump and fall actions.
- **SC-002:** Mobile, reduced motion and save-data transfer no mascot bytes beyond `idle.webp`.
- **SC-003:** All CI gates are green: typecheck, lint, parity, unit, integration, build and the full e2e suite.
- **SC-004:** The new and changed mascot frames weigh at most 500 KB in total (476 KB measured on 2026-12-23), and each action loads only on demand.
