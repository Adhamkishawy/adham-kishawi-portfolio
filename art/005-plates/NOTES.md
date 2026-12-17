# 005 light plates (noon, dusk, night)

Generated 2026-12-17 by Antigravity CLI (`agy`, image generator "Nano Banana") from the brief
recorded with the session. Each generation passed two references:
`art/005-spike/studio-wide-morning.png` (layout lock) and `art/005-spike/studio-wide-golden.png`
(proof of a lighting-only change), reusing the golden-hour prompt structure in
`art/005-spike/NOTES.md` ("exact same composition ... ONLY THE LIGHTING CHANGES").

| File | Size | Tries | Kept | Alignment vs morning (Sobel edge Pearson) |
| --- | --- | --- | --- | --- |
| `studio-wide-noon.png` | 1344 × 756 | 3 | try 3 (tries 1–2 were nearly identical to morning, mean diff ≈ 1.2/255) | 0.999, 0 px shift |
| `studio-wide-dusk.png` | 1344 × 756 | 1 | try 1 | 0.979, 0 px shift |
| `studio-wide-night.png` | 1344 × 756 | 1 | try 1 (desk lamp on) | 0.950, 0 px shift |

Calibration: morning vs golden scored 0.989. The implementer's run ended before it wrote this file;
these notes were written by the orchestrator from its run log. Exact per-try prompts were not saved.
