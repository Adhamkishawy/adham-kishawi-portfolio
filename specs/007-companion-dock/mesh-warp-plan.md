# Plan: 007b — Alive in motion (soft-bone warp + painted in-betweens)

**Status:** PLAN, approved direction (see §10). Not implemented. Written 2026-12-18; reviewed in §9; decided with Adham in §10.
**Needs new art?** The warp (§3, §9) does not: it works on the 26 existing sprites. The in-between frames (§10) do: about 27 new painted frames.

## 1. Where the project is now (verified 2026-12-18 21:14)

- Living Companion v2 is written and uncommitted on `master` (base `cee8528`).
- Passing: `pnpm typecheck`, `pnpm lint` (incl. logical-css), `pnpm check:parity`, `pnpm test:unit` (32 files, 478 tests).
- Not yet done for v2: visual check in the browser, Playwright E2E, docs sync, commit, push, deploy.
- Known failing E2E from the pre-v2 run (4 of 21), to re-check after v2:
  - `us10-companion-dock.spec.ts` "renders full-body mascot..." on en-desktop and ar-desktop: the tour link click landed on `/work` instead of `/contact`.
  - "drag & throw" on ar-desktop: the mascot was already `walk`ing when the test grabbed it, so `grabbed` never appeared.
  - axe day on ar-desktop: `page.goto` timed out (slow cold dev route, not a real failure).

## 2. Goal

Make the mascot feel alive between frames. Today it swaps whole images. Add a bendable layer so the body flexes (spine, shoulders, head, hair/jacket sway) on top of whichever sprite is showing.

## 3. Design

1. **One WebGL canvas** replaces the stacked `<img>` pose elements inside `.mascot-sprite-box` (living desktop mode only).
   - Mobile, reduced-motion and save-data keep the plain `<img idle>` path. No change there.
2. **Mesh:** a grid over the 240x320 sprite, about 12 columns x 16 rows (~400 triangles).
3. **Bones (CPU side, tiny):** hips, spine, chest, neck, head, plus a free "cloth" weight for jacket hem and hair.
   - Per-vertex weights are a vertical gradient (hips at the bottom, head at the top).
   - No image-specific rigging in v1, so it works for all 26 sprites.
4. **Vertex shader** applies:
   - breathing (chest scale and shoulder lift),
   - spine bend (lean from walk velocity, collar-pendulum angle when grabbed, squash and stretch),
   - head tilt toward the cursor (extends `computeAliveIdle`),
   - secondary sway on the lower jacket and the hair (damped spring, a small time lag).
5. **Texture handling:** load the 26 WebPs as textures lazily. Keep the current rule: reduced-motion fetches only `idle.webp`. Switching pose = rebinding a texture (no DOM opacity writes).
6. **Fallback:** if WebGL is missing or context creation fails, keep the current `<img>` stack. The site must stay complete without it (AGENTS.md rule 2).
7. **Performance:** still one rAF loop, no React renders inside it, under 4 ms per frame. Pause when the tab is hidden. Cap DPR at 2.

## 4. Files

- New: `src/lib/companion-mesh.ts` (pure math: mesh build, bone weights, spring state, unit-testable).
- New: `src/components/companion/MascotMeshCanvas.tsx` (WebGL setup, texture cache, draw).
- Edit: `src/components/companion/CompanionDock.tsx` (swap `renderSpriteImages` for the canvas in living mode; feed it pose id and bone inputs from the existing loop).
- Edit: `src/lib/companion-motion.ts` (expose bone inputs: lean, head tilt, sway state).
- Edit: `src/styles/globals.css` (canvas sizing, keep drop-shadow and night rim filter).
- Tests: unit tests for mesh weights and spring stability; e2e check that the canvas exists on desktop, the `<img idle>` path remains on mobile and reduced-motion.

## 5. Steps

1. Finish v2: visual check on `/en`, `/ar`, `/en/work`; fix the E2E items in section 1; commit v2 as its own commit.
2. Build `companion-mesh.ts` with tests.
3. Build the canvas and wire a single pose (idle) behind a flag; compare against the `<img>` version.
4. Wire all 26 poses, the bone inputs and the fallback.
5. Tune strengths by eye. The 2026-12-18 amendment in docs/rnd/00-decisions.md §3 allows playful physics for the small companion, but the warp itself stays subtle: it adds life between frames, it never replaces a pose.
6. Run all gates and the e2e suite; update `specs/007-companion-dock/*` and `docs/rnd/00-decisions.md`; commit, push, deploy to preview.

## 6. Risks

- A pure warp cannot rotate a limb far (no hidden art behind the shoulder). Keep bends small (a few degrees to ~12). Larger moves still come from the sprite swaps.
- Texture edges: premultiply alpha and add 1 px padding to avoid fringes on the watercolor edges.
- Many WebGL contexts or lost context: handle `webglcontextlost` and restore.

## 7. Out of scope (separate phase, needs new art)

A true cut-out skeletal rig (separate head, torso, arms, legs, shades, eyelids) with IK. That needs new part drawings, and the image generator quota was exhausted (HTTP 429) at last check.

## 8. What the reviewing model should look at

1. Is a WebGL mesh the right tool here, or is a cheaper CSS/Canvas-2D strip approach enough?
2. Section 3 points 3 and 4: are the bone and weight choices sound for sprites of different poses (standing, seated, crouched, airborne)?
3. The fallback and reduced-motion rules against `AGENTS.md` and the constitution.
4. The E2E failures in section 1: real bugs or flaky tests?

## 9. Skeleton review (2026-12-18, Claude, after measuring the 26 sprites)

Verdict: the idea is right, but the skeleton in §3.3 will not work as written. Fix the five points below before building anything.

### 9.1 A single vertical gradient puts the bones in the wrong place

§3.3 puts the hips at the bottom of the 240×320 box and the head at the top, the same for every sprite. The sprites do not share that layout. These are the alpha bounds, measured from `public/studio/mascot/*.webp`:

| Pose group | Sprites | Figure top → bottom (px) | Where the head really is |
|---|---|---|---|
| Standing | idle, idleBlink, wave(B), walkA–C, angry, dustOff(B), glassesReach, coolGuide | 24–30 → 308 | top ~16 % of the box |
| Stretch | yawnStretch | 1 → 308 | arms reach the very top edge |
| Card sitting | sitLaptop, sitCoffee, sitBook | 53–55 → 315 | ~17–34 % |
| Floor and crouch | sitFloor*, crouchDown, getUpPush, fallOnFloor | 109–127 → 308 | ~40–55 % (the top 35 % is empty) |
| Airborne | grabbed, jumpFall | 22–36 → 283–298 | hangs from the collar |

On a floor pose, a gradient over the whole box would put the neck and head bones over empty space and bend the torso as if it were the legs.

**Fix:** give each pose a small landmark record in `MASCOT_POSES`: `headTopY`, `neckY`, `chestY`, `hipY`, `contactY`, plus `pivot` (`feet`, `seat` or `collar`). That is five numbers per pose, measured once by eye from the sprites. It is data, not rigging, and it needs no new art. Build the weights from those landmarks: a smoothstep between neighbouring landmarks, not one linear ramp.

### 9.2 Pin what touches the world

- Standing: feet (`contactY` down to the bottom) get weight 0, so the shoes never slide on the card or the floor.
- Card sitting: the thighs and seat on the card edge get weight 0. Only the shins and feet may sway a little.
- Floor sitting: everything below `hipY` stays pinned, including the crossed legs and the laptop or book in the lap.
- Airborne (`grabbed`): the pivot flips. The collar is the fixed point (it already pivots at CSS `50% 14%`) and the bend grows *down* the body, so the legs trail the pendulum. Feed this with `PendulumState.omega` lagged by about 80 ms. Do not bend the spine around the hips.

### 9.3 Props follow the bone that holds them

The laptop, mug and book are painted into the sprite. Make them follow the hands: put them on the chest bone. Never give them the hair or "cloth" sway, or the mug will wobble like fabric. In floor poses the laptop rests on the lap, so it is pinned with the hips.

### 9.4 Keep the bones few and the bends small

Use five bones: hips, spine, chest, neck and head. Add one "cloth" channel, used only for the jacket hem on standing poses and the hair top. Respect §6: keep spine and head bends within ±6°, and lean within ±12° only during a walk or a throw. Breathing is a 1–1.5 % scale of the chest band, the same as `computeAliveIdle` today. Do not stack the warp's breathing on top of the current CSS `sx`/`sy` breathing. Move breathing into the warp, and drop it from the CSS transform in living mode.

### 9.5 Canvas 2D or WebGL (§8 question 1)

Every motion in §3.4 is small: a horizontal shear per row (lean, sway, head tilt) or a vertical scale of a band (breathing). So a **Canvas-2D strip warp** is enough for v1. Slice the sprite into rows about 4 px tall, then shift and scale each row from the bone weights. That is about 80 `drawImage` calls per frame at 240×320, well under the 4 ms budget. Canvas 2D is always available, so there is no WebGL context loss and no premultiplied-alpha fringe, and the fallback is trivial. Move to the WebGL mesh only if a real bend is needed later (for example, an arm on its own), and that needs a cut-out rig with new art (see §7).

### 9.6 What stays safe

- The E2E suite reads state from `[data-companion-dock]` attributes (`data-companion-mode`, `data-companion-activity`), not from `<img>` elements. Swapping the image stack for a canvas will not break it, as long as `.mascot-sprite-box` keeps `dir="ltr"` and `aria-hidden="true"`.
- Reduced motion, save-data and mobile keep the plain `<img idle>` with no canvas. That matches AGENTS.md rule 2.
- Test the landmark table with a unit test: `headTopY < neckY < chestY < hipY ≤ contactY ≤ 320` for all 26 poses.

## 10. Decisions from `/grill-me` (2026-12-18, Adham)

Problem: walking, the fall and dust-off, jumping, and sitting still read as swapped photos, not a living character. A warp alone cannot invent a new leg position, so 007b adds frames as well.

| Question | Decision |
|---|---|
| Scope | 007 closes as it is (commit on `007-companion-dock`, no deploy). This work is **007b**, its own feature. |
| Which motions | All four: walk, fall and dust-off, jump and land, sit and stand. |
| Technique | **Hybrid**: more hand-painted key frames, plus the soft-bone warp (§9) for breathing, lean, jacket and hair between frames. |
| Motion reference | **Stick-figure skeleton pose sheets drawn by Claude** from standard animation key poses. **No video of Adham.** Gemini (Nano Banana) paints the locked character over each skeleton. |
| Rhythm | **On twos (~12 fps)** frame changes, hand-drawn feel, with no cross-dissolve (it ghosts the dark ink outlines). Warp and physics stay at 60 fps. |
| Frame list (~27 new) | Walk 8 (contact, down, passing, up × 2 legs). Jump 5 (anticipation, takeoff stretch, apex, fall, landing squash). Fall 8 (impact, propped on a hand, kneel, rise, stand, brush sleeve, brush trousers, glance). Sit 3 card + 3 floor (stand-up plays them reversed). |
| Weight | ~190 KB extra. Frames for an action load only when that action first plays. Reduced-motion still fetches only `idle.webp`. |
| Quality gate | Claude runs automatic checks (figure height, baseline 308, outline and palette match, side-by-side with `idle`) and drops bad frames. Adham approves each action as a moving preview. |
| Quota | On a Gemini 429, wait for the reset and work in stages (one or two sheets a day). No paid API, no card. |
| Order | Warp first, on the current 26 sprites. Then walk → sit → jump → fall. |
| Warp tech | Canvas-2D strip warp with per-pose landmarks (§9.1, §9.5), not WebGL. |
