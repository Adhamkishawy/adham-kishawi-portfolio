# Studio art — provenance

Every generated image served from `public/studio/` is listed here with the tool and the date
(docs/rnd/05-studio-day-direction.md §7, specs/005-studio-immersion/studio-day.md §4).

## `day/` — "A Day in the Studio" light plates (placeholder spike art)

| File | Source | Tool | Date |
| --- | --- | --- | --- |
| `day/wide-morning.webp` | `art/005-spike/studio-wide-morning.png` (1344 × 756) | Generated with Antigravity's image generator (Gemini image model, "Nano Banana"); style reference `public/studio/hero-studio-day.jpg`; converted to WebP (Pillow, quality 82) | 2026-12-16 |
| `day/wide-golden.webp` | `art/005-spike/studio-wide-golden.png` (1344 × 756) | Same tool; references `hero-studio-day.jpg` + `studio-wide-morning.png` (layout lock); converted to WebP (Pillow, quality 82) | 2026-12-16 |
| `day/wide-noon.webp` | `art/005-plates/studio-wide-noon.png` (1344 × 756) | Same tool; references `studio-wide-morning.png` (layout lock) + `studio-wide-golden.png`; lighting-only variant (try 3, Sobel edge correlation 0.999 vs morning); converted to WebP (Pillow, quality 82) | 2026-12-17 |
| `day/wide-dusk.webp` | `art/005-plates/studio-wide-dusk.png` (1344 × 756) | Same tool and references; try 1, Sobel 0.979, 0 px shift; WebP quality 82 | 2026-12-17 |
| `day/wide-night.webp` | `art/005-plates/studio-wide-night.png` (1344 × 756) | Same tool and references; desk lamp on; try 1, Sobel 0.950, 0 px shift; WebP quality 82 | 2026-12-17 |

Prompts, tries and the alignment checks are recorded in `art/005-spike/NOTES.md` and `art/005-plates/NOTES.md`. These two plates
are the spike placeholders: the final plates (§4 of the build plan) replace them under the same
file names.

### Upscaling (2026-12-17)

The five `day/wide-*.webp` plates are 3200 × 1800: each 1344 × 756 source PNG above was upscaled 4×
locally with Real-ESRGAN (`realesrgan-ncnn-vulkan` 20220424, model `realesrgan-x4plus`, official
release `xinntao/Real-ESRGAN` v0.2.5.0, BSD-3-Clause), resized to 3200 × 1800 (Lanczos) and saved as
WebP quality 72. The original-resolution conversions are kept as `day/wide-*-sm.webp` (1344 × 756,
quality 82) for small viewports.

## Hero figure

| File | Source | Tool | Date |
| --- | --- | --- | --- |
| `adham-hero-figure.webp` | `art/005-hero-figure/adham-standing-mug.png` (832 × 1248) | Generated with Antigravity's image generator (Gemini image model, "Nano Banana") from the owner's own reference photos, with his consent; cut out of the paper background (flood fill + soft contact shadow) and saved as WebP with alpha, quality 88; 608 stray paper pixels near the feet removed afterwards | 2026-12-17 |

Prompts and tries: `art/005-hero-figure/NOTES.md`.
