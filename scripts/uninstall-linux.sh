#!/usr/bin/env bash
set -euo pipefail

DESKTOP_DIR="$(xdg-user-dir DESKTOP 2>/dev/null || echo "$HOME/Desktop")"

rm -rf "$HOME/.local/opt/abyss-deck"
rm -f "$HOME/.local/bin/abyss-deck"
rm -f "$HOME/.local/share/applications/abyss-deck.desktop"
rm -f "$HOME/.local/share/icons/hicolor/512x512/apps/abyss-deck.png"
rm -f "$DESKTOP_DIR/Abyss Deck.desktop"

update-desktop-database "$HOME/.local/share/applications" >/dev/null 2>&1 || true
gtk-update-icon-cache -f -t "$HOME/.local/share/icons/hicolor" >/dev/null 2>&1 || true
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
elif command -v kbuildsycoca5 >/dev/null 2>&1; then
  kbuildsycoca5 --noincremental >/dev/null 2>&1 || true
fi

echo "🗑️  Abyss Deck removido da instalação local (saves do usuário foram preservados em ~/.config/abyss-deck)."
