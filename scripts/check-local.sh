#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -f "$ROOT_DIR/backend/.env" ]]; then
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line#"${line%%[![:space:]]*}"}"
    [[ -z "$line" || "$line" == \#* ]] && continue
    key="${line%%=*}"
    val="${line#*=}"
    if [[ -z "${!key+x}" ]]; then
      export "$key=$val"
    fi
  done < "$ROOT_DIR/backend/.env"
fi

PORT="${PORT:-8080}"
FAILURES=0

pass() { echo "[PASS] $1"; }
fail() { echo "[FAIL] $1"; FAILURES=$((FAILURES + 1)); }
warn() { echo "[WARN] $1"; }

# 1. Docker CLI & Daemon
if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  pass "Docker CLI & daemon available"
else
  fail "Docker CLI or daemon unavailable"
fi

# 2. MySQL container & readiness
MYSQL_CONTAINER=""
if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  if docker container inspect exflow-mysql-local >/dev/null 2>&1; then
    MYSQL_CONTAINER="exflow-mysql-local"
  elif docker container inspect exflow-mysql >/dev/null 2>&1; then
    MYSQL_CONTAINER="exflow-mysql"
  fi
fi

if [[ -n "$MYSQL_CONTAINER" ]]; then
  STATE="$(docker inspect -f '{{.State.Running}}' "$MYSQL_CONTAINER" 2>/dev/null || echo false)"
  if [[ "$STATE" == "true" ]]; then
    pass "MySQL container running ($MYSQL_CONTAINER)"
    if [[ -n "${DB_USERNAME:-}" && -n "${DB_PASSWORD:-}" ]]; then
      if docker exec "$MYSQL_CONTAINER" mysqladmin ping -h 127.0.0.1 -u"$DB_USERNAME" -p"$DB_PASSWORD" --silent >/dev/null 2>&1; then
        pass "MySQL authenticated ping ready ($MYSQL_CONTAINER)"
      else
        fail "MySQL ping failed ($MYSQL_CONTAINER)"
      fi
    elif docker exec "$MYSQL_CONTAINER" mysqladmin ping -h 127.0.0.1 --silent >/dev/null 2>&1; then
      pass "MySQL TCP ping ready ($MYSQL_CONTAINER)"
    else
      fail "MySQL is running but not ready for connections ($MYSQL_CONTAINER)"
    fi
  else
    fail "MySQL container exists ($MYSQL_CONTAINER) but is stopped"
  fi
else
  fail "No ExFlow MySQL container found (expected exflow-mysql-local or exflow-mysql)"
fi

# 3. Java 21 availability
JAVA_BIN=""
if [[ -n "${JAVA_HOME:-}" && -x "${JAVA_HOME}/bin/java" ]]; then
  JAVA_BIN="${JAVA_HOME}/bin/java"
elif command -v java >/dev/null 2>&1; then
  JAVA_BIN="$(command -v java)"
fi

if [[ -n "$JAVA_BIN" ]]; then
  JAVA_VER="$("$JAVA_BIN" -version 2>&1 | head -n 1 || true)"
  if [[ "$JAVA_VER" =~ \"21(\.|\"|_) ]]; then
    pass "Java 21 runtime found ($JAVA_VER)"
  else
    fail "Java 21 required, found: $JAVA_VER"
  fi
else
  fail "Java runtime not found"
fi

# 4. Frontend environment file check
if [[ -f "$ROOT_DIR/frontend/.env.local" ]]; then
  API_URL_LINE="$(grep -E '^[[:space:]]*VITE_API_BASE_URL=' "$ROOT_DIR/frontend/.env.local" | head -n 1 || true)"
  API_URL_VAL="${API_URL_LINE#*=}"
  if [[ -n "$API_URL_VAL" ]]; then
    pass "frontend/.env.local configured (VITE_API_BASE_URL=$API_URL_VAL)"
  else
    fail "frontend/.env.local missing non-empty VITE_API_BASE_URL"
  fi
else
  fail "frontend/.env.local missing"
fi

# 5. Backend environment variable presence (values never printed)
for var_name in DB_USERNAME DB_PASSWORD JWT_SECRET; do
  if [[ -n "${!var_name:-}" ]]; then
    pass "Backend env var $var_name is set in current shell/backend/.env"
  else
    warn "Backend env var $var_name not set in current shell/backend/.env (required to start backend)"
  fi
done

# 6. Backend HTTP reachability
if command -v curl >/dev/null 2>&1; then
  BACKEND_CODE="$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:${PORT}/api/v1/owner/me" || echo "000")"
  if [[ "$BACKEND_CODE" == "401" || "$BACKEND_CODE" == "200" ]]; then
    pass "Backend reachable at http://localhost:${PORT} (HTTP $BACKEND_CODE on /api/v1/owner/me)"
  else
    fail "Backend unreachable at http://localhost:${PORT} (HTTP $BACKEND_CODE)"
  fi

  FRONTEND_CODE="$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:5173/" || echo "000")"
  if [[ "$FRONTEND_CODE" == "200" ]]; then
    pass "Frontend reachable at http://localhost:5173 (HTTP 200)"
  else
    fail "Frontend unreachable at http://localhost:5173 (HTTP $FRONTEND_CODE)"
  fi
else
  fail "curl command unavailable for HTTP checks"
fi

echo ""
if [[ "$FAILURES" -eq 0 ]]; then
  echo "ExFlow local health check passed."
  exit 0
fi

echo "ExFlow local health check failed ($FAILURES failure(s))."
exit 1
