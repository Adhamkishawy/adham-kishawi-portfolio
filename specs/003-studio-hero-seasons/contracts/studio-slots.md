# Contract: Swappable Visual Slots & Studio Perch Registry

## 1. Swappable Asset Slot Registry (`src/lib/studio-assets.ts`)

Separates content/layout components from illustration sources (`Q1`, `Q5`, `Principle III`). Feature 003 ships bespoke cel-shaded vector definitions by default; a later art drop swaps paths via this single manifest with zero page/component changes.

| Slot ID | Surface | Viewport / Variants | Required Invariants |
|---|---|---|---|
| `hero-desktop` | Home opening (`lg+`) | Uses `activeSeason` (window + optional seasonal room props) & `[data-appearance]` (day/night glow overlay) | `aria-hidden="true"`, `dir="ltr"`, unmirrored in AR |
| `hero-mobile` | Home opening (`< lg`) | Dedicated compact portrait studio framing using `activeSeason` & `[data-appearance]` | `aria-hidden="true"`, `dir="ltr"`, keeps `<h1>` above fold |
| `prop-featured-monitor` | Home & Work lead featured project | Monitor bezel + desk baseline | `.print-hidden`, omitted if 0 featured/matching projects |
| `prop-skills-shelf` | Home & Resume grouped skills | Shelf plank + potted plant | `.print-hidden`, omitted if 0 skill groups |
| `prop-process-board` | Services work process | Cork board + pushpin step frame | `.print-hidden`, omitted if 0 process steps |
| `prop-testimonials-cards` | Home testimonials strip | Pinned postcard framing | `.print-hidden`, strictly omitted if `< 2` testimonials |
| `prop-timeline-calendar` | About & Resume timelines | Wall calendar motif | `.print-hidden`, omitted if empty |
| `prop-about-photo` | About portrait frame | Desk photo frame | `.print-hidden`, omitted if About photo unset |
| `prop-faq-notebook` | FAQ page & Services FAQ strip | Spiral notebook motif | `.print-hidden`, omitted if 0 FAQs |
| `prop-contact-desk` | Home closing contact band | Mailbox & phone desk vignette | `.print-hidden`, renders with active contact links |
| `prop-footer-doormat` | `SiteFooter` | Studio doormat accent | `.print-hidden`, paired with `SiteHeader` lamp |

## 2. Canonical `data-perch` Attachment Registry (`FR-008`, `docs/rnd/03-visual-concept.md` §6)

Every populated studio surface exposes a deterministic `data-perch` identifier so Feature 005 (`mascot runtime`) discovers perch boxes via `ResizeObserver` / `IntersectionObserver` with zero layout changes:

| `data-perch` Value | Host Element | Condition to Render Attribute |
|---|---|---|
| `hero-stage` | Home Hero visual stage wrapper | Always present on `/[locale]` |
| `featured-monitor` | Lead featured project container (`#featured-work` item 0 / `/work` featured item 0) | Only when ≥ 1 featured/published card exists |
| `skills-shelf` | Skills section wrapper (`#skills` on Home / skills block on Resume) | Only when ≥ 1 published skill group exists |
| `process-board` | Services process list wrapper | Only when ≥ 1 published process step exists |
| `testimonials-cards` | `#testimonials` strip container | Strictly when ≥ 2 published testimonials exist |
| `timeline-calendar` | Experience / education timeline wrapper on About | Only when ≥ 1 timeline entry exists |
| `about-photo` | About owner photo frame wrapper | Only when `aboutProfile.photoUrl` is set |
| `faq-notebook` | FAQ grouped container | Only when ≥ 1 published FAQ exists |
| `contact-desk` | Home closing `#contact` container | Always present on `/[locale]` |
| `footer-doormat` | `<footer>` container | Present on all public routes |

- **Print Rule (`FR-015`)**: `@media print` in `src/styles/globals.css` hides `.studio-prop-ornament` and `<canvas data-ambient-canvas>` alongside `header, footer, .print-hidden`, leaving printed Resume output clean black-on-white.
