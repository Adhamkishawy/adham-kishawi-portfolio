# Quickstart: Mascot Runtime & Rig Part Manifest (006)

This guide documents how to run the mascot runtime locally, inspect perches, and drop in final painted rig art through `public/mascot/manifest.json` without changing any TypeScript code (FR-018).

---

## 1. Local Development & Verification

```powershell
# Start the local site (never use port 3000)
pnpm dev --port 3100
```

Open `http://localhost:3100/en` and `http://localhost:3100/ar` on desktop. After `load` + browser idle:
- The mascot walks in once per session from the reading-start side (left in EN, right in AR) and waves.
- Scrolling walks Adham along the floor line in the reading direction.
- Clicking the header lamp switch removes his sunglasses (clipping them to his collar), places the mug in his right hand, adds a warm rim light, and plays a once-per-visit yawn.
- Clicking **Send Adham to rest** / **خلّي أدهم يرتاح** waves goodbye and persists `localStorage.mascot = "rest"`.

Run the checks:

```powershell
pnpm typecheck
pnpm lint
pnpm check:parity
pnpm test:unit
pnpm test:int
pnpm exec playwright test tests/e2e/us9-mascot.spec.ts --project=en-desktop --project=ar-desktop --project=reduced-motion --project=mobile-360
```

---

## 2. Rig Coordinate System

From `src/lib/mascot/rig.ts` and `src/lib/mascot/draw.ts`:

- **Canvas units**: `200 × 224` (`CANVAS_UNITS`)
- **Floor origin**: `[100, 216]` (`ORIGIN`) — centered horizontally, 8 units above canvas bottom
- **Figure bounds**: `FIGURE_WIDTH = 120`, `FIGURE_HEIGHT = 200`, `HIP_HEIGHT = 92`
- **Axes**: `+x` is forward/right (facing direction; renderer flips `-x` when walking left, never mirrored for RTL on still portrait), `+y` points **down**
- **Local part space**: each part hangs down from its `[0, 0]` pivot at `rot = 0`; positive `rot` rotates clockwise in figure space

---

## 3. Part Manifest (`RIG_PARTS`)

All 15 parts in parent-before-child hierarchy (`z` = draw order, lowest drawn first):

| Part Name | Parent | Pivot `[x, y]` (relative to parent) | Draw Order (`z`) | Notes |
|---|---|---:|---:|---|
| `pelvis` | `null` | `[0, -92]` | `5` | Dark brown trousers waist/hips |
| `torso` | `pelvis` | `[0, 0]` | `6` | Beige zip jacket + epaulettes + white henley |
| `head` | `torso` | `[0, -62]` | `8` | Neck, head, ears, eyes, mouth |
| `hair` | `head` | `[0, 0]` | `10` | Hair silhouette layered over head |
| `glasses` | `head` | `[0, -22]` | `9` | Silver navigator sunglasses (daylight) |
| `glassesClip` | `torso` | `[11, -56]` | `7` | Sunglasses clipped to collar (lamp-on) |
| `armUpperL` | `torso` | `[-24, -54]` | `2` | Back upper sleeve |
| `armLowerL` | `armUpperL` | `[0, 30]` | `2` | Back forearm + hand |
| `armUpperR` | `torso` | `[24, -54]` | `11` | Front upper sleeve |
| `armLowerR` | `armUpperR` | `[0, 30]` | `11` | Front forearm + hand |
| `mug` | `armLowerR` | `[0, 26]` | `12` | Coffee mug in right hand (lamp-on) |
| `thighL` | `pelvis` | `[-11, 0]` | `3` | Back thigh |
| `shinL` | `thighL` | `[0, 46]` | `3` | Back shin + black sneaker |
| `thighR` | `pelvis` | `[11, 0]` | `4` | Front thigh |
| `shinR` | `thighR` | `[0, 46]` | `4` | Front shin + black sneaker |

---

## 4. Dropping in Final Production Art

Place transparent PNG/WebP cutouts under `public/mascot/parts/` and list any subset (or all 15) in `public/mascot/manifest.json`:

```json
{
  "parts": {
    "torso": {
      "src": "/mascot/parts/torso.webp",
      "x": -26,
      "y": -66,
      "width": 52,
      "height": 72
    },
    "head": {
      "src": "/mascot/parts/head.webp",
      "x": -22,
      "y": -52,
      "width": 44,
      "height": 54
    }
  }
}
```

- `src`: public URL to the layer image.
- `width`, `height`: size in figure units (matching the `200 × 224` rig scale).
- `x`, `y` *(optional)*: offset of the image's top-left corner relative to the part's pivot in figure units. Defaults to `x = -width / 2`, `y = 0`.
- Any part omitted from `manifest.json` (or whose image fails to load/decode) silently falls back to the built-in placeholder vector drawer (FR-016 / FR-018).
