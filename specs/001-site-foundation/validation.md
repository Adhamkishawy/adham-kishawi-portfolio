# Validation: 001 site foundation (T081)

Run on 2026-12-10 against the deployed preview `https://adham-kishawi.adhamkishawi.workers.dev` (commit `737a36b` and later) and, for the dashboard rows, against the local dashboard. In **local-admin mode** (spike T012/T013), the dashboard runs only on Adham's machine. The Worker answers 404 for `/admin` and `/api/*`, so the dashboard rows can't run on the preview.

Evidence comes from:
- **Automated tests:**
  - `pnpm test:unit`: 117 pass.
  - `pnpm test:int`: 31 pass.
  - Public e2e locally: 136 pass.
  - Public e2e against the preview (`E2E_BASE_URL=…`): 148 pass, 0 fail, after fixing two test assumptions.
  - Admin e2e (fake owner, isolated `.wrangler/e2e-state`): 26/26 pass.
- **Direct checks:** `curl` and Lighthouse CI.

| Story / criterion | Where | Result | Evidence |
|---|---|---|---|
| **US1** language | preview | ✅ pass | `us1-language.spec.ts` on the preview, all 4 projects: Accept-Language redirects, switch keeps the path, cookie return visit, `/ar` link beats an `en` cookie, works without JS |
| **US1** 404 | preview | ✅ pass | `/en/nope`, `/ar/missing` → HTTP 404 with the localized page (custom worker `worker.ts` restores the 404 OpenNext dropped) |
| **US2** edit | local dashboard | ✅ pass | admin e2e `us2-settings.spec.ts`: role change visible on `/en` and `/ar` within 60 s. On the live site the save sends a signed `/api/revalidate` (route verified: unsigned POST → 404 from the proxy, signed path covered by `revalidate.int.spec.ts`) |
| **US2** validation | local dashboard | ✅ pass | admin e2e + `site-settings.int.spec.ts`: missing Arabic is blocked and named; bad URL / email / phone are blocked |
| **US2** empty optional | local dashboard | ✅ pass | admin e2e: a cleared Facebook link disappears from the footer |
| **US3** 2FA | local dashboard | ✅ pass | admin e2e: 5 failures lock the account, events are logged (`auth.int.spec.ts`: wrong codes share the password lock, replayed step rejected) |
| **US3** backup code | local dashboard | ✅ pass | admin e2e + int: a code works once, then re-enrolment is prompted |
| **US3** no signup | preview + local | ✅ pass | preview: `/admin/*` and `/api/users` → 404. Local: `/admin/create-first-user` unreachable, APIs 401/403 without a session |
| **US3** reset | local dashboard | ⚠️ partly | Token works once and expires (int). The bilingual email is built, but **no `RESEND_API_KEY` is set yet**, so locally the email is printed to the console rather than sent |
| **US4** seed | local + production D1 | ✅ pass | `seed.int.spec.ts`; `pnpm seed` (local) and `pnpm seed:remote` (production: settings created, owner kept, checked with `wrangler d1 execute --remote`) |
| **US5** appearance | preview | ✅ pass | `us5-appearance.spec.ts` on the preview: no flash in dark mode, switch toggles and persists, Enter/Space, reduced motion is instant, pull-string not mirrored in `/ar`, readable without JS |
| **FR-025 / SC-007a** preview | preview | ✅ pass | `preview-noindex.spec.ts`: `X-Robots-Tag: noindex, nofollow`, robots meta, `robots.txt` `Allow: /` with no sitemap |
| **SC-005** a11y | preview + local | ✅ pass | axe on `/en`, `/ar`, both 404s, both appearances: 0 serious/critical. Admin login audited locally |
| **SC-008** layout | preview | ✅ pass | `layout.spec.ts` at 320/768/1280/1920 in EN/AR: no horizontal scroll, no overlap |
| **Budgets** LCP / CLS / INP | preview | ⚠️ partly | Lighthouse CI mobile, 3 runs per page on this laptop: **LCP 1.4–1.5 s ✅, CLS 0 ✅, TBT 186–402 ms** (`/ar` median 197 ✅, `/en` median 307 ❌). TBT is only the lab proxy for INP. What is left is framework runtime (React + router) after trimming next-intl from the client. Re-check with PageSpeed Insights (its daily API quota was used up during this run) and with field INP once Cloudflare Web Analytics is on |
| **SC-007** cost | Cloudflare billing | ⏳ pending | Check the billing page one week after deploy (T082) |

## Not done in this run (needs Adham)
- **T080:** enrol 2FA on Adham's phone in the local dashboard (`pnpm dashboard` → `/admin/two-factor`) and store the 10 backup codes somewhere safe.
- **US3 reset email:** create a free Resend key and set `RESEND_API_KEY`, `EMAIL_FROM` and `EMAIL_FROM_NAME` in the local `.env`. The dashboard is local, so the Worker doesn't need them.
- Roll the Cloudflare API token (it was pasted in chat), and change the owner password after the first dashboard login.
