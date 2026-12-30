#!/usr/bin/env bash
# Run Foxman from the repo root.
#
# Usage:
#   ./dev.sh            # desktop app (pnpm tauri dev)
#   ./dev.sh app
#   ./dev.sh -h

set -euo pipefail
set +b

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_PID=""

usage() {
  cat <<'EOF'
Foxman dev runner

Usage:
  ./dev.sh [app]

  app    Desktop client (pnpm tauri dev) — Next on :1420

Ctrl+C stops whatever this script started.
EOF
}

die() {
  echo "error: $*" >&2
  exit 1
}

ensure_pnpm() {
  command -v pnpm >/dev/null 2>&1 || die "pnpm is required (https://pnpm.io/installation)"
}

ensure_deps() {
  if [[ ! -d "$ROOT/node_modules" ]]; then
    echo "[app] pnpm install…"
    (cd "$ROOT" && pnpm install)
  fi
}

prefix_stream() {
  sed -u "s/^/[app] /" || true
}

child_pids() {
  local parent="$1"
  if command -v pgrep >/dev/null 2>&1; then
    pgrep -P "$parent" 2>/dev/null || true
  else
    ps -axo pid=,ppid= | awk -v p="$parent" '$2 == p { print $1 }'
  fi
}

collect_descendants() {
  local parent="$1"
  local child
  for child in $(child_pids "$parent"); do
    collect_descendants "$child"
    printf '%s\n' "$child"
  done
}

script_pgid() {
  ps -o pgid= -p $$ 2>/dev/null | tr -d '[:space:]'
}

snapshot_jobs() {
  local pid
  SNAPSHOT=""
  [[ -n "$APP_PID" ]] || return 0
  SNAPSHOT="$SNAPSHOT $APP_PID"
  for pid in $(collect_descendants "$APP_PID"); do
    SNAPSHOT="$SNAPSHOT $pid"
  done
}

signal_snapshot() {
  local sig="$1"
  local self_pgid pid pgid cmd
  self_pgid="$(script_pgid)"
  for pid in $SNAPSHOT; do
    [[ -n "$pid" ]] || continue
    cmd="$(ps -o command= -p "$pid" 2>/dev/null || true)"
    if [[ "$sig" != "KILL" ]]; then
      case "$cmd" in
        *'sed -u '*) continue ;;
      esac
    fi
    pgid="$(ps -o pgid= -p "$pid" 2>/dev/null | tr -d '[:space:]' || true)"
    if [[ -n "${pgid:-}" && "$pgid" != "$self_pgid" && "$pgid" != "0" && "$pgid" != "1" ]]; then
      kill "-$sig" -- "-$pgid" 2>/dev/null || true
    fi
    kill "-$sig" "$pid" 2>/dev/null || true
  done
}

any_snapshot_alive() {
  local pid
  for pid in $SNAPSHOT; do
    [[ -n "$pid" ]] || continue
    if kill -0 "$pid" 2>/dev/null; then
      return 0
    fi
  done
  return 1
}

cleanup() {
  local code=$?
  trap - EXIT INT TERM
  snapshot_jobs
  signal_snapshot INT
  local i
  for i in 1 2 3 4 5 6 7 8 9 10; do
    any_snapshot_alive || break
    sleep 0.2
  done
  if any_snapshot_alive; then
    signal_snapshot TERM
    for i in 1 2 3 4 5 6 7 8; do
      any_snapshot_alive || break
      sleep 0.2
    done
  fi
  if any_snapshot_alive; then
    snapshot_jobs
    signal_snapshot KILL
  fi
  wait 2>/dev/null || true
  exit "$code"
}

start_app() {
  ensure_deps
  echo "[app] pnpm tauri dev (frontend :1420)…"
  (
    cd "$ROOT"
    set +o pipefail
    pnpm tauri dev 2>&1 | prefix_stream
  ) &
  APP_PID=$!
  disown "$APP_PID" 2>/dev/null || true
}

wait_children() {
  while true; do
    if [[ -n "${APP_PID}" ]]; then
      if kill -0 "$APP_PID" 2>/dev/null; then
        sleep 0.5
        continue
      fi
      wait "$APP_PID" || true
      APP_PID=""
    fi
    break
  done
}

main() {
  local target="${1:-app}"

  case "$target" in
    -h|--help|help) usage; exit 0 ;;
    app) ;;
    *)
      usage >&2
      die "unknown target: $target"
      ;;
  esac

  ensure_pnpm
  trap cleanup EXIT INT TERM
  start_app
  wait_children
}

main "$@"
