# Implementation plan: 008 — Companion sound

**Spec**: [spec.md](./spec.md)

## Approach

1. **Engine:** `src/lib/sound.ts` wraps Web Audio. It holds the on/off choice, creates the audio context only after a visitor's action, and builds each effect from tones and filtered noise.
2. **Voice:** short MP3 clips in `public/audio/voice/{en,ar}/`, fetched on first use, one voice at a time. `src/lib/companion-voice.ts` plays a clip only while the bubble shows the exact line it was made from.
3. **Clips:** `.github/workflows/voice-lines.yml` generates them from `scripts/voice/lines.json` with Chatterbox Multilingual (MIT) and a CMU ARCTIC reference voice. Credits: `public/audio/voice/CREDITS.txt`.

## Decisions

- No Howler and no sound files for the effects: nothing to license, nothing to download.
- No clone of Adham's voice (his decision of 2026-12-25, `docs/rnd/00-decisions.md`).

## Constitution check

Principles I to VI and VIII pass. Principle VII says the voice is only Adham's real recordings. His later decision allows an open voice, so the wording of the constitution and of `AGENTS.md` needs his approval to change. `CREDITS.txt` says the clips are generated speech and not his voice.
