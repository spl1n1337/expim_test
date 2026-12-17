#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_HEALTH_URL:-http://127.0.0.1:3000/api/health}"
WEB_URL="${WEB_HEALTH_URL:-http://127.0.0.1:3001/login}"
RETRIES="${HEALTH_RETRIES:-20}"
SLEEP_S="${HEALTH_SLEEP:-1}"

check() {
  local url="$1"
  local name="$2"
  local i=1
  while (( i <= RETRIES )); do
    if curl -fsS --max-time 3 "$url" >/dev/null; then
      echo "[ok] $name ($url)"
      return 0
    fi
    echo "[wait] $name attempt $i/$RETRIES"
    sleep "$SLEEP_S"
    ((i+=1))
  done
  echo "[fail] $name not healthy: $url" >&2
  return 1
}

check "$API_URL" "api"
check "$WEB_URL" "web"
echo "[ok] healthchecks passed"
