# Quickstart: validate 001 Site Foundation

This guide shows how to run the feature and prove it meets the spec. Contracts: [routes](contracts/routes.md) · [public settings](contracts/public-settings.schema.json) · [appearance events](contracts/appearance-events.md). Data: [data-model.md](data-model.md).

## 1. Prerequisites (one-time)

| Item | Why | How |
|---|---|---|
| Node **24.24.0** | Payload needs `^24.22.3` (machine has 24.20.0) | `winget upgrade OpenJS.NodeJS.LTS` or nvm-windows `nvm install 24.24.0` |
| pnpm **11.29.0** | Pinned in `package.json` | `corepack enable` (corepack then uses the pinned version) |
| WSL Ubuntu | OpenNext build/deploy isn't supported on native Windows | `wsl --install -d Ubuntu`, then install Node 24.24 + corepack inside it |
| Cloudflare account (free) | Workers, D1, KV, DO | `pnpm wrangler login` |
| workers.dev subdomain | Preview URL | Registered once per account (`adhamkishawi`) |
| Resend account (free) | Password reset email | API key in `.dev.vars` / `wrangler secret put RESEND_API_KEY` |
| Authenticator app | 2FA | Any TOTP app (Google Authenticator, Aegis, 1Password, …) |

Secrets go in `.dev.vars` locally (copy `.dev.vars.example`) and in `wrangler secret put` for deploys. They never go in git (FR-020).

## 2. Run locally (Windows)

```bash
pnpm install
pnpm payload migrate        # local Miniflare D1 in .wrangler/state
pnpm seed                   # owner account + SiteSettings from content/seed (safe to re-run)
pnpm dev                    # http://localhost:3000  →  /en, /ar, /admin
```

- `pnpm seed` needs `OWNER_EMAIL` and `OWNER_PASSWORD` in the environment (a local `.env` works). They are only required while no owner exists, and re-running never overwrites dashboard edits.
- `pnpm seed:remote` seeds the **production** D1 instead: set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` first (e.g. from the git-ignored `.env.deploy`).
- `pnpm dashboard` runs the admin at http://localhost:3100 against the **production** D1 (local-admin mode, T013). Needs `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` and `PUBLIC_SITE_URL` + `REVALIDATE_SECRET` in the local env first — every settings save then POSTs a signed `/api/revalidate` so the live site drops its cache at once.

## 3. Automated checks (quality gates)

```bash
pnpm typecheck && pnpm lint
pnpm test:unit              # Vitest: whatsapp URL, validators, appearance + locale resolution, parity
pnpm test:int               # Vitest + Miniflare D1: settings validation, lockout, backup codes, seed idempotency
pnpm test:e2e               # Playwright + axe: EN/AR, mobile 360 px, reduced motion
pnpm check:parity           # every message key and settings pair exists in both locales
```

All of these must pass before the feature is done (constitution, quality gates 1–5).

## 4. Preview build and deploy (WSL Ubuntu)

```bash
pnpm preview                # opennextjs-cloudflare build + preview in workerd
pnpm lhci                   # Lighthouse CI against the preview: LCP ≤ 2.5 s, CLS ≤ 0.1
pnpm run deploy             # only with Adham's approval; in practice run through GitHub Actions (cloudflare.yml)
pnpm payload migrate --remote   # first deploy only (exact flag fixed in implementation)
```

**Spike first (task 1):** after the first deploy, run `pnpm wrangler tail --format pretty`, then log in and open the dashboard and the settings edit view. Record `cpuTime` and the D1 query count for each request in `specs/001-site-foundation/spike-results.md`. If requests fail with error 1102 or exceed 50 queries, switch to local-admin mode ([research.md §1](research.md)).

## 5. Validation scenarios

| Story / criterion | Steps | Expected |
|---|---|---|
| **US1** language | 1) Fresh browser set to Arabic, open `/`. 2) Switch to English. 3) Reopen `/`. 4) Open `/ar` directly with an English cookie | 1) Redirect to `/ar`, `dir="rtl"`. 2) Same page in `/en`. 3) Lands on `/en`. 4) `/ar` shown (the URL wins) |
| **US1** 404 | Open `/en/nope` and `/ar/nope` | Localized not-found page, HTTP 404, link home |
| **US2** edit | In `/admin`, change the GitHub URL and save. Reload the public `/en` within 60 s | New link visible (SC-003: under 2 min end-to-end) |
| **US2** validation | Clear the Arabic role and save. Enter a bad URL or phone and save | Save blocked; the message names the missing Arabic field or the bad format |
| **US2** empty optional | Empty the Instagram link and save | The Instagram link disappears from public pages entirely (FR-014) |
| **US3** 2FA | Log in with the right password, then enter a wrong code 5 times | Locked for 15 min; an `auth-events` entry exists |
| **US3** backup code | Log in with a password and a backup code, then reuse the same code | First attempt works; the reused code is rejected |
| **US3** no signup | Open `/admin/create-first-user` on the preview; call `/api/users` without a session | Not reachable / 401–403 |
| **US3** reset | Use "Forgot password" | Email arrives; the link works once and expires |
| **US4** seed | Fresh database → `pnpm seed`; edit a field; run `pnpm seed` again | Settings filled from the seed; the edit is **not** overwritten |
| **US5** appearance | 1) OS in dark mode, first visit. 2) Pull the lamp switch. 3) Reload. 4) Turn on reduced motion and toggle. 5) Disable JS | 1) Lamp-on, no flash. 2) ≤ 0.5 s light shift; `appearancechange` fires once with `source: 'user'`. 3) Choice kept. 4) Instant switch. 5) Follows the OS setting; content readable |
| **FR-025 / SC-007a** preview | `curl -I https://<preview>.workers.dev/en` and `curl https://<preview>.workers.dev/robots.txt` | `X-Robots-Tag: noindex, nofollow`; robots says `Allow: /` |
| **SC-005** a11y | e2e axe run on `/en`, `/ar`, 404, both appearances | 0 serious or critical violations |
| **SC-008** layout | Playwright at 320, 768, 1280 and 1920 px in EN/AR | No overlap, clipping or horizontal scroll |
| **SC-007** cost | Cloudflare dashboard → Billing after a week | $0.00 |
