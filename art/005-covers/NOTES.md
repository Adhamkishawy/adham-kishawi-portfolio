# 005 Project Card Cover Illustrations — Generation Notes

Generated 2026-12-17 via the `image-generator` subagent (`generate_image` tool, powered by Nano Banana / server model `gemini-nano-banana-3`). Because `generate_image` outputs `.jpg` files at its maximum `16:9` resolution (`1344 × 756`), accepted outputs are converted losslessly to `.png` via Pillow (`PIL.Image.save(..., "PNG", optimize=True)`).

---

## A) `art/005-covers/cover-control-panel.png`

- **Status:** Completed and saved
- **Tool / Model:** `generate_image` (Nano Banana / `gemini-nano-banana-3`, invoked via `image-generator` subagent)
- **Aspect Ratio:** `16:9` (largest size supported by tool)
- **Output Pixel Size:** `1344 × 756` (PNG, converted from `multi_tenant_desk_triptych_1797486612870.jpg`)
- **Tries:** `1` (additional refinement tries were blocked by image-generation quota exhaustion — see Image B below)
- **Reference Images Passed:**
  1. `art/005-spike/studio-wide-morning.png` (style reference)
- **Why Kept:**
  - Matches `studio-wide-morning.png` closely in line weight (soft warm dark-brown ink outlines, not pure black), gentle cel shading, watercolor/gouache washes, subtle paper grain, cream `#F7F3EC` wall, honey-wood desk, sage, dusty blue, warm ochre/brass, and cobalt `#27429E`.
  - Cleanly executes every requested element: three unbranded framed tabletop panels side by side like a triptych (storefront, customer portal, staff console — each with a distinct soft abstract block layout), a brass key ring with three keys, a tidy stack of blank color-tabbed folders, and gentle morning daylight from the left casting soft shadows to the right.
  - Strictly zero readable text, letters, numbers, UI labels, logos, watermarks, or people.
  - Symmetrical and safe for a 16:10 center crop (`1210 × 756`, trimming 67 px per side): the outer panel frames span `x = 103..1240`, leaving 36 px left and 37 px right breathing room after cropping, plus ample calm cream wall above.
  - Minor note: the folder stack reads slightly closer to one thick multi-tabbed folder/notebook than several loose stacked folders, and the panels look softly lit/matte rather than brightly glowing — a Try 2 could have explored slightly more breathing room on the sides and more separated folders if quota had remained, though Try 1 is already strong and publication-ready.
- **Exact Prompt Used (Try 1 — Kept):**

```text
Editorial still-life book-cover illustration painted in the exact same hand-painted storybook gouache and watercolor style as the reference image: soft hand-drawn warm dark-brown ink outlines (never harsh black), gentle cel shading with soft gouache and watercolor washes, light natural watercolor paper texture, calm mature magazine spot illustration feel. Warm muted palette matching the reference: warm cream wall (#F7F3EC), honey oak wood desk, muted sage green, dusty blue, soft warm ochre/brass, and a restrained touch of rich cobalt blue (#27429E). NOT 3D, NOT photorealistic, NOT flat vector, NOT anime, NOT cartoonish. No people, no hands, no animals.

Scene — a multi-tenant software platform told as a quiet, orderly desk still life (viewed from slightly above in a calm, nearly straight-on tabletop perspective):
- On a warm honey-wood desk against a calm, clean cream plaster wall (#F7F3EC), three small, slim, unbranded framed tabletop display panels stand neatly side by side like an architectural triptych with modest breathing space between them (simple thin wood-and-cream or muted metal frames on tidy little stands, completely blank bezels with zero logos).
- Each panel glows gently with a DIFFERENT soft, purely abstract geometric composition of flat muted color blocks and a few clean thin horizontal dividing lines — strictly an illustration of calm layout blocks, NEVER a real screenshot, and strictly ZERO text, ZERO letters, ZERO numbers, ZERO icons, ZERO labels:
  1. Left panel (storefront mood): pale cream screen with a soft dusty-blue rectangular banner block at top and three neat small rounded square color blocks below in sage, ochre, and muted terracotta.
  2. Center panel (customer portal mood): pale cream screen with a calm cobalt-blue (#27429E) top bar and two clean stacked soft-cream and pale-sage card rectangles below with thin divider lines.
  3. Right panel (staff console mood): muted slate-blue vertical sidebar block on the left, beside three neat horizontal color strips in sage green, dusty blue, and cobalt (#27429E) on a pale cream ground.
- On the honey-wood desk surface in front of and between the three panels: a simple vintage brass key ring holding three small brass keys resting neatly, and beside it a crisp, tidy stack of plain cream-and-kraft paper folders with protruding color-coded tabs in cobalt (#27429E), sage green, dusty blue, and warm ochre (completely blank solid-color tabs with zero writing or numbers).
- Composition: calm, uncluttered, balanced, conveying order, separation, and care. Leave generous open breathing room of quiet cream wall above and clean honey-wood desk surface around the left, right, and bottom margins so the composition still frames gracefully when cropped to 16:10.

Lighting: soft natural morning daylight streaming in from the left, giving gentle highlights on the left edges of the panels, brass keys, and folders, and casting soft delicate cool-warm morning shadows to the right across the honey-wood desk and cream wall.

STRICT HARD RULES: absolutely NO readable text, NO pseudo-text, NO letters, NO numbers, NO UI labels, NO logos, NO brand marks, NO watermarks, NO signatures, NO people, NO cartoonish exaggeration.
```

---

## B) `art/005-covers/cover-script-to-video.png`

- **Status:** Completed and saved
- **Tool / Model:** `generate_image` (Nano Banana / `gemini-nano-banana-3`, invoked via `image-generator` subagent)
- **Aspect Ratio:** `16:9` (largest size supported by tool)
- **Output Pixel Size:** `1344 × 756` (PNG, converted from `script_to_video_desk_still_life_try1_1797508306557.jpg`)
- **Tries:** `2` generated after quota reset (Try 1 kept over Try 2; prior `3` failed API attempts were quota/503 errors with 0 images produced)
- **Reference Images Passed:**
  1. `art/005-spike/studio-wide-morning.png` (style reference)
- **Why Kept:**
  - Matches `studio-wide-morning.png` closely in soft hand-drawn warm dark-brown ink outlines (never harsh black), gentle cel shading with watercolor/gouache washes, subtle natural paper grain, cream `#F7F3EC` wall, honey-oak desk grain, dusty blue, sage green, warm ochre/brass, and a restrained cobalt `#27429E` accent.
  - Cleanly executes every requested element from left to right: overlapping cream script pages with purely abstract wavy horizontal ink strokes, a graceful S-curving film strip with clean sprocket holes and soft painterly watercolor frames (zero edge numbers), a brushed-brass and slate-blue vintage tabletop microphone, and an unbranded tabletop screen on a simple wood/brass stand displaying a soft abstract landscape with a completely blank pale-cream subtitle bar.
  - Strictly zero readable text, pseudo-letters, numbers, UI labels, logos, watermarks, or people.
  - Stronger composition and lighting than Try 2: includes the soft diagonal golden-hour window light across both the cream plaster wall and honey-wood desk, flows the film strip cleanly off the right edge of the paper without overlap pinching, uses a cleaner pedestal stand, and frames better under a 16:10 center crop (`1210 × 756`, `x = 67..1277`) with the monitor's right edge at `x = 1259` (18 px right breathing room vs 1 px in Try 2; leftmost bottom-sheet corner at `x = 63`, keeping the entire top script page well inside).
- **Exact Prompt Used (Tries 1–2 — Try 1 Kept):**

```text
Editorial still-life book-cover illustration painted in the exact same hand-painted storybook gouache and watercolor style as the reference image: soft hand-drawn warm dark-brown ink outlines (never harsh black), gentle cel shading with soft gouache and watercolor washes, light natural watercolor paper texture, calm mature magazine spot illustration feel. Warm muted palette matching the reference: warm cream wall (#F7F3EC), honey oak wood desk, muted sage green, dusty blue, soft warm ochre/brass, and a restrained touch of rich cobalt blue (#27429E). NOT 3D, NOT photorealistic, NOT flat vector, NOT anime, NOT cartoonish. No people, no hands, no animals.

Scene — turning a written script into a short video, told as a quiet flowing desk still life from left to right (viewed from slightly above in a calm, nearly straight-on tabletop perspective):
- On a warm honey-wood desk against a calm, clean cream plaster wall (#F7F3EC):
- Left side of the desk: a few loose, lightly overlapping warm-cream paper pages suggesting a handwritten script — marked ONLY with very soft, faint, purely abstract wavy horizontal ink strokes and thin ruled lines (strictly decorative abstract horizontal strokes ONLY — ZERO readable words, ZERO letters, ZERO numbers, ZERO punctuation).
- Flowing smoothly from the right edge of the paper pages and curling gracefully across the center of the honey-wood desk: a ribbon-like strip of classic film frames in muted warm brown-charcoal borders with neat sprocket holes; each small film frame holds a soft abstract painterly color composition (gentle bands of dusty blue, warm golden ochre, sage green, and a touch of cobalt #27429E — no people, no text, no numbers along the film edge).
- Right side of the desk: the curling film strip flows toward a small, clean, unbranded tabletop screen on a simple wooden/muted-brass stand. The screen glows softly with a painterly abstract video frame (calm soft shapes of dusty blue sky, golden light, sage hills, and a deep cobalt #27429E accent — no people, no logos) with a clean, completely EMPTY pale cream horizontal rectangular subtitle bar centered near the bottom of the screen (a totally blank solid pale bar with strictly ZERO text, ZERO letters, ZERO dots).
- Resting on the desk near the screen and film strip: a small, classic vintage tabletop microphone in brushed warm brass and muted slate-blue/charcoal on a compact desk base (completely unbranded, zero logos or labels).
- Composition: calm, uncluttered, poetic, and balanced. Leave generous open breathing room of quiet cream wall above and clean honey-wood desk surface around the left, right, and bottom margins so the composition still frames gracefully when cropped to 16:10.

Lighting: warm late-afternoon golden-hour sunlight streaming in softly from the left, bathing the cream paper pages, curling film strip, honey-wood grain, vintage microphone, and small screen in gentle amber-gold highlights, casting elongated soft warm shadows toward the right across the desk and cream wall.

STRICT HARD RULES: absolutely NO readable text, NO pseudo-text, NO letters, NO numbers (not even on the film strip borders), NO UI labels, NO play buttons with text, NO logos, NO brand marks, NO watermarks, NO signatures, NO people, NO cartoonish exaggeration.
```
