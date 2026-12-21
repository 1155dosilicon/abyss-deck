#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
PORT="${PORT:-8765}"
cd "$DIR"
echo "⚔️  Iniciando Abyss Deck em http://localhost:${PORT}"
python3 -m http.server "$PORT" >/tmp/abyss-deck-server.log 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null || true' EXIT
sleep 0.5
if command -v firefox >/dev/null 2>&1; then
  firefox "http://localhost:${PORT}" >/dev/null 2>&1 &
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://localhost:${PORT}" >/dev/null 2>&1 &
fi
echo "Pressione Ctrl+C para encerrar o servidor."
wait "$PID"
