# Spike results: 001 Site Foundation

## T001 Prerequisites (checked 2026-12-09)

| Item | Status | Notes |
|---|---|---|
| Node 24.24.0 | ✅ | Installed with fnm 1.39.0 (winget `Schniz.fnm`). System Node 24.20.0 is untouched; `.nvmrc` pins 24.24.0 for this repo |
| pnpm 11.29.0 | ✅ | Through corepack 0.37 from `packageManager`. Install scripts are allowed only for the packages in `pnpm-workspace.yaml` |
| Local dev | ✅ | `pnpm dev` serves `/admin` and `/admin/login` (HTTP 200) on local Miniflare D1. Typecheck and lint pass |
| WSL Ubuntu | ⏳ Adham | Only `docker-desktop` exists. Run `wsl --install -d Ubuntu` (needs a restart), then install fnm + Node 24.24 inside it |
| Cloudflare account + `wrangler login` | ⏳ Adham | Use the account on **adhamkishawi@gmail.com**. Log in **inside WSL Ubuntu** only. Windows wrangler stays logged into adhambinkishawi@gmail.com, untouched and unused (Adham's choice) |
| R2 enabled | ⏳ Adham | Dashboard → R2 → add a payment method. **$0 within the free tier** (10 GB-month) |
| Resend API key | ⏳ Adham | Free account (3,000 emails/month). Needed for password reset in US3 |
| GitHub | ⏳ Adham | Any GitHub linking uses the **new** account on adhamkishawi@gmail.com (username `Adhamkishawy`). `gh` is logged into the **old** account `Adham-Kishawi`: add the new one with `gh auth login`, then `gh auth switch`. Repo git email is already adhamkishawi@gmail.com; no remote exists yet |

## T012 Payload on Workers Free

_Not run yet. Waiting for WSL, Cloudflare and Adham's approval to deploy to a workers.dev link._

Pass rule (T013): zero 1102 errors **and** every request under 50 D1 queries **and** p95 `cpuTime` ≤ 10 ms, over 20 logins + 20 settings-edit-view loads within 10 minutes + 10 dashboard loads. Also confirm the admin works with `cacheComponents: true`.

| Request | n | p50 cpuTime | p95 cpuTime | max D1 queries | 1102 errors |
|---|---|---|---|---|---|
| login | | | | | |
| dashboard | | | | | |
| settings edit view | | | | | |

### Prepared locally (2026-12-09, before deploy)

- The spike config is ready: real `SiteSettings` global (all data-model fields, owner-only access), `auth.passwordHashIterations: 100000` (a **Payload-wide** setting in `payload.config.ts`, not a Users option as T012/T015/T052 say), `graphQL.disable: true`, console logger, `cacheComponents: true`.
- Local check with `cacheComponents: true`: `/admin`, `/admin/create-first-user` and `/admin/login` return 200 with no errors in the dev log. `GET /api/globals/site-settings` without a session returns **403** (FR-019).
- Still to prove on Workers: CPU time and D1 query counts, and that the admin works in the built Worker.

**Decision**: _pending_
