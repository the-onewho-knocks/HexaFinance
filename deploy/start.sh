#!/usr/bin/env bash
set -euo pipefail

export HEXAFINANCE_MARKET_API_URL="http://127.0.0.1:${APP_PORT:-${PORT:-8081}}/api"
research_port=${RESEARCH_PORT:-8000}
export STOCK_RESEARCH_AI_URL="http://127.0.0.1:$research_port"
python -m uvicorn main:app --host 127.0.0.1 --port "$research_port" &
research_pid=$!
hexafinance &
api_pid=$!

stop() {
  kill -TERM "$api_pid" "$research_pid" 2>/dev/null || true
  wait "$api_pid" "$research_pid" 2>/dev/null || true
}
trap stop EXIT
trap 'exit 0' TERM INT

# If either service stops unexpectedly, let the platform restart both.
wait -n "$api_pid" "$research_pid"
exit 1
