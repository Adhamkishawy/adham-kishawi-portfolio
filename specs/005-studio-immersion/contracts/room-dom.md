# Contract: Room DOM & CSS (Feature 005)

The room stage's structural promise to pages, the mascot feature and tests. Consumer-facing surface only; internals may change.

## §1 Mount point

`src/app/(frontend)/[locale]/layout.tsx` renders `<StudioRoomStage />` as the first child of `<body>`, before header/main/footer. The stage is `position: fixed; inset: 0; z-index: -1` (behind all content, never scrollable, never interactive).

## §2 Layer structure

```html
<div data-room-stage aria-hidden="true">
  <div data-room-layer="wall"    class="…">…SVG…</div>
  <div data-room-layer="wainscot" />
  <div data-room-layer="window"  data-room-season-slot="window" />
  <div data-room-layer="door" />
  <div data-room-layer="shelf"   data-room-season-slot="room-props" />
  <div data-room-layer="floor"   data-room-season-slot="room-props" />
</div>
```

- Every layer: `pointer-events: none`, no focusables, `aria-hidden` inherited from the stage.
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
