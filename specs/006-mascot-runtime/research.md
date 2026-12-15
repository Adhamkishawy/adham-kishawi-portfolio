# Research & Spike Design — Feature 006 (`006-mascot-runtime`)

## §1 Spike S1 — Cut-Out Skeletal Rig & `< 4 ms` Canvas Render Budget

- **Problem (`docs/rnd/00-decisions.md` §6 #2)**: Need a smooth 60 fps cut-out character rig from modular parts (walking, breathing, blinking, head/eye cursor tracking, wave/point/thinking/yawn, sunglasses on↔clipped + mug) on a small moving `<canvas>` without Rive/Spine fees or GC stutter.
- **Design**:
  - Hierarchy in `src/lib/mascot/rig.ts`: `root -> pelvis -> { legL -> shinL -> footL, legR -> shinR -> footR, torso -> { head -> { face, hairFront, sunglassesOn }, jacketFlaps, collarClippedSunglasses, armL -> forearmL -> handL, armR -> forearmR -> handR -> mug } }`.
  - Pure `stepRigState(state, input, dtMs)` clamps `dtMs` to `50 ms` so tab switches never inject huge jumps, computes bone angles/offsets procedurally using deterministic sine/ease curves and short exponential damping toward target pose & mouse gaze `(gx, gy)` in `[-1, 1]`.
  - `src/lib/mascot/canvas-renderer.ts` renders on a `220×280` CSS px canvas (scaled cleanly up to `dpr <= 2`) using crisp cel-shaded fills & `#3A2A20` outlines matching `concepts/concept-c-mascot-pop.png` (beige zip jacket `#DFD1B8` with shoulder epaulettes, white henley `#F7F5EE`, dark brown trousers `#5F4536`, charcoal sneakers `#2F3238`, silver navigator sunglasses `#7D8892`/`#2B3038`), plus an optional `ConceptCArtManifest` hook for swapping external Krita/Gemini PNG part sheets into the exact same bone transforms.
  - Under Night mood (`data-appearance="night"`): warm `#F2B65A` rim arc highlights the lamp-facing silhouette side while sunglasses move from eyes to collar-clip and the right hand cradles a coffee mug.
- **Expected Proof**: Unit benchmark (`1,000` consecutive `stepRigState` evaluations well below `10 ms` total; `< 0.02 ms` per step) + browser canvas frame timer reporting `< 4 ms` per frame in `data-mascot-frame-ms`.

## §2 Spike S2 — `data-perch` Cache Correctness, ScrollTrigger & RTL Switch

- **Problem (`docs/rnd/00-decisions.md` §6 #4, `01-tech-research.md` §2)**: Measuring DOM rects every animation frame triggers forced synchronous layouts (INP/jank risk). ScrollTrigger reveal transforms, delayed web fonts (`document.fonts.ready`), FAQ accordions, and EN ↔ AR RTL flips move perch targets in document space.
- **Design**:
  - Cache document-space bounds `{ id, left, right, top, bottom, edge }` on discrete invalidation triggers only: initial mount, `document.fonts.ready`, `ResizeObserver` on `document.body`, `MutationObserver` scoped to attribute/tree changes on `[data-perch]` / `[data-coffee-anchor]`, `popstate`/pathname changes, and `<html dir>` / `lang` mutation.
  - Active target selection (`selectTargetPerch`) considers cached perches intersecting `[scrollY, scrollY + viewportH]` with priority tie-breaking (`featured-monitor`, `contact-desk`, `coffee-anchor`, etc.) and converts doc coordinates to fixed viewport coordinates via `docY - scrollY` during paint — **zero** `getBoundingClientRect()` inside rAF ticks.
  - **WCAG 2.4.11 Focus Avoidance (`resolveFocusClearance`)**: `focusin` / `focusout` listener on `document` captures `activeElement.getBoundingClientRect()` once on focus change; the pure solver checks rectangle intersection against the proposed `220×280` mascot box (minus transparent padding) and smoothly shifts horizontal (`inline-start` / `inline-end`) or vertical offset clear of the focused element (plus `>= 8 px` margin).
- **Expected Proof**: Unit suite asserting RTL coordinate recalculation + WCAG 2.4.11 zero-overlap guarantee + Playwright verification with keyboard `Tab` through form inputs and links.

## §3 View Transitions & Persistent Overlay (`01-tech-research.md` §3)

- `MascotStage` renders in `src/app/(frontend)/[locale]/layout.tsx` outside page-specific `<RouteViewTransition>`, stamped with CSS `view-transition-name: mascot` and rules:
  `::view-transition-group(mascot) { animation: none; z-index: 40; }`
  `::view-transition-old(mascot) { display: none; }`
  `::view-transition-new(mascot) { animation: none; }`
- Result: smooth cross-route opacity fades never flicker or double-render the mascot canvas, while pointer events pass straight through (`pointer-events: none` on the root stage; `pointer-events: auto` ONLY on the small `MascotToggle` button).

## §4 Mobile Dock vs Desktop Perching

- Viewports `< 1024 px` or `(pointer: coarse)` skip DOM perching completely and anchor the companion (`112×140` CSS px on mobile) at `bottom-4 end-4` above safe padding, stepping cleanly clear of footer links and form controls, and tucking smoothly (`translate` + subtle opacity reduction via CSS/state) during high-velocity vertical scroll (`|scrollVy| > 600 px/s`).
- Desktop (`>= 1024 px` fine pointer) places the `MascotToggle` pill cleanly in the bottom `inline-start` corner (`start-4 bottom-4`, clear of the hero and footer doormat) or beside the dock while allowing the companion canvas to walk horizontally onto visible desktop perch margins without touching interactive text.
