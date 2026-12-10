# My Portfolio — Portfolio Mascot Character Handoff

## 1. Vision & Role
- **Purpose:** Playful, interactive 2D portfolio assistant mascot (representing the user directly) that welcomes visitors, guides them around the portfolio, and moves across the page with snappy **Hollow Knight-inspired 2D game feel** (walking, jumping, dashing, expressive jacket movement).
- **Signature Mechanic:** Wearing and taking off thin silver-rimmed double-bridge squared navigator sunglasses — when taken off, they clip onto the front collar/zipper of his beige jacket.

## 2. Locked Design Specifications
- **Chosen Base Direction:** **Concept C-v2** (`~1:3.2` Stylized Indie Mascot Pop proportions, upgraded facial likeness).
- **Art Style:** Stylized 2D Indie Illustration (smooth colored ink outlines + warm studio cel-shading, verified clean on both Light `#F8F5EE` and Dark `#10131A` UIs).
- **Likeness (`ref-01` through `ref-11`):** Thick naturally curly dark black hair (fuller on top, tapered sides), warm fuller cheeks with smile dimples, thick dark eyebrows, warm almond dark-brown eyes, friendly rounded nose, light facial stubble.
- **Exact Outfit & Signature Sunglasses:**
  - Beige/khaki zip-up utility jacket with shoulder epaulettes, dark inner zipper trim, side pockets.
  - White Henley-style shirt underneath.
  - Dark brown relaxed-fit trousers & black athletic sneakers.
  - Thin silver-rimmed double-bridge squared navigator sunglasses (worn on face OR clipped to jacket front).

## 3. Complete Folder & File Map (`D:\FULL Projects\My Portfolio`)
- `references/` — All 11 reference photos (`ref-01-*` through `ref-11-*`).
- `concepts/` — Phase 1 concepts + approved **Concept C-v2** (`concept-c-v2-likeness.png`, `concept-c-v2-turnaround.png`).
- `sprites/raw/` — Raw source strips (`sheet-jump-dash.png`, `sheet-turnaround.png`, `sheet-likeness.png`).
- `sprites/clean/` — 9 normalized `256×320` transparent RGBA cells (`idle.png`, `wave.png`, `walkStride.png`, `crouch.png`, `jumpRise.png`, `jumpFall.png`, `dash.png`, `coolIdle.png`, `coolGuide.png`), packed atlas `mascot-atlas.png` (`2304×320`), and visual QA sheet `qa-contact-sheet.png`.
- `sprites/sprites-manifest.json` — Atlas coordinates, `baselineY: 304`, animation clips, per-frame `eyeAnchor` sunglasses anchors, and optional drop-in upgrade slots.
- `scripts/process_sprites.py` — Deterministic Python (Pillow + NumPy) sprite extraction, safe exterior/pocket background removal, scale normalization, atlas packer, and QA contact sheet generator.
- `playground/` — Zero-build-step Interactive 2D Character Playground:
  - `playground/mascot-engine.js` — Reusable ES module exporting `PortfolioMascot` (fixed 60fps physics, coyote time, jump buffer, Mothwing-style Dash with afterimages, Sunglasses Toggle `G`, Wave `E`, Guide `Q`, click-to-move/climb platforms, bilingual speech bubbles).
  - `playground/index.html`, `playground/styles.css`, `playground/app.js` — Stage with 2 interactive Portfolio Card platforms (`عنّي / About Me`, `مشاريعي / Featured Projects`), Light/Dark theme switcher, quick-action dock, and Inspector Drawer.
- `GLM-REPORT.md` — Delegation log & verification results for `glm-5.3`.

## 4. How to Run the Playground Locally
```powershell
python -m http.server 8765 --directory "D:\FULL Projects\My Portfolio"
```
Then open: `http://localhost:8765/playground/`

**Controls:**
- `A / D` or `← / →`: Walk / Run (instant direction flip)
- `Space / W / ↑`: Variable-height Jump (coyote time + jump buffer)
- `Shift / K`: Forward Dash (zero-gravity burst + afterimage silhouettes)
- `G`: Toggle Sunglasses (`coolMode` ON/OFF with metallic glint)
- `E`: Wave / Welcome emote + greeting bubble
- `Q`: Guide / Tour emote
- **Mouse:** Click the character to make him hop & wave; click anywhere on the floor or platforms to make him walk/climb there autonomously.

## 5. Embedding `PortfolioMascot` Into the Future Portfolio Site
Import `PortfolioMascot` from `playground/mascot-engine.js` in any ES module page (passing `manifestUrl`, `atlasUrl`, `platforms`, and optional `theme`), call `await mascot.init()`, and resize with your container!

## 6. Optional Future Upgrade Slots (Post-Quota Reset)
Because `image-generator` hit its HTTP 429 quota cap during Phase 2 after generating `sheet-jump-dash.png`, v1 uses the 9 verified Concept C-v2 poses (`mascot-atlas.png`). Whenever you want multi-frame native walk/idle cycles later:
1. Generate a 16:9 1×4 horizontal strip (`1344×756`, `#F5F2EB` or `#C8E6FF` flat bg) for:
   - `sprites/raw/sheet-walk.png` (4-frame walk cycle facing right)
   - `sprites/raw/sheet-idle-wave.png` (4-frame idle breath + wave loop)
2. Re-run `python scripts/process_sprites.py` to repack clean frames, atlas, and manifest automatically.
