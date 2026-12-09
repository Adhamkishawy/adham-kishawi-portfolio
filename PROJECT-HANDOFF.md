# MY protiflo — Portfolio Mascot Character Handoff

## 1. Vision & Role
- **Purpose:** Playful, interactive 2D portfolio assistant mascot (representing the user directly) that welcomes visitors, guides them around the portfolio, and moves across the page with snappy **Hollow Knight-inspired 2D game feel** (walking, jumping, dashing, expressive jacket movement).
- **Signature Mechanic:** Wearing and taking off dark aviator sunglasses — when taken off, they clip onto the front collar/zipper of his beige jacket.

## 2. Locked Design Specifications
- **Chosen Base Direction:** **Concept C (Stylized Indie Mascot Pop, `~1:3.2` proportions)** refined into **Concept C-v2** with upgraded facial likeness.
- **Art Style:** Stylized 2D Indie Illustration (smooth colored ink outlines + warm studio cel-shading, works seamlessly on both Light and Dark Mode UIs).
- **Proportions:** Indie 2D `~1:3.2` head-to-body mascot ratio (expressive head for clear emotions & sunglasses, compact agile body for Hollow Knight-style platformer animations).
- **Upgraded Likeness (from `ref-01` through `ref-11`):** Friendly young Middle Eastern man, thick naturally **curly/textured dark black hair** (fuller on top, tapered sides), warmer fuller rounded-oval cheeks with subtle smile dimples/creases, thick dark straight-to-slightly-arched eyebrows, warm almond dark-brown eyes that crinkle when smiling, friendly rounded nose, wide warm smile, light facial stubble.
- **Exact Outfit & Signature Sunglasses:**
  - Beige/khaki zip-up utility jacket with shoulder epaulettes, dark inner zipper trim, side pockets (open/flaring dynamically during movement).
  - White Henley-style shirt underneath (button placket at collar).
  - Dark brown relaxed-fit trousers.
  - Black athletic sneakers.
  - **Thin silver/chrome-rimmed squared-navigator sunglasses with double bridge** and dark lenses (worn on face OR clipped to the front collar/zipper of his beige jacket).
- **Animation Pipeline:** Master Turnaround (`concept-c-v2-turnaround.png`) + Frame-by-Frame Sprite Sheets (Idle, Walk, Jump/Fall, Dash, Wave/Guide, Sunglasses On/Off) + Interactive 2D Character Playground.

## 3. Folder Structure (`D:\FULL Projects\MY protiflo`)
- `references/` — All 11 reference photos (`ref-01-*` through `ref-11-*`).
- `concepts/` — Phase 1 concepts (`concept-a-cozy-indie.png`, `concept-b-ink-kinetic.png`, `concept-c-mascot-pop.png`) + **Refined Concept C-v2** (`concept-c-v2-likeness.png`, `concept-c-v2-turnaround.png`).
- `sprites/` — *(Phase 2)* Cleaned transparent-background sprite sheets + JSON frame metadata.
- `playground/` — *(Phase 2)* Interactive 2D character playground (keyboard walk/jump/dash, sunglasses toggle, dialogue/guide triggers) built by GLM.
- `docs/` — Architecture, frame specs, and integration notes for any future portfolio chat.

## 4. Tooling & Delegation Setup
- **`ui-ux-pro-max` Skill:** Installed for both Antigravity (`C:\Users\Adham Kishawi\.gemini\config\skills\ui-ux-pro-max`) and Claude (`C:\Users\Adham Kishawi\.claude\skills\ui-ux-pro-max`).
- **Coding Delegation:** Use **GLM (`glm-5.3`)** via `glm-delegate` (`preflight.ps1 -Ping` verified OK) for coding tasks (playground & portfolio integration) to conserve tokens, with Antigravity acting as manager/reviewer.

## 5. Current Phase & Next Steps
- **Current Status:** **Phase 1.5 Complete — Concept C-v2 Likeness & Turnaround Review.**
  - `concept-c-v2-likeness.png` and `concept-c-v2-turnaround.png` generated and saved in `concepts/`.
- **Next (Phase 2 — after user approves Concept C-v2):**
  1. Generate consistent **Sprite Sheets** from `concept-c-v2-turnaround.png` (Idle, Walk, Jump/Fall, Dash, Wave/Guide, Sunglasses On/Off) and extract clean transparent frames.
  2. Delegate building the interactive **2D Character Playground** in `playground/` to **GLM (`glm-5.3`)** using `ui-ux-pro-max` design guidance so the user can test walking, jumping, dashing, and toggling sunglasses live in the browser.
