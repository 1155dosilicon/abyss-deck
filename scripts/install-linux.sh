#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DIST_DIR="$REPO_DIR/dist/linux-unpacked"
ICON_SRC="$REPO_DIR/build/icon.png"

INSTALL_DIR="$HOME/.local/opt/abyss-deck"
BIN_DIR="$HOME/.local/bin"
APPS_DIR="$HOME/.local/share/applications"
ICON_DIR="$HOME/.local/share/icons/hicolor/512x512/apps"
DESKTOP_DIR="$(xdg-user-dir DESKTOP 2>/dev/null || echo "$HOME/Desktop")"

if [ ! -x "$DIST_DIR/abyss-deck" ]; then
  echo "Binário não encontrado em $DIST_DIR. Execute 'npm run build:linux' primeiro." >&2
  exit 1
fi

echo "📦 Instalando Abyss Deck em $INSTALL_DIR ..."
mkdir -p "$HOME/.local/opt" "$BIN_DIR" "$APPS_DIR" "$ICON_DIR"
rm -rf "$INSTALL_DIR"
cp -a "$DIST_DIR" "$INSTALL_DIR"
chmod +x "$INSTALL_DIR/abyss-deck"

if [ -f "$ICON_SRC" ]; then
  cp -f "$ICON_SRC" "$ICON_DIR/abyss-deck.png"
  cp -f "$ICON_SRC" "$INSTALL_DIR/icon.png"
fi

# Launcher no PATH (~/.local/bin/abyss-deck) desacoplado do terminal
cat > "$BIN_DIR/abyss-deck" <<'EOF'
#!/usr/bin/env bash
APP_BIN="$HOME/.local/opt/abyss-deck/abyss-deck"
for arg in "$@"; do
  if [ "$arg" = "--smoke-test" ] || [ "$arg" = "--foreground" ]; then
    exec "$APP_BIN" "$@"
  fi
done
if command -v setsid >/dev/null 2>&1; then
  setsid -f "$APP_BIN" "$@" </dev/null >/dev/null 2>&1
else
  nohup "$APP_BIN" "$@" </dev/null >/dev/null 2>&1 &
  disown 2>/dev/null || true
fi
EOF
chmod +x "$BIN_DIR/abyss-deck"

# Atalho no menu de aplicativos
DESKTOP_CONTENT="[Desktop Entry]
Type=Application
Version=1.0
Name=Abyss Deck
GenericName=Roguelike Deckbuilder
Comment=Roguelike de cartas RPG dark fantasy — Crônicas Infinitas
Exec=$INSTALL_DIR/abyss-deck %U
Icon=$ICON_DIR/abyss-deck.png
Terminal=false
Categories=Game;CardGame;RolePlaying;
Keywords=roguelike;cards;deckbuilder;rpg;anime;abyss;
StartupNotify=true
StartupWMClass=abyss-deck
"

printf '%s' "$DESKTOP_CONTENT" > "$APPS_DIR/abyss-deck.desktop"
chmod +x "$APPS_DIR/abyss-deck.desktop"

# Atalho na Área de Trabalho (se existir)
if [ -d "$DESKTOP_DIR" ]; then
  printf '%s' "$DESKTOP_CONTENT" > "$DESKTOP_DIR/Abyss Deck.desktop"
  chmod +x "$DESKTOP_DIR/Abyss Deck.desktop"
fi

# Atualiza caches do KDE / XDG para aparecer imediatamente no menu e ícones
update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
gtk-update-icon-cache -f -t "$HOME/.local/share/icons/hicolor" >/dev/null 2>&1 || true
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
elif command -v kbuildsycoca5 >/dev/null 2>&1; then
  kbuildsycoca5 --noincremental >/dev/null 2>&1 || true
fi

echo "✅ Abyss Deck instalado com sucesso!"
echo "   • Menu de aplicativos: Abyss Deck (categoria Jogos)"
if [ -d "$DESKTOP_DIR" ]; then
  echo "   • Área de trabalho:    $DESKTOP_DIR/Abyss Deck.desktop"
fi
echo "   • Comando global:      abyss-deck (abre desacoplado, pode fechar o terminal)"
