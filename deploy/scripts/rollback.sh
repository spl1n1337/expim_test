#!/usr/bin/env bash
# Restore latest (or given) SQLite backup and reload API.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DATA_DIR="${EXPIM_DATA_DIR:-$ROOT/backend/data}"
BACKUP_DIR="${EXPIM_BACKUP_DIR:-$ROOT/deploy/backups}"
TARGET="${1:-}"

mkdir -p "$DATA_DIR"

if [[ -z "$TARGET" ]]; then
  TARGET="$(ls -1t "$BACKUP_DIR"/expim-*.sqlite.gz 2>/dev/null | head -1 || true)"
fi

if [[ -z "$TARGET" || ! -f "$TARGET" ]]; then
  echo "No backup found. Usage: $0 [path/to/expim-....sqlite.gz]" >&2
  exit 1
fi

echo "==> restoring $TARGET"
tmp="$(mktemp)"
gunzip -c "$TARGET" > "$tmp"

# stop writers briefly
if command -v pm2 >/dev/null 2>&1 && pm2 describe expim-api >/dev/null 2>&1; then
  pm2 stop expim-api
fi

rm -f "$DATA_DIR/expim.sqlite" "$DATA_DIR/expim.sqlite-wal" "$DATA_DIR/expim.sqlite-shm"
mv "$tmp" "$DATA_DIR/expim.sqlite"

if command -v pm2 >/dev/null 2>&1; then
  pm2 start expim-api --update-env || pm2 restart expim-api --update-env
  pm2 reload expim-web --update-env || true
fi

bash "$ROOT/deploy/scripts/healthcheck.sh"
echo "[ok] rollback done"
