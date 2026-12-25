# Studio art — provenance

Every generated image served from `public/studio/` is listed here with the tool and the date
(docs/rnd/05-studio-day-direction.md §7, specs/005-studio-immersion/studio-day.md §4).

## `day/` — "A Day in the Studio" light plates (placeholder spike art)

| File | Source | Tool | Date |
| --- | --- | --- | --- |
| `day/wide-morning.webp` | `art/005-spike/studio-wide-morning.png` (1344 × 756) | Generated with Antigravity's image generator (Gemini image model, "Nano Banana"); style reference `art/style-reference/hero-studio-day.jpg`; converted to WebP (Pillow, quality 82) | 2026-12-16 |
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

### Wall edges and floorboards (2026-12-25)

| File | Source | Tool | Date |
| --- | --- | --- | --- |
| `day/edge-*.webp`, `day/edge-*-left.webp` | The outermost columns of the five `day/wide-*.webp` plates, so the wall runs on past the painting | `scripts/generate-wall-edges.py` | 2026-12-25 |
| `floor/*` | Skirting and floorboards cut from `day/wide-morning.webp` and `day/wide-night.webp`, mirrored once so they repeat under the footer | `scripts/generate-floor-tiles.py` | 2026-12-25 |

No new picture was generated for these.

## Hero figure

| File | Source | Tool | Date |
| --- | --- | --- | --- |
| `adham-hero-figure.webp` | `art/005-hero-figure/adham-standing-mug.png` (832 × 1248) | Generated with Antigravity's image generator (Gemini image model, "Nano Banana") from the owner's own reference photos, with his consent; cut out of the paper background (flood fill + soft contact shadow) and saved as WebP with alpha, quality 88; 608 stray paper pixels near the feet removed afterwards | 2026-12-17 |

Prompts and tries: `art/005-hero-figure/NOTES.md`.

## Painted companion poses (feature 006)

| File | Source | Tool | Date |
| --- | --- | --- | --- |
| `poses/monitor.webp` | `art/006-poses/adham-tablet.png` (832 × 1248) | Generated with Antigravity's image generator (Gemini image model, "Nano Banana") from the approved hero figure, the painted portrait and the owner's own reference photo, with his consent; cut out of the paper background and saved as WebP with alpha | 2026-12-17 |
| `poses/shelf.webp` | `art/006-poses/adham-reading.png` (832 × 1248) | Same pipeline | 2026-12-17 |
| `poses/board.webp` | `art/006-poses/adham-pinning.png` (832 × 1248) | Same pipeline | 2026-12-17 |
| `poses/frames.webp` | `art/006-poses/adham-looking.png` (832 × 1248) | Same pipeline | 2026-12-17 |
| `poses/door.webp` | `art/006-poses/adham-leaving.png` (832 × 1248) | Same pipeline | 2026-12-17 |

Cut-out steps, placement boxes, prompts and tries: `art/006-poses/NOTES.md`. The reference photos stay private in `references/` and are never published.

## Living painted companion sprites (feature 007 v2)

| File | Source | Tool | Date |
| --- | --- | --- | --- |
| `mascot/idle.webp`, `mascot/idleBlink.webp`, `mascot/wave.webp` | `art/007-mascot-sheet/sheet-1-core.png` (1344 × 756) | Generated with Antigravity's image generator (Gemini image model, "Nano Banana") with owner consent; border-cut & normalized to `240 × 320` RGBA WebPs (`idleBlink` pixel-aligned closed eyelids) | 2026-12-18 |
| `mascot/walkA.webp`, `mascot/walkB.webp`, `mascot/walkC.webp` | `art/007-mascot-sheet/sheet-4-walk.png` (1344 × 756) | Same pipeline (matched 3-frame stride: contact, passing, heel-lift) | 2026-12-18 |
| `mascot/grabbed.webp`, `mascot/jumpFall.webp`, `mascot/angry.webp`, `mascot/dustOff.webp` | `art/007-mascot-sheet/sheet-2-physics.png` (1344 × 756) | Same pipeline | 2026-12-18 |
| `mascot/sitLaptop.webp`, `mascot/sitCoffee.webp`, `mascot/sitBook.webp`, `mascot/coolGuide.webp` | `art/007-mascot-sheet/sheet-3-living.png` (1344 × 756) | Same pipeline (perch thigh anchor `anchorRatio = 0.705`) | 2026-12-18 |
| `mascot/crouchDown.webp`, `mascot/sitFloorLaptopA.webp`, `mascot/sitFloorLaptopB.webp`, `mascot/sitFloorCoffee.webp` | `art/007-mascot-sheet/sheet-5-floor-life.png` (1344 × 756) | Same pipeline (floor living transition, typing A/B, coffee sip) | 2026-12-18 |
| `mascot/fallOnFloor.webp`, `mascot/getUpPush.webp`, `mascot/dustOffB.webp`, `mascot/yawnStretch.webp` | `art/007-mascot-sheet/sheet-6-actions.png` (1344 × 756) | Same pipeline (throw tumble, push-up recovery, dustOff B, evening stretch) | 2026-12-18 |
| `mascot/glassesReach.webp`, `mascot/sitFloorBookA.webp`, `mascot/sitFloorBookB.webp`, `mascot/waveB.webp` | `art/007-mascot-sheet/sheet-7-sunglasses.png` (1344 × 756) | Same pipeline (2D component-extracted; shades transition, page-flip A/B, wave B; `168.1 KB` total across 26 sprites) | 2026-12-18 |

Cut-out normalization, anchor geometry, and byte budgets: `art/007-mascot-sheet/NOTES.md`.

## About page

| File | Source | Tool | Date |
| --- | --- | --- | --- |
| `/images/adham-portrait.webp` (served from `public/images/`) | `art/005-portrait/adham-portrait-photo.png` (864 × 1080) | Generated with Antigravity's image generator (Gemini image model, "Nano Banana") from the owner's own reference photos, with his consent; the owner chose this photo-like version (2026-12-16); converted to WebP | 2026-12-16 |
| `comic/panel-desk.webp`, `comic/panel-night.webp`, `comic/panel-portrait.webp`, `comic/inset-keyboard.webp`, `comic/inset-sketch.webp` | Illustrated-story panels for the About scroll comic | Added by the owner with his own redesign (commit `11fa271`); converted from JPEG to WebP on 2026-12-25 (the originals are in the git history); the generating tool and prompts were not recorded in the repo — **owner to confirm the source** | 2026-12-16 |

Prompts and tries for the portrait: `art/005-portrait/NOTES.md`.
