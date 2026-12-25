# Furniture Layer Art Notes (`art/010-into-the-painting/`)

Style lock reference: `art/005-spike/studio-wide-morning.png`
Key background colour: flat pure magenta (`#FF00FF`)

---

## 1. `desk.png`
- **Status:** Saved (prior run)
- **Pixel size:** `1248 × 832` (3:2)
- **Prompt:** Prompt was not saved (generated in an earlier session).

---

## 2. `chair.png`
- **Status:** Saved (prior run)
- **Pixel size:** `832 × 1248` (2:3)
- **Prompt:** Prompt was not saved (generated in an earlier session).

---

## 3. `bookcase.png`
- **Status:** Saved (prior run)
- **Pixel size:** `832 × 1248` (2:3)
- **Prompt:** Prompt was not saved (generated in an earlier session).

---

## 4. `bookcase-empty.png`
- **Status:** **Not saved** — stopped on generator quota limit (`HTTP 429 RESOURCE_EXHAUSTED`). Prior run hit 2× `HTTP 503 UNAVAILABLE` (60 s wait each) followed by `HTTP 429` (`4h21m15s` reset); this retry confirmed the quota is still exhausted (`"You have exhausted your capacity on this model. Your quota will reset after 4h18m5s."`).
- **Target aspect ratio:** `2:3` (matching `bookcase.png`, `832 × 1248`)
- **References passed:** `art/010-into-the-painting/bookcase.png` (edit target) + `art/005-spike/studio-wide-morning.png` (style lock)
- **Tries (completed images):** `0` (this run: 1 attempted call → HTTP 429; combined with prior run: 0 completed images)
- **Prompt attempted (for reuse after quota reset):**
```text
Edit the provided bookcase illustration (`bookcase.png`) while keeping the exact art style of `studio-wide-morning.png` (hand-drawn warm dark-brown ink outlines, soft gouache/watercolour washes, light paper texture, muted warm palette, calm editorial storybook look). Keep the EXACT same tall wooden bookcase in the EXACT same size, proportions, viewing angle, margins, and pixel position on the 2:3 canvas—do not move, resize, crop, tilt, or reshape the bookcase, outer vertical rails, top cap, bottom kickplate base, or any of the six horizontal shelf boards. Completely REMOVE every single object from all six shelves: remove every standing and stacked book on shelves 1, 2, 3, 4, 5, and 6; remove the potted trailing plant on shelf 2 and every single hanging vine and leaf crossing shelves 2, 3, and 4; and remove the small blue-grey vase, cream bowl, and two-tone ceramic pitcher on shelf 4. All six shelf compartments must be 100% EMPTY bare wood from top to bottom. Fill the newly exposed interior of every empty compartment cleanly with the continuous warm medium-brown wooden back panel, matching hand-painted wood grain washes, a soft warm shadow tucked directly beneath each horizontal shelf board, and soft daylight illumination coming from the left (slightly deeper warm shadow along the inner left vertical side wall of each compartment, softly lit inner right vertical side wall and shelf top surfaces). Keep the background one perfectly flat, solid, uniform pure magenta (#FF00FF) across the entire background—no cast shadow, no drop shadow, no floor, no wall, no texture, no paper grain on the magenta, no gradient, no vignette, no glow. Strictly NO magenta or pink anywhere on the bookcase. Completely empty shelves: no books, no plants, no vines, no leaves, no pottery, no vases, no bowls, no clutter, no text, no letters, no numbers, no logos, no people, no animals. Not 3D render, not photo, not flat vector, not anime.
```

---

## 5. `rug-top.png`
- **Status:** Saved (`art/010-into-the-painting/rug-top.png`)
- **Pixel size:** `1248 × 832` (3:2)
- **References passed:** `art/005-spike/studio-wide-morning.png`
- **Tries:** `1`
- **Margins:** Left `5.4%`, Right `5.4%`, Top `8.3%`, Bottom `8.1%` (including fringes)
- **Honest visible defects:**
  - Fringe ends are rendered as knotted tassel tufts rather than the simpler single-strand straight fringe lines visible in the wide studio painting (still harmonious with the storybook style, just slightly more detailed).
  - The generator outputs JPEG internally before lossless conversion to PNG, so the background measures RGB `(255, 1, 253)` rather than exact `(255, 0, 255)` (consistent with `bookcase.png` at `(254, 0, 254)`), and tiny magenta chroma-key halo pixels may sit in the narrow gaps between individual tassel strands and will need gentle edge spill suppression during matting.
  - Top/bottom margins are ~8% rather than ~5% because the rug's natural rectangle is slightly wider (~1.6:1) than the 3:2 canvas while keeping ~5.4% left/right margin on the fringed ends.
- **Exact winning prompt:**
```text
Hand-painted 2D storybook illustration matching the exact art style, line weight, gouache/watercolour texture, and muted warm palette of the reference studio painting. Isolate ONLY the woven beige rug from under the desk in the reference painting, redrawn larger and complete from an exact 90-degree straight-down orthographic top-down plan view (bird's-eye view, completely flat, zero perspective distortion). The rug is a true horizontal rectangle with perfectly parallel straight top and bottom long edges and perfectly parallel vertical left and right short edges (not a trapezoid, no tilt, no angled view). It faithfully matches the reference rug's design and colours: warm pale oatmeal-cream and light sand beige woven fabric with subtle lengthwise horizontal woven ridges and fine texture, a neat bound border framing all four sides with a subtle slightly darker warm taupe-beige inner frame stripe, and fine short hand-drawn cream-beige fringe tassels along both the left and right short ends. Hand-drawn warm dark-brown ink outlines, soft gouache/watercolour washes, subtle paper grain texture inside the rug, calm editorial storybook look, very soft daylight illumination from the left. Centered cleanly in the 3:2 frame with an even margin of about 5% on all four sides (including the fringes). Background MUST be one completely flat, solid, uniform pure magenta (#FF00FF) colour across the entire background—no cast shadow, no drop shadow, no floor, no wood planks, no wall, no texture, no paper grain on the magenta, no gradient, no vignette, no glow. Strictly NO magenta or pink anywhere on the rug or fringes. No desk, no chair, no furniture legs, no text, no letters, no numbers, no logos, no people, no animals. Not 3D render, not photo, not flat vector, not anime.
```
