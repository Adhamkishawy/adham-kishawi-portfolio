# Feature 007 v2 — Living Painted Companion Sheet Notes

Approved via `/grill-me` on 2026-12-18 (supersedes the earlier waist-up medallion portraits and v1 13-pose set).

## Character Lock
- **Hair:** Jet-black curly hair (`strictly NOT brown`).
- **Outfit:** Beige/khaki zip utility jacket with shoulder epaulettes, white henley tee, silver aviator/navigator sunglasses (clipped on collar by default, held in `glassesReach`, worn in `coolGuide`), dark brown trousers, black sneakers.
- **Medium:** Editorial hand-painted gouache/watercolor with clean warm ink outlines matching `adham-standing-mug.png`.

## Source Sheets (`art/007-mascot-sheet/`)
1. `sheet-1-core.png` (`1344x756`): `idle` (Col 0), `wave` (Col 1). Also derives pixel-aligned closed-eyelid `idleBlink` directly from `idle` (`x=[81,96], y=[60,66]` and `x=[112,129], y=[59,65]`).
2. `sheet-4-walk.png` (`1344x756`): matched 3-frame walk cycle — `walkA` (Col 0, wide contact stride), `walkB` (Col 1, upright passing), `walkC` (Col 3, back heel lift). Played as a distance-locked 4-beat loop (`walkA → walkB → walkC → walkB`).
3. `sheet-2-physics.png` (`1344x756`): `grabbed` (Col 0), `jumpFall` (Col 1), `angry` (Col 2), `dustOff` (Col 3).
4. `sheet-3-living.png` (`1344x756`): `sitLaptop` (Col 0), `sitCoffee` (Col 1), `sitBook` (Col 2), `coolGuide` (Col 3).
5. `sheet-5-floor-life.png` (`1344x756`): `crouchDown` (Col 0), `sitFloorLaptopA` (Col 1), `sitFloorLaptopB` (Col 2), `sitFloorCoffee` (Col 3).
6. `sheet-6-actions.png` (`1344x756`): `fallOnFloor` (Col 0), `getUpPush` (Col 1), `dustOffB` (Col 2), `yawnStretch` (Col 3).
7. `sheet-7-sunglasses.png` (`1344x756`, 2D component-extracted): `glassesReach` (Col 0), `sitFloorBookA` (Col 1), `sitFloorBookB` (Col 2), `waveB` (Col 3).

## Cutout & Normalization (`public/studio/mascot/*.webp`)
- Border flood-fill against sampled paper (`~#F7F3EC`, tolerance `23`), conservative exterior pocket removal (preserving torso shirt, coffee mug, book pages), and 0.55 px rim decontaminated feathering.
- Normalized onto `240x320` RGBA WebPs (`quality 74`, `alpha_quality 76`, `method 6`, `5.3–8.0 KB` each, `168.1 KB` total across all 26 poses).
- Anchors:
  - Standing & floor poses: shoes / seated floor base at `baselineY = 308` (`anchorRatio = 0.9625`).
  - Airborne (`grabbed`, `jumpFall`): centered in `240x320`.
  - Card-perched sitting poses (`sitLaptop`, `sitCoffee`, `sitBook`): seated thigh anchor at `anchorRatio = 0.705` so thighs sit flush on card top edges.
