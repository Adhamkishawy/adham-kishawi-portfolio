#!/usr/bin/env bash
# Run a Cloudflare/OpenNext command inside a Linux container (Node 24.23 + pnpm 11.29).
#
# Why: OpenNext doesn't support native Windows builds (research.md §9). Docker Desktop gives us
# real Linux without installing WSL Ubuntu.
#
# Usage (from Git Bash in the repo root):
#   scripts/cf.sh wrangler whoami
#   scripts/cf.sh pnpm preview
#   scripts/cf.sh pnpm run deploy   (not `pnpm deploy`: that is a built-in pnpm command)
#
# Status (2026-12-09): Docker Desktop crashed during installs on Adham's machine, so builds and
# deploys moved to GitHub Actions (.github/workflows/cloudflare.yml). Kept for later use.
#
# Auth: Cloudflare API token for the adhamkishawi@gmail.com account, read from `.env.deploy`
# (git-ignored). Never commit it and never paste it in chat. Required keys:
#   CLOUDFLARE_API_TOKEN=...
#   CLOUDFLARE_ACCOUNT_ID=...
#
# Linux build outputs (node_modules, .next, .open-next, .wrangler) live in Docker volumes, so they
# never clash with the Windows dev server's files.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="$ROOT/.env.deploy"
IMAGE="node:24.23.0-bookworm"  # newest Node 24 image on Docker Hub (2026-12-09); Payload needs ^24.22.3

ENV_ARGS=()
if [ -f "$ENV_FILE" ]; then
  ENV_ARGS=(--env-file "$ENV_FILE")
else
  echo "Note: no .env.deploy, so Cloudflare commands will fail (see the comment at the top)." >&2
fi

# Git Bash on Windows: give Docker a Windows path and stop MSYS from rewriting /app paths.
if command -v cygpath >/dev/null 2>&1; then
  HOST_ROOT="$(cygpath -w "$ROOT")"
else
  HOST_ROOT="$ROOT"
fi

TTY_FLAGS=()
if [ -t 0 ] && [ -t 1 ]; then TTY_FLAGS=(-it); fi

# -m 4g and low install concurrency: full-speed `pnpm install` crashed Docker Desktop's engine on
# this machine (2026-12-09). These limits made it stable.
MSYS_NO_PATHCONV=1 docker run --rm "${TTY_FLAGS[@]}" -m 4g \
  -v "$HOST_ROOT:/app" \
  -v portfolio_node_modules:/app/node_modules \
  -v portfolio_next:/app/.next \
  -v portfolio_open_next:/app/.open-next \
  -v portfolio_wrangler:/app/.wrangler \
  -v portfolio_pnpm_store:/pnpm-store \
  -w /app \
  "${ENV_ARGS[@]}" \
  -e COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
  -e CI=1 \
  -e WRANGLER_SEND_METRICS=false \
  "$IMAGE" \
  bash -c 'set -e
    corepack enable >/dev/null
    pnpm config set store-dir /pnpm-store >/dev/null
    pnpm install --frozen-lockfile --network-concurrency=4 --child-concurrency=1 --reporter=silent
    exec "$@"' -- "$@"
