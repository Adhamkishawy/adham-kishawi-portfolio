# Contract: Appearance and season signals (001 → consumed by 003, 005, 006)

This is the interface later features rely on (FR-015, FR-023c). The mascot and the visual layers **listen**. They never set these values themselves, except through the public `setAppearance()` function.

## State on `<html>`
| Attribute | Values | Set by | When |
|---|---|---|---|
| `data-appearance` | `day` \| `night` | Inline head script (before paint), then the switch | Initial load, every toggle, system change while no saved choice |
| `data-season` | `default` \| `winter` \| `spring` \| `summer` \| `autumn` | Server render from SiteSettings | Each render. Changes after revalidation |
| `lang` / `dir` | `en`/`ltr`, `ar`/`rtl` | Server render | Each render |

CSS reads these attributes for tokens, e.g. `[data-appearance="night"] { --bg: #121921 }`.

## Event: `appearancechange`
Dispatched on `document` **synchronously right after** `data-appearance` changes.

```ts
type AppearanceChangeDetail = {
  appearance: 'day' | 'night';
  previous: 'day' | 'night' | null;               // null on first dispatch
  source: 'initial' | 'user' | 'system';            // switch click = 'user'; OS theme change = 'system'
  reducedMotion: boolean;                           // current prefers-reduced-motion
};
document.addEventListener('appearancechange', (e: CustomEvent<AppearanceChangeDetail>) => { /* … */ });
```

**Guarantees:**
- One event per actual change. No event when the value doesn't change.
- `source: 'initial'` fires once after hydration, so late listeners (the mascot loads after LCP) can also call `getAppearance()` instead.
- `system` events fire only while the visitor has **no** saved choice.

## Functions (module `appearance`)
```ts
getAppearance(): 'day' | 'night'
setAppearance(next: 'day' | 'night', source?: 'user'): void   // persists to localStorage, updates attribute + color-scheme, dispatches event
```

## Transition rule
- On `source: 'user'`, colour tokens transition over **≤ 500 ms** (FR-023a). With `prefers-reduced-motion: reduce`, the change is instant.
- Only colour, opacity and filter may transition; layout properties never do (gsap-performance rule). The transition class is removed after it ends, so normal interactions aren't slowed down.

## Accessibility of the switch (US5-3)
- It is a `<button>` with `aria-pressed` (true = lamp on) and a **constant** visible name in the page locale: "Lamp" / "اللمبة". Only `aria-pressed` changes, so screen readers announce the name and its state (WAI-ARIA toggle-button pattern). Changing the name as well would announce conflicting information.
- Focus ring ≥ 2 px at ≥ 3:1 contrast. Hit area ≥ 44×44 px.
