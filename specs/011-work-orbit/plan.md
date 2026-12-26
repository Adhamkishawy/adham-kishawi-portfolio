# Implementation Plan: Work Orbit and Project Pictures

**Branch**: `011-work-orbit` | **Date**: 2026-12-25 | **Spec**: [spec.md](spec.md)

## Decisions

- **Pictures live in Workers KV**, in the namespace the site already has, under `media/`. Free tier:
  1 GB, 25 MB a value, 1,000 writes and 100,000 reads a day; needs no card (R2 does). The browser
  resizes to 1800 px and encodes WebP before sending, so no image library is needed on the server.
  Names are content hashes, so files never change and are cached for a year. Clearing that KV
  namespace by hand would delete the pictures: it must not be done.
- **No schema change**: the existing `visuals.src` text field gets an upload button and holds
  `/media/<hash>.webp`. Links and files under `public/` keep working.
- **The ring** is CSS 3D-free: each card's place on a tilted ellipse is computed in
  `src/lib/work-orbit.ts` (pure) and written as transform, opacity and z-index. The server renders
  the resting ring, so no JavaScript is needed to see it.

## Constitution Check

I pass (HTML links) · II pass · III pass (dashboard decides) · IV pass (free tier documented above) ·
V pass (keyboard, reduced motion, ambient switch) · VI to be measured · VII pass (DEMO marks,
production filter) · VIII pass (no new dependency).
