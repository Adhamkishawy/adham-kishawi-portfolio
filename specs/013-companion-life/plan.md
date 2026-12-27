# Plan: The Small Companion Has a Life

| Part | Where |
|---|---|
| One table of acts: stance, frames, places, season, touch | `src/lib/companion-acts.ts` |
| Reading the page: ledges, words not to cover, things to touch | `src/lib/companion-stage.ts` |
| States (`'act'`, `PLAY_ACT`) | `src/lib/companion-dock.ts` |
| Choosing, fetching ahead, playing | `src/components/companion/CompanionDock.tsx` |
| Drawing the frames | `src/components/companion/MascotWarpCanvas.tsx` |
| Cutting the painted sheets | `art/014-companion-life/process_acts.py` |

Acts are painted (briefs `art/briefs/014-*.txt`), not rigged: a frame or two each, with the same
breath and settling for all (`actLife`). The page asks him with `askCompanion(id)`; it does not
know whether he is there. No new dependencies.
