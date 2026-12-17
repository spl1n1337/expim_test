#!/usr/bin/env bash
# Hot-ish SQLite backup via `.backup` (safe with WAL).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DATA_DIR="${EXPIM_DATA_DIR:-$ROOT/backend/data}"
BACKUP_DIR="${EXPIM_BACKUP_DIR:-$ROOT/deploy/backups}"
KEEP="${EXPIM_KEEP_BACKUPS:-14}"
DB="$DATA_DIR/expim.sqlite"

mkdir -p "$BACKUP_DIR"

if [[ ! -f "$DB" ]]; then
  echo "[skip] no database at $DB"
  exit 0
fi

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
out="$BACKUP_DIR/expim-$stamp.sqlite"

if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB" ".backup '$out'"
else
  # Fallback: copy main + WAL/SHM if present (brief inconsistency risk under write load)
  cp -f "$DB" "$out"
  [[ -f "$DB-wal" ]] && cp -f "$DB-wal" "$out-wal" || true
  [[ -f "$DB-shm" ]] && cp -f "$DB-shm" "$out-shm" || true
fi

gzip -f "$out"
echo "[ok] backup -> ${out}.gz"

# prune old backups (portable: no GNU xargs -r)
while IFS= read -r old; do
  rm -f "$old"
done < <(ls -1t "$BACKUP_DIR"/expim-*.sqlite.gz 2>/dev/null | tail -n +"$((KEEP + 1))" || true)
echo "[ok] kept last $KEEP backups"
