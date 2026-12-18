#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUNTIME_DIR="$ROOT_DIR/.exflow-local"
BACKEND_PID_FILE="$RUNTIME_DIR/backend.pid"
FRONTEND_PID_FILE="$RUNTIME_DIR/frontend.pid"
BACKEND_LOG="$RUNTIME_DIR/backend.log"
FRONTEND_LOG="$RUNTIME_DIR/frontend.log"

mkdir -p "$RUNTIME_DIR"

# Load optional git-ignored backend/.env without overriding exported shell variables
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
DB_URL="${DB_URL:-jdbc:mysql://localhost:3308/exflow?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC}"
CORS_ALLOWED_ORIGINS="${CORS_ALLOWED_ORIGINS:-http://localhost:5173}"

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Error: Required command '$1' is not installed or not on PATH." >&2
    exit 1
  fi
}

require_cmd docker
require_cmd curl
require_cmd npm

if ! docker info >/dev/null 2>&1; then
  echo "Error: Docker daemon is not running. Start Docker Desktop / Docker Engine and retry." >&2
  exit 1
fi

# Resolve Java 21 strictly from JAVA_HOME or PATH (no hardcoded OS paths)
if [[ -n "${JAVA_HOME:-}" && -x "${JAVA_HOME}/bin/java" ]]; then
  JAVA_BIN="${JAVA_HOME}/bin/java"
elif command -v java >/dev/null 2>&1; then
  JAVA_BIN="$(command -v java)"
else
  echo "Error: Java 21 not found. Set JAVA_HOME or add Java 21 to PATH." >&2
  exit 1
fi

JAVA_VERSION_LINE="$("$JAVA_BIN" -version 2>&1 | head -n 1 || true)"
if [[ ! "$JAVA_VERSION_LINE" =~ \"21(\.|\"|_) ]]; then
  echo "Error: Java 21 is required (detected: $JAVA_VERSION_LINE)." >&2
  echo "Configure JAVA_HOME to point to JDK 21 or update PATH." >&2
  exit 1
fi

# Validate mandatory backend secrets/credentials
for var_name in DB_USERNAME DB_PASSWORD JWT_SECRET; do
  if [[ -z "${!var_name:-}" ]]; then
    echo "Error: Mandatory environment variable $var_name is not set." >&2
    echo "Set it in your shell or create backend/.env from backend/.env.example." >&2
    exit 1
  fi
done

if [[ "$JWT_SECRET" == CHANGE_ME* || ${#JWT_SECRET} -lt 32 ]]; then
  echo "Error: JWT_SECRET must be a real secret at least 32 characters (256 bits) long." >&2
  exit 1
fi

if [[ "$DB_PASSWORD" == CHANGE_ME* ]]; then
  echo "Error: DB_PASSWORD is still set to a template placeholder." >&2
  exit 1
fi

# Verify frontend environment configuration exists (never silently overwrite)
if [[ ! -f "$ROOT_DIR/frontend/.env.local" ]]; then
  echo "Error: frontend/.env.local is missing." >&2
  echo "Run: cp frontend/.env.example frontend/.env.local" >&2
  exit 1
fi

if ! grep -Eq '^[[:space:]]*VITE_API_BASE_URL=.+' "$ROOT_DIR/frontend/.env.local"; then
  echo "Error: VITE_API_BASE_URL must be configured in frontend/.env.local." >&2
  exit 1
fi

# Start or reuse persistent MySQL container without altering existing volumes
MYSQL_CONTAINER=""
if docker container inspect exflow-mysql-local >/dev/null 2>&1; then
  MYSQL_CONTAINER="exflow-mysql-local"
  if [[ "$(docker inspect -f '{{.State.Running}}' exflow-mysql-local)" != "true" ]]; then
    echo "Starting existing persistent MySQL container (exflow-mysql-local)..."
    docker start exflow-mysql-local >/dev/null
  else
    echo "MySQL container (exflow-mysql-local) is already running."
  fi
else
  MYSQL_CONTAINER="exflow-mysql"
  export MYSQL_DATABASE="${MYSQL_DATABASE:-exflow}"
  export MYSQL_USER="${MYSQL_USER:-$DB_USERNAME}"
  export MYSQL_PASSWORD="${MYSQL_PASSWORD:-$DB_PASSWORD}"
  export MYSQL_ROOT_PASSWORD="${MYSQL_ROOT_PASSWORD:-$DB_PASSWORD}"
  export MYSQL_PORT="${MYSQL_PORT:-3308}"
  echo "Starting MySQL service via Docker Compose on port ${MYSQL_PORT}..."
  docker compose -f "$ROOT_DIR/docker-compose.yml" up -d mysql
fi

echo "Waiting for MySQL ($MYSQL_CONTAINER) to accept connections..."
MYSQL_READY=0
for _ in $(seq 1 30); do
  if docker exec "$MYSQL_CONTAINER" mysqladmin ping -h 127.0.0.1 -u"$DB_USERNAME" -p"$DB_PASSWORD" --silent >/dev/null 2>&1; then
    MYSQL_READY=1
    break
  fi
  sleep 1
done
if [[ "$MYSQL_READY" -ne 1 ]]; then
  echo "Error: MySQL container ($MYSQL_CONTAINER) did not become ready within 30s." >&2
  exit 1
fi
echo "MySQL is ready."

is_pid_running() {
  local pid_file="$1"
  [[ -f "$pid_file" ]] || return 1
  local pid
  pid="$(cat "$pid_file" 2>/dev/null || true)"
  [[ -n "$pid" ]] && kill -0 "$pid" >/dev/null 2>&1
}

backend_http_code() {
  curl -s -o /dev/null -w "%{http_code}" "http://localhost:${PORT}/api/v1/owner/me" || echo "000"
}

frontend_http_code() {
  curl -s -o /dev/null -w "%{http_code}" "http://localhost:5173/" || echo "000"
}

# Start Spring Boot backend if not already reachable
BACKEND_CODE="$(backend_http_code)"
if [[ "$BACKEND_CODE" == "401" || "$BACKEND_CODE" == "200" ]]; then
  echo "Backend is already reachable at http://localhost:${PORT} (HTTP $BACKEND_CODE)."
elif is_pid_running "$BACKEND_PID_FILE"; then
  echo "Backend process (PID $(cat "$BACKEND_PID_FILE")) is starting..."
else
  rm -f "$BACKEND_PID_FILE"
  JAR_PATH="$ROOT_DIR/backend/target/exflow-backend-0.0.1-SNAPSHOT.jar"
  export PORT DB_URL DB_USERNAME DB_PASSWORD JWT_SECRET CORS_ALLOWED_ORIGINS
  if [[ -f "$JAR_PATH" ]]; then
    echo "Starting Spring Boot backend from JAR on port ${PORT}..."
    nohup "$JAVA_BIN" -jar "$JAR_PATH" > "$BACKEND_LOG" 2>&1 < /dev/null &
    echo $! > "$BACKEND_PID_FILE"
  else
    require_cmd mvn
    echo "Building and starting Spring Boot backend via Maven on port ${PORT}..."
    nohup mvn -f "$ROOT_DIR/backend/pom.xml" spring-boot:run > "$BACKEND_LOG" 2>&1 < /dev/null &
    echo $! > "$BACKEND_PID_FILE"
  fi

  BACKEND_UP=0
  for _ in $(seq 1 40); do
    CODE="$(backend_http_code)"
    if [[ "$CODE" == "401" || "$CODE" == "200" ]]; then
      BACKEND_UP=1
      break
    fi
    if ! is_pid_running "$BACKEND_PID_FILE"; then
      echo "Error: Backend exited unexpectedly. Check $BACKEND_LOG." >&2
      rm -f "$BACKEND_PID_FILE"
      exit 1
    fi
    sleep 1
  done
  if [[ "$BACKEND_UP" -ne 1 ]]; then
    echo "Error: Backend did not become reachable at http://localhost:${PORT}. Check $BACKEND_LOG." >&2
    exit 1
  fi
fi

# Start Vite frontend if not already reachable
FRONTEND_CODE="$(frontend_http_code)"
if [[ "$FRONTEND_CODE" == "200" ]]; then
  echo "Frontend is already reachable at http://localhost:5173 (HTTP 200)."
elif is_pid_running "$FRONTEND_PID_FILE"; then
  echo "Frontend process (PID $(cat "$FRONTEND_PID_FILE")) is starting..."
else
  if [[ ! -d "$ROOT_DIR/frontend/node_modules" ]]; then
    echo "Error: frontend/node_modules is missing. Run 'npm --prefix frontend install' first." >&2
    exit 1
  fi
  rm -f "$FRONTEND_PID_FILE"
  echo "Starting Vite frontend dev server on http://localhost:5173..."
  nohup npm --prefix "$ROOT_DIR/frontend" run dev -- --host localhost --port 5173 --strictPort > "$FRONTEND_LOG" 2>&1 < /dev/null &
  echo $! > "$FRONTEND_PID_FILE"

  FRONTEND_UP=0
  for _ in $(seq 1 20); do
    if [[ "$(frontend_http_code)" == "200" ]]; then
      FRONTEND_UP=1
      break
    fi
    if ! is_pid_running "$FRONTEND_PID_FILE"; then
      echo "Error: Frontend dev server exited unexpectedly. Check $FRONTEND_LOG." >&2
      rm -f "$FRONTEND_PID_FILE"
      exit 1
    fi
    sleep 1
  done
  if [[ "$FRONTEND_UP" -ne 1 ]]; then
    echo "Error: Frontend did not become reachable at http://localhost:5173. Check $FRONTEND_LOG." >&2
    exit 1
  fi
fi

echo ""
echo "ExFlow local environment is ready:"
echo "  Frontend: http://localhost:5173"
echo "  Backend:  http://localhost:${PORT}"
echo "  MySQL:    container $MYSQL_CONTAINER (data preserved)"
