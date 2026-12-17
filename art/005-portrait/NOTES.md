# Feature 007 — About Page Portraits (`art/005-portrait/`)

Generated portraits of Adham Kishawi for the About page. Both outputs are delivered as `864×1080` PNGs (exact `4:5` portrait aspect ratio).

> **Note on aspect ratio & export:** The `generate_image` tool (`gemini-nano-banana-3` / Nano Banana) supports `3:4` as its closest vertical portrait enum (not `4:5`) and outputs `864×1152` JPEG. Each kept output was losslessly converted to PNG and trimmed by `72 px` in height (from `864×1152` to `864×1080`) with zero horizontal scaling to achieve exact `4:5` framing.

---

## Image A — Painted Portrait (`adham-portrait-painted.png`)

- **File:** `art/005-portrait/adham-portrait-painted.png`
- **Tool / Model:** `image-generator` subagent → `generate_image` (Nano Banana / `gemini-nano-banana-3`)
- **Generated Size / Format:** `864×1152` JPEG (`AspectRatio: "3:4"`)
- **Final Output Pixel Size / Format:** `864×1080` PNG (`4:5`, cropped `(0, 72, 864, 1152)` from top to preserve headroom while keeping the sunglasses intact at the bottom edge)
- **Tries:** 2 tool calls total — 1st attempt failed with transient `HTTP 503 UNAVAILABLE` (no image returned); 2nd attempt succeeded and was kept (1 successful render).
- **Reference Images Passed (3 of 4 — `generate_image` enforces `maxItems: 3` on `ImagePaths`):**
  1. `references/ref-08-studio-headshot.jpg` (likeness)
  2. `references/ref-05-closeup-face.jpg` (likeness + beige jacket, white henley, and collar-clipped sunglasses)
  3. `art/style-reference/hero-studio-day.jpg` (illustration style, warm-brown ink linework, cel-shading/gouache paper texture, and `#F7F3EC` palette)
  *(Note: `references/ref-07-open-jacket-sunglasses-on.jpg` was omitted from the painted call due to the 3-image tool cap because `ref-05-closeup-face.jpg` already captures the jacket, henley, and clipped sunglasses.)*
- **Exact Prompt Sent:**
  > Head-and-shoulders to mid-chest illustrated portrait of the young Egyptian man from the three reference photos, looking directly at the viewer with a friendly, confident half-smile, facing slightly three-quarters with eyes on the camera. Preserve his exact real likeness faithfully: thick naturally curly dark brown-black hair fuller on top with neatly tapered sides, thick dark eyebrows, warm dark-brown almond eyes, friendly rounded nose, fuller rounded cheeks with subtle smile dimples, natural fuller jawline, medium warm olive skin, and light natural stubble — do not slim, age, lighten, or overly beautify his face. He wears the open beige/khaki zip-up utility jacket with shoulder epaulettes and dark zipper trim over a white button-placket henley shirt, with thin silver double-bridge squared navigator sunglasses clipped neatly to the front collar edge of his jacket (not worn on his face). Painted in the exact editorial illustration style of the studio desk reference image: clean soft warm-brown ink outlines, gentle cel-shading blended with light gouache and subtle warm paper texture, muted cozy palette built around warm off-white (#F7F3EC), soft sunlit studio window light falling from the left, and a soft, gently blurred hint of the cozy studio behind him (pale sunlit window edge on the left, warm cream wall and softly suggested wooden bookshelf with muted books and a touch of potted greenery on the right). Never copy any reference photo's pose or background 1:1. Portrait 4:5 aspect ratio. No text, no logos, no watermark, no extra people.

---

## Image B — Photographic Portrait (`adham-portrait-photo.png`)

- **File:** `art/005-portrait/adham-portrait-photo.png`
- **Tool / Model:** `image-generator` subagent → `generate_image` (Nano Banana / `gemini-nano-banana-3`)
- **Generated Size / Format:** `864×1152` JPEG (`AspectRatio: "3:4"`)
- **Final Output Pixel Size / Format:** `864×1080` PNG (`4:5`, cropped `(0, 44, 864, 1124)` — `44 px` top, `28 px` bottom)
- **Tries:** 1 (succeeded on first try and kept).
- **Reference Images Passed (all 3 likeness references):**
  1. `references/ref-08-studio-headshot.jpg`
  2. `references/ref-05-closeup-face.jpg`
  3. `references/ref-07-open-jacket-sunglasses-on.jpg`
- **Exact Prompt Sent:**
  > Natural, candid-feeling professional photographic portrait of the young Egyptian man from the three reference photos, framed head-and-shoulders to mid-chest, looking directly at the camera with a warm, friendly, confident half-smile. Preserve his exact real likeness faithfully: thick naturally curly dark brown-black hair fuller on top with neatly tapered sides, thick dark eyebrows, warm dark-brown almond eyes, friendly rounded nose, fuller rounded cheeks with subtle smile dimples, natural fuller jawline, medium warm olive skin, and light natural stubble — do not slim, age, whiten, or airbrush him; keep honest natural skin texture and pores with no heavy retouching. He wears an open beige/khaki zip-up utility jacket with shoulder epaulettes and subtle dark zipper trim over a white henley shirt, with thin silver double-bridge squared navigator sunglasses clipped neatly to the jacket's front collar (not on his face). Shot on an 85mm portrait lens with shallow depth of field; soft natural daylight entering from a window on the left creating gentle, flattering modeling across his face; warm neutral home-studio interior background softly out of focus (subtle warm cream wall and softly blurred bookshelf/wood tones, completely different from the reference photo backgrounds). Never copy any reference photo's pose or background 1:1. Portrait 4:5 aspect ratio. No text, no logos, no watermark, no extra people.
