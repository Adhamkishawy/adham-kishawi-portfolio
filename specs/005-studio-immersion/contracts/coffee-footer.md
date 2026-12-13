# Contract: Coffee Footer & Mascot Anchor (Feature 005)

## §1 Signature content

Every page footer (`src/components/SiteFooter.tsx`) renders, as its last line:

```html
<p data-coffee-anchor class="…">
  <svg aria-hidden="true">…coffee cup icon…</svg>
  <span>{t('footer.madeWithCoffee')}</span>  <!-- EN: "Made with lots of coffee" · AR: "صُنع بالكثير من القهوة" -->
</p>
```

- Real localized text (not decorative alt): the line IS the content; the icon is `aria-hidden`.
- Meets AA contrast in both moods; sized/weighted as a quiet signature, below the doormat footer prop.
- Parity: keys exist in BOTH `messages/en.json` and `messages/ar.json` (parity-checked).

## §2 Anchor contract for the future mascot feature

- `data-coffee-anchor` is a STABLE id, present exactly once per page, inside `<footer>`.
- In THIS feature the anchor is completely inert: no handlers, no hover motion beyond the site-wide link/hover styling (it is not a link in v1).
- The mascot feature may later: attach a click/focus behavior that summons the mascot holding a coffee cup and drinking. Contract guaranteed here: (a) the anchor's bounding semantics never move out of the footer, (b) a ≥ 44×44 px hit area is available by wrapping/geometry without layout change, (c) any animation mounts INSIDE the anchor's subtree or as a sibling overlay — never reparenting footer content.
- Reduced-motion: the future animation must degrade to a static "holding the cup" pose (this feature only records the requirement).
