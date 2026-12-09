# Spike results: 001 Site Foundation

## T001 Prerequisites (checked 2026-12-09)

| Item | Status | Notes |
|---|---|---|
| Node 24.24.0 | ✅ | Installed with fnm 1.39.0 (winget `Schniz.fnm`). System Node 24.20.0 is untouched; `.nvmrc` pins 24.24.0 for this repo |
| pnpm 11.29.0 | ✅ | Through corepack 0.37 from `packageManager`. Install scripts are allowed only for the packages in `pnpm-workspace.yaml` |
| Local dev | ✅ | `pnpm dev` serves `/admin` and `/admin/login` (HTTP 200) on local Miniflare D1. Typecheck and lint pass |
| Linux build environment | ✅ | **GitHub Actions** (`.github/workflows/cloudflare.yml`, manual trigger). WSL Ubuntu wasn't installed, and Docker Desktop crashed repeatedly during `pnpm install` (machine: ~1 GB RAM free, 10 GB free on C:) |
| Cloudflare API token | ✅ | Verified active, user **adhamkishawi@gmail.com**, account `06fc2a5b…`. In git-ignored `.env.deploy` and as GitHub secrets. The Windows OAuth login (adhambinkishawi@gmail.com) stays untouched. ⚠️ The token was pasted in chat once: **roll it after the spike** |
| R2 | ❌ Not used | Needs a payment method on file and Adham has none (2026-12-09). Replaced by **KV** for the OpenNext cache; Media collection removed until a card-less storage is chosen |
| Cloudflare resources | ✅ | D1 `adham-portfolio` + `adham-portfolio-tags`, KV `adham-portfolio-cache`, workers.dev subdomain `adhamkishawi` |
| Resend API key | ⏳ Adham | Free account (3,000 emails/month). Needed for password reset in US3 |
| GitHub | ✅ | Private repo `Adhamkishawy/adham-kishawi-portfolio` (new account). `references/` photos were removed from all git history before the first push and are git-ignored |

## T012 Payload on Workers Free

_Running. Adham approved deploying the spike to a workers.dev link._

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
