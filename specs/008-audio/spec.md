# Feature Specification: 008 — Companion sound (infrastructure)

**Feature Branch**: `007b-alive-motion` (built on the 007b branch: it hooks into the companion's activities and dialog; merged with it)

**Created**: 2026-12-23

**Status**: Implemented

**Input**: `docs/rnd/00-decisions.md`, "Voice" row: Adham's own recorded lines (~20–40 short reactions per language) plus free SFX; **muted by default; opt-in toggle**; long dialogue stays text bubbles; never put generated text in his voice. "Audio" row: raw Web Audio wrapper (or Howler). "Accessibility" row: no autoplay audio. Adham's mandate of 2026-12-23: finish every planned feature; his voice recordings come later.

## Scope

This feature ships the sound system, the effects and the companion's spoken lines.

**Removed 2026-12-28 (Adham):** the companion makes no sound at all: no voice, no effects, no switch. The code, clips and their tests are deleted (branch `015-companion-guide`); everything below is history.

**Amendment 2026-12-25 (Adham):** "any clear voice is fine" — the voice does not have to be his, and no clone of his voice is made. The greeting and the four reaction lines are spoken by an open voice (Chatterbox Multilingual, MIT; reference speaker CMU ARCTIC "rms", free licence) generated in `.github/workflows/voice-lines.yml` from `scripts/voice/lines.json`. A clip plays only while the bubble shows the default line it was made from (`src/lib/companion-voice.ts`): text edited in the CMS stays silent rather than mismatched.

## User scenarios

### US1 — Turn sound on, and the companion is heard (P1)

**What the visitor sees:** in the companion's dialog, a speaker button ("Sound effects", off by default). Turning it on plays one soft tick. From then on, quiet effects follow what he does: a soft chime when the dialog opens, a paper tick on a choice, air when he is thrown, a thud when he lands on the floor, cloth brushes when he dusts himself off, a soft step when he lands a jump, a mug clink, a page turn, a few keystrokes.

**Acceptance:**
1. The button has a constant accessible name and carries its state in `aria-pressed`; 44 × 44 px.
2. The choice persists across reloads and languages (`localStorage`).
3. No audio context exists before the visitor turns sound on. After a reload with sound on, audio starts only at the first click or key press on the page.
4. Effects are short (≤ 0.6 s) and quiet (each layer ≤ 0.3 gain, master 0.45), and stop while the tab is hidden. Turning sound off puts the audio to sleep.

### US2 — The companion speaks (P3)

**Acceptance:**
1. `playVoiceLine(id, locale)` plays `/audio/voice/{locale}/{id}.mp3` through the same switch and volume, only for ids listed in `VOICE_LINES`.
2. `VOICE_LINES` lists the greeting and the four reactions (`throwAngry`, `dustOff`, `yawnNight`, `shadesOn`) in both languages; each has its clip under `public/audio/voice/{en,ar}/`.
3. The greeting plays when the dialog opens; a reaction plays when its bubble shows. Nothing plays while sound is off, and a new line cuts the one before.

## Requirements

- **FR-001** Sound is off by default, opt-in, persisted (US1).
- **FR-002** No autoplay: nothing is created before an explicit visitor action (US1).
- **FR-003** Effects are synthesized in the browser (tones and filtered noise): no files, no licences, no new dependency, $0.
- **FR-004** The voice player plays only listed lines, and only while the shown text is the line the clip was made from (US2).
- **FR-005** Bilingual label (`companion.soundLabel`).

## Success criteria

- **SC-001** `tests/unit/sound.test.ts`: every cue within the length and volume limits; preference off by default; every listed voice line has its small clip in both languages; a listed line plays once fetched and cuts the previous one. `tests/unit/companion-voice.test.ts`: text-to-clip matching.
- **SC-002** `tests/e2e/us12-sound.spec.ts` (both locales): off by default, no audio context on load, one after opting in, still on after reload, and silent until the first key press.

## Out of scope

- A clone of Adham's voice (dropped 2026-12-25), mouth flaps synced to the voice, voice for the tour steps (long text stays in bubbles).
- Music or ambient room sound.
