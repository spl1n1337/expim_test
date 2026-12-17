#!/usr/bin/env bash
# Build + PM2 reload with pre-backup and post-healthcheck.
# Near zero-downtime: `pm2 reload` drains connections; Nest is single-instance (SQLite).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

if [[ -f "$ROOT/.env.production" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT/.env.production"
  set +a
fi

export EXPIM_AUTH_SECRET="${EXPIM_AUTH_SECRET:?Set EXPIM_AUTH_SECRET in .env.production}"
export EXPIM_DATA_DIR="${EXPIM_DATA_DIR:-$ROOT/backend/data}"
export API_ORIGIN="${API_ORIGIN:-http://127.0.0.1:3000}"

mkdir -p "$ROOT/deploy/logs" "$EXPIM_DATA_DIR" "$ROOT/deploy/backups"

echo "==> 1/5 backup database"
bash "$ROOT/deploy/scripts/backup-db.sh"

echo "==> 2/5 install + build backend"
# Install with devDependencies so nest/tsc are available for build
npm --prefix backend ci --include=dev
npm --prefix backend run build

echo "==> 3/5 install + build frontend"
npm --prefix frontend ci --include=dev --legacy-peer-deps
API_ORIGIN="$API_ORIGIN" NODE_ENV=production npm --prefix frontend run build

export NODE_ENV=production

if ! command -v pm2 >/dev/null 2>&1; then
  echo "pm2 not found. Install: npm i -g pm2" >&2
  exit 1
fi

echo "==> 4/5 pm2 reload (near-ZD)"
if pm2 describe expim-api >/dev/null 2>&1; then
  pm2 reload "$ROOT/deploy/ecosystem.config.cjs" --env production --update-env
else
  pm2 start "$ROOT/deploy/ecosystem.config.cjs" --env production
fi
pm2 save

echo "==> 5/5 healthcheck"
bash "$ROOT/deploy/scripts/healthcheck.sh"

echo
echo "Deploy complete."
echo "  UI  : http://127.0.0.1:3001"
echo "  API : http://127.0.0.1:3000/api/health"
echo "  Tip : put Nginx in front (deploy/nginx/expim.conf) for HTTPS + /api routing"
