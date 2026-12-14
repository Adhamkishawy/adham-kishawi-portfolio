# Contract: Routes, headers and locale resolution (001)

## Public routes
| Path | Behaviour | FR |
|---|---|---|
| `/` | Redirects (307) to `/<locale>`. Resolution order: 1) `NEXT_LOCALE` cookie, 2) `Accept-Language` (Arabic above English → `ar`), 3) `en` | FR-001, FR-002 |
| `/en`, `/ar` | Home page in that locale. Explicit locale in the URL always wins, regardless of the cookie | FR-001, FR-006, US1-4 |
| `/<locale>/contact` | Contact page (004): always-SSR channels + the spam-protected form island; the Home contact band links here | 004 FR-016 |
| `/<locale>/<path>` | Future pages use the same pattern | FR-001 |
| unknown path | Localized 404 page with a link home. HTTP 404 | FR-008 |
| `/robots.txt` | Live (canonical host): allow all and reference the sitemap. Any other host: `Allow: /`, so crawlers can read the noindex header. A `Disallow` would hide the noindex from them (research §8) | FR-025 |
| `/sitemap.xml` | Only when `SITE_INDEXABLE=true`. Both locales with `hreflang` alternates | FR-005 |

## Private routes
| Path | Behaviour | FR |
|---|---|---|
| `/admin` and all sub-paths | Dashboard. Unauthenticated → login screen; no data is rendered | FR-019 |
| `/api/globals/site-settings` | Owner-only. Public pages read settings through the server-side local API, never this endpoint | FR-019 |
| `/admin/create-first-user` | Never reachable in production. The owner is created by a seed script and user creation is disabled (`access.create → false`) | FR-016 |
| `/admin/2fa/setup`, `/admin/2fa/verify` | Two-step enrolment and verification steps (exact paths are fixed in implementation) | FR-016a |
| `/api/revalidate` | POST only, HMAC-signed body `{ tag }`. Used only in local-admin fallback mode (research §1–2) | FR-013 |
| `/api/**` (CMS data API) | Rejects unauthenticated reads of non-public data and all writes without a fully authenticated session | FR-019 |

## Headers (every response)
| Header | Live | Preview | FR |
|---|---|---|---|
| `X-Robots-Tag` | — | `noindex, nofollow`, added on **every host except `CANONICAL_HOST`** (decided by host, not by build) | FR-025 |
| `Content-Language` | page locale | page locale | FR-005 |
| `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` (admin) | ✅ | ✅ | FR-019, FR-020 |

## HTML document contract (every public page)
- `<html lang="en|ar" dir="ltr|rtl" data-appearance="day|night" data-season="<activeSeason>">`. `data-appearance` is set **before first paint** (FR-023), and `data-season` comes from SiteSettings (FR-015).
- `<link rel="alternate" hreflang="en|ar|x-default">` on the live site (FR-005).
- `<meta name="robots" content="noindex">` on every page until launch, controlled by the env var `SITE_INDEXABLE` (not by the request host, because cached HTML is shared by all hosts). The host-based `X-Robots-Tag` header is the per-response protection (FR-025).
