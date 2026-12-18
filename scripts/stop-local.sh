#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUNTIME_DIR="$ROOT_DIR/.exflow-local"
BACKEND_PID_FILE="$RUNTIME_DIR/backend.pid"
FRONTEND_PID_FILE="$RUNTIME_DIR/frontend.pid"

STOP_MYSQL=0
if [[ "${1:-}" == "--with-mysql" ]]; then
  STOP_MYSQL=1
fi

stop_tracked_process() {
  local label="$1"
  local pid_file="$2"

  if [[ ! -f "$pid_file" ]]; then
    echo "$label: no PID file recorded (leaving any unrelated processes untouched)."
    return 0
  fi

  local pid
  pid="$(cat "$pid_file" 2>/dev/null || true)"
  if [[ -z "$pid" ]] || ! [[ "$pid" =~ ^[0-9]+$ ]]; then
    rm -f "$pid_file"
    echo "$label: invalid PID file cleared."
    return 0
  fi

  if ! kill -0 "$pid" >/dev/null 2>&1; then
    rm -f "$pid_file"
    echo "$label: process (PID $pid) is not running."
    return 0
  fi

  echo "Stopping $label (PID $pid)..."
  kill -TERM "$pid" >/dev/null 2>&1 || true

  for _ in $(seq 1 10); do
    if ! kill -0 "$pid" >/dev/null 2>&1; then
      rm -f "$pid_file"
      echo "$label stopped."
      return 0
    fi
    sleep 0.5
  done

  kill -KILL "$pid" >/dev/null 2>&1 || true
  rm -f "$pid_file"
  echo "$label force-stopped."
}

stop_tracked_process "Vite frontend" "$FRONTEND_PID_FILE"
stop_tracked_process "Spring Boot backend" "$BACKEND_PID_FILE"

if [[ "$STOP_MYSQL" -eq 1 ]]; then
  if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    if docker container inspect exflow-mysql-local >/dev/null 2>&1; then
      echo "Stopping MySQL container exflow-mysql-local (volume preserved)..."
      docker stop exflow-mysql-local >/dev/null
    elif docker container inspect exflow-mysql >/dev/null 2>&1; then
      echo "Stopping Compose MySQL container (volume preserved)..."
      docker compose -f "$ROOT_DIR/docker-compose.yml" stop mysql
    fi
  fi
else
  echo "MySQL container left running (data volume untouched). Pass --with-mysql to stop the container without removing data."
fi
