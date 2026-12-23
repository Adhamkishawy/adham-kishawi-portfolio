# Feature Specification: 008 — Companion sound (infrastructure)

**Feature Branch**: `007b-alive-motion` (built on the 007b branch: it hooks into the companion's activities and dialog; merged with it)

**Created**: 2026-12-23

**Status**: In verification

**Input**: `docs/rnd/00-decisions.md`, "Voice" row: Adham's own recorded lines (~20–40 short reactions per language) plus free SFX; **muted by default; opt-in toggle**; long dialogue stays text bubbles; never put generated text in his voice. "Audio" row: raw Web Audio wrapper (or Howler). "Accessibility" row: no autoplay audio. Adham's mandate of 2026-12-23: finish every planned feature; his voice recordings come later.

## Scope

This feature ships the sound system and the effects. The voice lines need Adham's recordings and arrive later as content: the player is ready and plays nothing until a line is listed.

## User scenarios

### US1 — Turn sound on, and the companion is heard (P1)

**What the visitor sees:** in the companion's dialog, a speaker button ("Sound effects", off by default). Turning it on plays one soft tick. From then on, quiet effects follow what he does: a soft chime when the dialog opens, a paper tick on a choice, air when he is thrown, a thud when he lands on the floor, cloth brushes when he dusts himself off, a soft step when he lands a jump, a mug clink, a page turn, a few keystrokes.

**Acceptance:**
1. The button has a constant accessible name and carries its state in `aria-pressed`; 44 × 44 px.
2. The choice persists across reloads and languages (`localStorage`).
3. No audio context exists before the visitor turns sound on. After a reload with sound on, audio starts only at the first click or key press on the page.
4. Effects are short (≤ 0.6 s) and quiet (each layer ≤ 0.3 gain, master 0.45), and stop while the tab is hidden. Turning sound off puts the audio to sleep.

### US2 — Adham's voice, later (P3)

**Acceptance:**
1. `playVoiceLine(id, locale)` plays `/audio/voice/{locale}/{id}.mp3` through the same switch and volume, only for ids listed in `VOICE_LINES`.
2. `VOICE_LINES` is empty until Adham records the lines: nothing is fetched today.

## Requirements

- **FR-001** Sound is off by default, opt-in, persisted (US1).
- **FR-002** No autoplay: nothing is created before an explicit visitor action (US1).
- **FR-003** Effects are synthesized in the browser (tones and filtered noise): no files, no licences, no new dependency, $0.
- **FR-004** The voice player exists and plays only recorded, listed lines (US2).
- **FR-005** Bilingual label (`companion.soundLabel`).

## Success criteria

- **SC-001** `tests/unit/sound.test.ts`: every cue within the length and volume limits; preference off by default; no voice lines listed.
- **SC-002** `tests/e2e/us12-sound.spec.ts` (both locales): off by default, no audio context on load, one after opting in, still on after reload, and silent until the first key press.

## Out of scope

- Recording or listing voice lines (needs Adham), mouth flaps synced to the voice.
- Music or ambient room sound.
