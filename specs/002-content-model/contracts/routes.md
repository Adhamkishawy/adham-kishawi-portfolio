# Contract: Routes, Navigation, Filtering, and Revalidation (002)

Extends [../001-site-foundation/contracts/routes.md](../001-site-foundation/contracts/routes.md).

---

## 1. Public Routes (`/<locale>...`, `locale ∈ { en, ar }`)

| Path | Purpose | Rendering & Cache | FR |
|---|---|---|---|
| `/<locale>` | Home overview (positioning, availability, 2 CTAs, intent anchor links, ≤3 featured case studies, services strip, conditional ≥2 testimonials, skills summary, contact band) | RSC + `'use cache'` | FR-002 |
| `/<locale>/work` | All published projects + combinable category & skill filter links | RSC with `instant = false` reading `searchParams` (`category`, `skill`) synchronously without `<Suspense>` + `'use cache'` projects/skills (100% functional without JS) | FR-004, FR-005, FR-006 |
| `/<locale>/work/[slug]` | Fixed 9-part Case Study detail page; draft or unknown slug → localized HTTP 404 | `params` awaited pre-stream; `notFound()` triggers HTTP 404 + `noindex` | FR-007, FR-008, FR-009 |
| `/<locale>/about` | Story, optional real photo, values, spoken languages, compact experience timeline, education | RSC + `'use cache'` | FR-010 |
| `/<locale>/services` | Service offers (with optional bilingual starting price), numbered process steps, service FAQs, contact CTA | RSC + `'use cache'` | FR-011 |
| `/<locale>/resume` | Print-friendly web CV (shared timeline & skills) + optional EN/AR ATS PDF download links | RSC + `'use cache'` + `@media print` | FR-012 |
| `/<locale>/faq` | Published FAQs grouped by topic | RSC + `'use cache'` | FR-013 |
| `/<locale>/privacy` | Dashboard-editable privacy disclosures | RSC + `'use cache'` | FR-014 |
| Unknown / malformed path or draft `/work/[slug]` | Localized 404 page with HTTP 404 | `src/proxy.ts` rewrite (unknown static path) or `notFound()` (unknown/draft slug) | FR-009, SC-005 |

---

## 2. `src/proxy.ts` Route Matching Contract

- `PUBLIC_PAGES` allowlist: `Set(['/', '/work', '/about', '/services', '/resume', '/faq', '/privacy'])`.
- Dynamic Case Study allowlist: `isWorkDetailPath(subpath)` matches `/^\/work\/[a-z0-9]+(?:-[a-z0-9]+)*$/`.
- Any `/<locale>/...` path failing both checks is rewritten to `/<locale>/page-not-found` with HTTP `404` and `x-portfolio-not-found: 1` (restored by `worker.ts` on Cloudflare Workers).
- `/admin/**` and `/api/**` (except `/api/revalidate`) remain gated behind `DASHBOARD_ENABLED=true` (returning 404 on the deployed Worker).

---

## 3. Header, Footer & Language Switch Contract

- **Header (`SiteHeader`)**:
  - Skip-to-content link (`#main`), owner name link (`/`), primary `<nav>` with links to `Home` (`/`), `Work` (`/work`), `About` (`/about`), `Services` (`/services`), `Resume` (`/resume`), `FAQ` (`/faq`), plus `LampSwitch` and `LanguageSwitch`.
  - Active link sets `aria-current="page"`. All interactive items have `min-h-11` (`≥ 44px`) touch targets and visible `:focus-visible` outlines.
- **Footer (`SiteFooter`)**:
  - Renders `ContactLinks` (email, WhatsApp, configured social links) and a link to `Privacy` (`/privacy`).
- **Language Switch (`LanguageSwitch`)**:
  - `path` prop accepts current in-locale path **including normalized query string** when on `/work` (e.g., `/work?category=client&skill=nextjs`) or `/work/<slug>` so switching EN ↔ AR always keeps the exact page, active filter, or case study (`FR-009`, `SC-004`).

---

## 4. `/work` Filter URL Contract (`Q4`, `FR-005`)

- Query parameters:
  - `category`: `'client' | 'product' | 'open-source'` (optional; invalid/unknown values ignored).
  - `skill`: lowercase kebab-case skill slug matching a published skill (optional; invalid/unknown values ignored).
- Pure URL builder `buildWorkHref({ category?, skill? })`:
  - Omits empty/undefined params (canonical order: `category` first, then `skill`).
  - Clicking an active filter toggles it off while preserving the other filter; `"All"` / `"Clear filters"` links to `/work`.
  - Works completely via `<a href>` links with zero client JavaScript.

---

## 5. `sitemap.ts` & SEO Metadata Contract

- Each public route exports `generateMetadata` with localized `title`, `description`, `alternates.canonical`, `alternates.languages` (`en`, `ar`, `x-default`), and `robots` (`SITE_INDEXABLE === 'true'`).
- Case study detail metadata omits `alternates` / returns empty metadata when the slug is not published (`notFound()`).
- `src/app/sitemap.ts` remains empty (`[]`) until `SITE_INDEXABLE=true` and `CANONICAL_HOST` are set; when enabled, it lists all 7 static routes plus every published `/work/<slug>` with `en` + `ar` `hreflang` alternates.
- `X-Robots-Tag: noindex, nofollow` remains enforced on all non-canonical hosts by `src/proxy.ts`.

---

## 6. `/api/revalidate` POST Contract (`FR-019`)

- **Method**: `POST` only (other methods → 405).
- **Headers**: `x-revalidate-ts` (Unix seconds, 5-minute replay window), `x-revalidate-signature` (HMAC-SHA256 hex of `${ts}.${rawBody}` using `REVALIDATE_SECRET`).
- **Body** (either form accepted):
  - `{ "tag": "<allowedTag>" }` (Feature 001 compatible)
  - `{ "tags": ["<allowedTag>", ...] }` (non-empty array; every entry must be in `ALLOWED_TAGS`)
- **`ALLOWED_TAGS`**:
  `site-settings`, `projects`, `skills`, `timeline`, `services`, `testimonials`, `faq`, `about-profile`, `privacy-policy`.
- **Responses**:
  - Valid signature + allowed tag(s): calls `revalidateTag(tag, { expire: 0 })` for each tag → `200 { "ok": true }`.
  - Any auth, timestamp, JSON, or tag failure: `401 { "ok": false }` (uniform non-oracle response).
