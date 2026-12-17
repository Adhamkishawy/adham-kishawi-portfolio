# Research: Painted Companion

All Technical Context items were known; no NEEDS CLARIFICATION remained. Decisions:

## R1 — Poses per station instead of a rig or walk cycle
- **Decision**: one full painted cut-out per station; the camera picks the pose.
- **Rationale**: the owner's tone rule (mature, no cartoon motion) and the art rule (painted
  cut-outs, no model-drawn vector) rule out the old procedural canvas rig. A painted walk cycle
  needs a frame-consistent art set the image tool cannot produce (identity and outfit drift between
  generations). Six still poses read as a time-lapse of a day, matching "A Day in the Studio".
- **Alternatives**: skeletal rig on part sheets (art drift, cartoon risk, large runtime);
  sprite walk cycle (inconsistent frames); single static figure (005 today — no companion).

## R2 — Dissolve timing
- **Decision**: between stations `i` and `i+1` (local progress `t` in 0…1), the outgoing pose fades
  over `t ∈ [0.25, 0.55]` and the incoming pose fades in over `t ∈ [0.45, 0.75]`, both calm-eased.
  The overlap is short and both are under ~60 % during it, so two full figures never coexist.
- **Rationale**: the camera move itself is calm-eased; keeping figures solid at both ends keeps
  each station's composition intact while the camera settles.
- **Alternatives**: plain linear crossfade over the whole move (double figure mid-way); hard cut at
  `t = 0.5` (reads as a glitch).

## R3 — Rest control
- **Decision**: the existing "Ambient motion" switch (persisted, broadcast as
  `ambienteffectschange`, mirrored on `<html data-ambient-paused>`) is the companion's rest control:
  paused → `poseWeights` returns the feature-005 presence (desk pose only, fading out).
- **Rationale**: Principle I needs a persistent hide/rest; a second header control adds clutter and
  the pose life is decoration in spirit. Story motion (camera, light) keeps obeying only reduced
  motion and save-data (005 decision of 2026-12-17).
- **Alternatives**: new "Rest Adham" control (clutter; deferred to the 007 dock if needed).

## R4 — Breathing
- **Decision**: CSS keyframes on the figure image: `scale: 1 1.006` around the feet, 6 s,
  ease-in-out, infinite; only when `html:not([data-ambient-paused='true'])` and
  `prefers-reduced-motion: no-preference`, and only on the cinematic stage. Browsers throttle CSS
  animations in hidden tabs; nothing runs on the main thread.
- **Alternatives**: JS-driven per frame (main-thread cost, more code).

## R5 — Static vignettes
- **Decision**: each `StationVista` renders the pose of its station inside the painting-sized
  `.station-vignette` box, positioned by the same painting fractions; when the night look uses a
  different plate the pose is rendered once and shared (it is outside the per-look images).
- **Rationale**: the vignette box already is the painting in container units, so positions need no
  JS and work without JavaScript.

## R6 — Asset format and loading
- **Decision**: WebP with alpha, height ≈ 1200 px (same as the hero cut-out), quality ~80,
  `loading="lazy"`, `decoding="async"`, explicit width/height. Stage poses are created with the stage
  (after idle); vignette poses are lazy in SSR HTML. Target ≤ 60 KB each (SC-003 ≤ 300 KB total).

## R7 — Cut-out pipeline
- **Decision**: reuse the 005 flood-fill cut-out script (`scratchpad/cutout/cut.py` pattern:
  background flood fill from the edges, enclosed-paper removal, soft contact shadow) and record
  each step in `art/006-poses/NOTES.md`; placement boxes are measured by eye on the plates and
  stored in `STATION_POSES`.

## R8 — Availability flag
- **Decision**: each pose entry carries `available: boolean` (like the light plates). Unavailable or
  failed poses fall back per FR-012: the station shows no extra figure, and the desk pose keeps the
  005 fade. An image `error` event in the runtime flips that pose off for the session.
