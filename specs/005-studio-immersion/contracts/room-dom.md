# Contract: Room DOM & CSS (Feature 005)

The room stage's structural promise to pages, the mascot feature and tests. Consumer-facing surface only; internals may change.

> **Amendment 2026-12-16 (Feature 007 "A Day in the Studio").** The four gutter furniture layers
> `window`, `gallery`, `bookcase` and `door` are **removed** from the stage — their flat line-art
> style clashed with the painted hero (`docs/rnd/05-studio-day-direction.md` §5). The stage now
> renders only `wall`, `ceiling`, `wainscot` and `floor`; only `floor` carries a
> `data-room-season-slot` (`room-props`), and there is no `window` season slot on the room any more
> (the hero keeps its own `data-season-window`). The §2 listing and the furniture anchoring note
> below are kept as the original 005 record; the §5 stability promise now covers the four
> remaining ids. Source of truth: `src/lib/studio-room.ts` (`ROOM_LAYERS`).

## §1 Mount point

`src/app/(frontend)/[locale]/layout.tsx` wraps the whole page (header/main/footer) in a RELATIVE wrapper with `padding-bottom` equal to the floor height; `<StudioRoomStage />` is its first child — `position: absolute; inset: 0; z-index: -1` — so the room spans exactly the rendered document height and scrolls WITH the content (architecture B, research.md §2).

## §2 Layer structure

```html
<div class="relative pb-[floor-h]">        <!-- layout wrapper -->
  <div data-room-stage aria-hidden="true">  <!-- absolute inset-0, z -1 -->
    <div data-room-layer="wall" />          <!-- full-height wall wash -->
    <div data-room-layer="ceiling" />       <!-- crown trim line -->
    <div data-room-layer="wainscot" />      <!-- band above the floor -->
    <div data-room-layer="floor" data-room-season-slot="room-props" />
    <div data-room-layer="window"  data-room-season-slot="window" />   <!-- hung, top-right gutter -->
    <div data-room-layer="gallery" />       <!-- hung cluster, mid-right gutter -->
    <div data-room-layer="bookcase" data-room-season-slot="room-props" /> <!-- stands on floor, bottom-left -->
    <div data-room-layer="door" />          <!-- stands on floor, bottom-right -->
  </div>
  …page content…
</div>
```

- Every layer: `pointer-events: none`, no focusables, `aria-hidden` inherited from the stage.
- Anchoring: floor-standing pieces use `bottom: var(--room-floor-h)` with a cel contact-shadow ellipse; hung pieces need no contact. Furniture renders only ≥ 1440px and anchors to the content column edges (`calc(50% ± 31rem)`), so it can never overlap text in either locale or direction.
- Mood: layers carry NO day/night duplication at the element level; SVG fills/strokes reference the existing CSS custom properties (`--bg`, `--surface`, `--khaki`, `--brown`, `--lamp`, `--ink-line`) so `data-appearance="night"` restyles them with zero JS (technique already proven by `.studio-lamp-glow`).
- Season: `[data-season="…"]` selectors retint `data-room-season-slot` elements (window view + room prop accents), matching Feature 003's four-layer preset contract.
- Physical coordinates only (`left/right/width/transform`), so Arabic RTL keeps identical art orientation.

## §3 Page/content contract

- Pages and content components are UNCHANGED structurally. Existing `StudioPropFrame` slots and `data-perch` anchors keep their meaning; the stage does not wrap or move them.
- Sections opt INTO reveal choreography with `data-reveal` (added per-section by this feature's tasks); default styling keeps every `data-reveal` element fully visible — motion only enhances after the runtime loads.
- Hero adaptation: `StudioHero`'s outer card chrome is replaced by open composition into the room (the desk scene stays); its `clean space reserved` mascot zone is preserved.

## §4 Suppression paths

| Context | Behavior |
|---------|----------|
| `@media print` | `[data-room-stage]`, `[data-ambient-canvas]`, `.studio-prop-ornament` all `display: none` |
| `prefers-reduced-motion: reduce` | stage renders statically; parallax/reveal/intro never registered |
| save-data / low-end (`navigator.connection.saveData`) | runtime never loads; static room |
| JS disabled | identical static room (all mood/season styling is CSS) |
| Ambient pause control | continuous room life stops (0 updates); stage art remains |

## §5 Stability promises (for the future mascot feature)

- `[data-room-stage]` and each `data-room-layer` id are stable names.
- The hero mascot zone and every `data-perch` anchor keep their coordinates relative to the room.
- No layer may ever raise z-index above content or gain pointer events.
