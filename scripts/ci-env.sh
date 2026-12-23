#!/usr/bin/env bash
# Writes a throw-away .env for CI runs (.github/workflows/ci.yml).
# Every secret is random per run and the owner is a fake local account, so
# nothing here can reach production. Never use this file for a deploy.
set -euo pipefail

rand() { openssl rand -hex "$1"; }

cat > .env <<EOF
PAYLOAD_SECRET=$(rand 32)
DASHBOARD_ENABLED=true
REVALIDATE_SECRET=$(rand 32)
PUBLIC_SITE_URL=
TOTP_ENCRYPTION_KEY=$(rand 32)
AUTH_EVENT_SALT=$(rand 16)
RATE_LIMIT_SALT=$(rand 16)
OWNER_EMAIL=ci-owner@example.com
OWNER_PASSWORD=ci-$(rand 12)-Aa1!
TURNSTILE_SITE_KEY=1x00000000000000000000AA
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
EOF
echo "ci-env: wrote a throw-away .env ($(wc -l < .env) keys)"
