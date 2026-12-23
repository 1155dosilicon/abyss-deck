#!/bin/sh
# Abre o Abyss Deck. Alguns sistemas (Ubuntu 24.04, por exemplo) bloqueiam o isolamento que o
# Chromium usa e o jogo nem abriria; só nesses casos ele é desligado. O jogo não acessa a internet.
cd "$(dirname "$(readlink -f "$0")")" || exit 1
if unshare -Ur true 2>/dev/null; then
  exec ./abyss-deck "$@"
fi
exec ./abyss-deck --no-sandbox "$@"
