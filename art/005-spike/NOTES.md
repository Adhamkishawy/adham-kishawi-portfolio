# 007 Art Consistency Spike — Generation Notes

All three images were generated with the `image-generator` subagent (`generate_image` tool, powered by Nano Banana; the exact underlying model version identifier is not exposed in tool metadata). Because `generate_image` emits `.jpg` files into the conversation artifact directory, each accepted output was converted to `.png` via Pillow (`PIL.Image.save(..., "PNG")`) and saved into `art/005-spike/`.

> **Aspect ratio note:** `generate_image` supports `1:1`, `2:3`, `3:2`, `3:4`, `4:3`, `9:16`, and `16:9`. It does **not** support `21:9`, so images A and B were generated at `16:9` (`1344 × 756`).

---

## A) `art/005-spike/studio-wide-morning.png`

- **Tool / Model:** `generate_image` (Nano Banana, invoked via `image-generator` subagent)
- **Aspect Ratio:** `16:9` (`21:9` unsupported by tool)
- **Output Pixel Size:** `1344 × 756` (PNG)
- **Tries:** `2`
  - *Try 1* was rejected because it introduced angled perspective side walls, an Apple logo on the monitor chin, horizontal text-like lines on a corkboard card, and 6 wall frames instead of 4.
  - *Try 2* fixed all four issues and was accepted.
- **Reference Images Passed:**
  1. `art/style-reference/hero-studio-day.jpg` (style reference)
- **Exact Prompt Used (Try 2 — Accepted):**

```text
Wide panoramic straight-on flat architectural room elevation illustration of a small, cozy web developer's home studio arranged left to right along ONE single long straight-on cream wall (#F7F3EC) facing the camera directly (no side walls angled in perspective, just one long continuous cream back wall and a warm honey-wood plank floor along the bottom). Painted in the exact same hand-drawn storybook illustration style as the reference image: soft hand-drawn warm dark-brown ink outlines (not pure black), gentle cel-shading with soft gouache and watercolor gradients, light watercolor paper texture, muted warm palette of honey oak wood, cream walls, sage-green plants, pale dusty-blue sky, and small accents of muted brick red, ochre, and navy. Calm, cozy, slightly storybook editorial illustration — NOT 3D, NOT photorealistic, NOT flat vector, NOT anime.

Full straight-on room elevation shown left to right along the single long cream wall:
1. Far left on the main cream wall: a tall white-framed double-hung sash window facing straight-on, looking out at pale muted city rooftops and a bare winter tree against a soft cool morning dusty-blue sky. Directly in front of the window is a honey-wood desk resting on a simple muted woven rug on the wooden floor. On the desk from left to right: a small potted sage-green plant in a cream ceramic pot, a tan hardcover notebook with a dark pen resting on top, a generic unbranded silver iMac-style monitor on a curved silver stand (completely blank smooth silver chin with NO Apple logo or any brand mark) with a clean flat empty dark-navy screen (#1B2440, no text, no icons, no logos), a compact white wireless keyboard in front of the monitor, a white mouse on a rounded tan mouse mat, a cream coffee mug (no steam), and an articulated brass architect desk lamp on a jointed arm (the desk lamp is completely OFF, unlit, no glow).
2. Center-left, next to the desk against the same cream wall: a tall honey-wood bookshelf reaching from the floor to near the ceiling, stocked with neatly arranged books with completely blank spines in muted brick red, navy, ochre, dusty blue, and cream, plus a trailing sage-green vine plant in a terracotta pot and a few small simple ceramic objects.
3. Center-right, mounted on the same cream wall: a wooden-framed cork board with several completely blank plain off-white paper cards pinned to it (strictly zero writing, zero horizontal lines, zero scribbles, zero letters — just empty blank paper rectangles) with a thin string path running between the pins.
4. Right of the cork board on the same cream wall: a small tasteful cluster of exactly four items total — blank framed postcards and simple empty wooden picture frames hanging on the wall (completely blank cream/pastel surfaces inside, no text or figures, count of four total).
5. Far right on the same cream wall: a paneled wooden front door facing straight-on with a simple brass handle, a clean wall-mounted mailbox beside it (no text or numbers), and a wall coat hook holding a casual beige jacket.

Lighting: soft cool morning daylight entering from the tall window on the left, casting gentle elongated cool shadows toward the right across the desk, floor, and wall. The brass desk lamp is OFF.

Strict constraints: absolutely NO text, NO letters, NO numbers, NO logos (not even on the monitor chin), NO horizontal lines on papers, NO watermark, NO signature, NO people, NO animals. Do not mirror the reference image; compose a full wide straight-on single-wall room elevation.
```

---

## B) `art/005-spike/studio-wide-golden.png`

- **Tool / Model:** `generate_image` (Nano Banana, invoked via `image-generator` subagent)
- **Aspect Ratio:** `16:9` (matching A; `21:9` unsupported by tool)
- **Output Pixel Size:** `1344 × 756` (PNG)
- **Tries:** `1`
- **Reference Images Passed:**
  1. `art/style-reference/hero-studio-day.jpg` (style reference)
  2. `art/005-spike/studio-wide-morning.png` (room layout & object placement lock)
- **Alignment Check vs A:** Edge-map Pearson correlation `0.9877` overall (`0.9868`–`0.9905` across all five room zones).
- **Exact Prompt Used (Try 1 — Accepted):**

```text
Exact same straight-on wide panoramic interior room illustration, exact same composition, framing, and object placement as the second reference image (studio-wide-morning.png), painted in the exact same hand-drawn storybook gouache and watercolor style as the first reference image (hero-studio-day.jpg): soft hand-drawn warm dark-brown ink outlines (not black), gentle cel-shading with soft gradients, light watercolor paper feel, warm muted palette. NOT 3D, NOT photorealistic, NOT flat vector, NOT anime.

KEEP EVERY SINGLE OBJECT IN THE EXACT SAME POSITION, SHAPE, AND COUNT AS studio-wide-morning.png — NOTHING MOVES, NOTHING IS ADDED, NOTHING DISAPPEARS:
1. Far left: the same tall white-framed double-hung sash window with the same city rooftops and bare winter tree outside, the same honey-wood desk, same wooden desk chair, same woven rug underneath, same small potted plant on the left, same tan notebook with pen, same unbranded silver iMac-style monitor with blank smooth silver chin (NO logo) and clean flat dark-navy screen (#1B2440, no text, no icons), same compact white keyboard, same white mouse on rounded tan mat, same cream coffee mug (no steam), and same articulated brass desk lamp (STILL COMPLETELY OFF, unlit, no glow).
2. Center-left: the same tall 6-shelf wooden bookshelf with the same blank-spine books in the same colors/order, same trailing sage-green plant in terracotta pot, and same small ceramic vase, bowl, and pitcher.
3. Center-right: the same wooden-framed cork board with the same six completely blank pinned paper cards (no writing, no lines) and thin string path between pins.
4. Right of cork board: the same four completely blank wooden wall frames in the same 2x2 cluster, with the same wall-mounted wooden mailbox below the lower-right frame (no text or numbers).
5. Far right: the same paneled wooden front door with brass handle on left, and the same two-hook wooden coat rack holding the same beige jacket on the far right.

ONLY THE LIGHTING CHANGES TO GOLDEN HOUR:
- The sky outside the window changes to a warm glowing orange-pink and soft apricot golden-hour sunset sky, with the distant city rooftops and bare winter tree bathed in warm golden haze.
- Warm low-angle amber golden-hour sunlight streams diagonally through the tall window from the left, bathing the desk, wooden floor, rug, cream wall, bookshelf, cork board, frames, and door in rich warm amber-peach sunlight.
- Cast noticeably longer, softer warm-tinted golden-hour shadows stretching further to the right from the desk, chair, bookshelf, cork board, frames, mailbox, door frame, and hanging jacket.
- The brass desk lamp on the desk remains completely OFF (unlit, no lamp glow).

Strict constraints: absolutely NO text, NO letters, NO numbers, NO logos, NO watermark, NO signature, NO people, NO animals. Do not mirror the reference image.
```

---

## C) `art/005-spike/station-monitor-closeup.png`

- **Tool / Model:** `generate_image` (Nano Banana, invoked via `image-generator` subagent)
- **Aspect Ratio:** `16:9`
- **Output Pixel Size:** `1344 × 756` (PNG)
- **Tries:** `1`
- **Reference Images Passed:**
  1. `art/style-reference/hero-studio-day.jpg` (style reference)
  2. `art/005-spike/studio-wide-morning.png` (desk & room consistency reference)
- **Screen Flatness Check:** Sampled display interior mean RGB `(29.4, 36.6, 61.3)` = `#1D253D` (target `#1B2440` = `(27, 36, 64)`), channel std dev `(1.04, 1.17, 1.39)` — flat matte dark navy with no UI, no glare/reflections, and no text.
- **Exact Prompt Used (Try 1 — Accepted):**

```text
Close-up illustration of the web developer's desk workstation centered on the monitor, viewed straight-on from slightly above, matching the exact same objects, placement, morning light, and hand-drawn storybook gouache/watercolor style as the two reference images (hero-studio-day.jpg and studio-wide-morning.png): soft hand-drawn warm dark-brown ink outlines (not black), gentle cel-shading with soft watercolor/gouache gradients, light paper texture, muted honey wood, cream walls (#F7F3EC), sage plant, dusty blue morning sky. Calm, cozy storybook illustration — NOT 3D, NOT photorealistic, NOT flat vector, NOT anime.

Foreground and desk details (matching studio-wide-morning.png):
- Center: the same generic unbranded silver iMac-style monitor on its curved silver aluminum stand, occupying a prominent central portion of the 16:9 frame (viewed straight-on from slightly above so the screen is clean and nearly frontal). Its silver chin is completely smooth and blank with NO Apple logo or any mark.
- MONITOR SCREEN (CRITICAL): The entire rectangular display inside the dark thin bezel MUST be ONE SINGLE COMPLETELY FLAT, SOLID, UNIFORM, EMPTY DARK-NAVY COLOR (#1B2440) — strictly NO UI, NO windows, NO code, NO icons, NO glare, NO diagonal light reflections, NO color gradient, NO smudges, and NO text. Just a completely flat matte solid #1B2440 navy rectangle.
- Directly in front of the monitor on the honey-wood desk: the same compact white wireless keyboard (completely blank unprinted keys, NO letters or symbols) and to its right the same white wireless mouse resting on the rounded tan mouse mat.
- Left side of the desk: the same small potted sage-green plant in a cream ceramic pot, and the same closed tan hardcover notebook with a dark elastic strap and dark pen resting on top.
- Right side of the desk: the same cream ceramic coffee mug (empty/no steam, no text) and the same articulated brass architect desk lamp on a jointed arm leaning slightly inward — the lamp is completely OFF (unlit, no bulb glow).
- Background behind the desk and monitor: the lower part of the same tall white-framed sash window showing pale dusty-blue morning sky, muted pale grey-blue city rooftops, and bare winter tree branches outside, framed by the warm cream studio wall (#F7F3EC).

Lighting: soft cool morning daylight from the window behind the desk, casting gentle soft shadows forward and slightly right, matching studio-wide-morning.png. Desk lamp is OFF.

Strict constraints: absolutely NO text, NO letters (not even on keyboard keys), NO numbers, NO logos (not on the monitor chin), NO screen UI, NO screen reflections or glare, NO watermark, NO signature, NO people, NO animals. Do not copy or mirror hero-studio-day.jpg's angled 3/4 view; compose a fresh centered close-up from slightly above matching studio-wide-morning.png.
```
