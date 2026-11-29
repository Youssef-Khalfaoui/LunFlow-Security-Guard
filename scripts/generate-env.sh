#!/usr/bin/env bash
# Generates a .env file with strong random secrets from .env.example.
# Usage: ./scripts/generate-env.sh [--force]
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -f .env && "${1:-}" != "--force" ]]; then
  echo ".env already exists (use --force to overwrite)"; exit 0
fi
rand() { openssl rand -hex "${1:-16}"; }
cp .env.example .env
for var in MONGO_ROOT_PASSWORD LF_DBA_PASSWORD LF_APP_ADMIN_PASSWORD LF_AUTH_SERVICE_PASSWORD \
  LF_AUDIT_WRITER_PASSWORD LF_HR_MANAGER_PASSWORD LF_HR_AGENT_PASSWORD LF_FINANCE_MANAGER_PASSWORD \
  LF_ACCOUNTANT_PASSWORD LF_LOGISTICS_PASSWORD LF_PRODUCTION_PASSWORD LF_AUDITOR_PASSWORD \
  LF_SELF_SERVICE_PASSWORD LF_INTRUDER_PASSWORD; do
  sed -i "s|^${var}=.*|${var}=$(rand 16)|" .env
done
sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$(rand 48)|" .env
chmod 600 .env
echo ".env generated with random secrets (permissions 600)."
