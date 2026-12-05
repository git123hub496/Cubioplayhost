#!/bin/bash
# Cubio installer for Linux.
# Adds Cubio to your app menu (and desktop, if you have one). It opens Cubio in its own window using
# Chrome, Chromium, Edge, Brave or Vivaldi (or your normal browser if none is installed).
# No root/sudo is needed, and nothing is installed system-wide.
#
# Run it:  curl -fsSL https://cubioplay.com/downloads/install-cubio-linux.sh | bash

SITE="${CUBIO_SITE:-https://cubioplay.com/}"
DATA="${XDG_DATA_HOME:-$HOME/.local/share}"
APPS="$DATA/applications"
HOME_DIR="$DATA/cubio"

say() { printf '%s\n' "$*"; }

if [ "$(uname -s)" != "Linux" ]; then
  say "This installer is for Linux. On a Mac use install-cubio-mac.command instead."
  exit 1
fi

# --- ask first (works even when run as: curl ... | bash) ------------------------------------------
if [ "${CUBIO_INSTALL_YES:-}" != "1" ] && [ -r /dev/tty ]; then
  printf 'Install Cubio on this computer? [Y/n] ' > /dev/tty
  read -r answer < /dev/tty
  case "$answer" in
    n|N|no|No|NO) say "Cancelled. Nothing was installed."; exit 0 ;;
  esac
fi

say "Installing Cubio..."
mkdir -p "$APPS" "$HOME_DIR" || { say "Could not create $HOME_DIR"; exit 1; }

# --- the launcher: looks for a browser each time you open Cubio -------------------------------------
{
  printf '#!/bin/bash\n'
  printf 'SITE=%q\n' "$SITE"
  cat <<'LAUNCHER'
PROFILE="${XDG_DATA_HOME:-$HOME/.local/share}/cubio/profile"
for BROWSER in google-chrome google-chrome-stable chromium chromium-browser microsoft-edge microsoft-edge-stable brave-browser brave vivaldi vivaldi-stable; do
  if command -v "$BROWSER" >/dev/null 2>&1; then
    # Its own profile, so Cubio gets its own window and remembers its size.
    exec "$BROWSER" --app="$SITE" --user-data-dir="$PROFILE" --window-size=1280,800 --no-first-run --no-default-browser-check
  fi
done
# No Chromium-based browser found: open Cubio in your normal browser instead.
exec xdg-open "$SITE"
LAUNCHER
} > "$HOME_DIR/launch.sh"
chmod +x "$HOME_DIR/launch.sh"

# --- icon: use the website's favicon (best effort; the app works without it) -----------------------
ICON="web-browser"
make_icon() {
  local tmp html href origin raw
  tmp="$(mktemp -d)" || return 1
  origin="$(printf '%s' "$SITE" | sed -E 's#^(https?://[^/]+).*#\1#')"
  html="$(curl -fsSL --max-time 15 "$SITE" 2>/dev/null | tr '\n' ' ')"
  href="$(printf '%s' "$html" | grep -Eio "<link[^>]*icon[^>]*>" | grep -Eio "href=[\"'][^\"']+[\"']" | head -n1 | sed -E "s/^href=[\"']//; s/[\"']\$//")"
  case "$href" in
    "") href="$origin/favicon.ico" ;;
    http*) ;;
    //*) href="https:$href" ;;
    /*) href="$origin$href" ;;
    *) href="${SITE%/}/$href" ;;
  esac
  raw="$tmp/icon.raw"
  if ! curl -fsSL --max-time 20 -o "$raw" "$href" 2>/dev/null || [ ! -s "$raw" ]; then
    curl -fsSL --max-time 20 -o "$raw" "$origin/favicon.ico" 2>/dev/null || return 1
    [ -s "$raw" ] || return 1
  fi
  local magic
  magic="$(head -c 4 "$raw" | od -An -tx1 | tr -d ' \n')"
  if [ "$magic" = "89504e47" ]; then
    cp "$raw" "$HOME_DIR/cubio.png" && ICON="$HOME_DIR/cubio.png"
  elif head -c 300 "$raw" | grep -qi "<svg"; then
    cp "$raw" "$HOME_DIR/cubio.svg" && ICON="$HOME_DIR/cubio.svg"
  elif [ "$magic" = "00000100" ]; then
    # .ico: pull out the biggest PNG inside it if we can, otherwise ask ImageMagick.
    if command -v python3 >/dev/null 2>&1 && python3 - "$raw" "$HOME_DIR/cubio.png" <<'PY' 2>/dev/null
import struct, sys
data = open(sys.argv[1], 'rb').read()
count = struct.unpack_from('<H', data, 4)[0]
best = None
for i in range(count):
    w, h, _, _, _, _, size, offset = struct.unpack_from('<BBBBHHII', data, 6 + i * 16)
    chunk = data[offset:offset + size]
    if chunk[:8] == b'\x89PNG\r\n\x1a\n' and (best is None or size > len(best)):
        best = chunk
if best is None:
    sys.exit(1)
open(sys.argv[2], 'wb').write(best)
PY
    then
      ICON="$HOME_DIR/cubio.png"
    elif command -v magick >/dev/null 2>&1 && magick "${raw}[0]" "$HOME_DIR/cubio.png" 2>/dev/null; then
      ICON="$HOME_DIR/cubio.png"
    elif command -v convert >/dev/null 2>&1 && convert "${raw}[0]" "$HOME_DIR/cubio.png" 2>/dev/null; then
      ICON="$HOME_DIR/cubio.png"
    else
      return 1
    fi
  else
    return 1
  fi
  rm -rf "$tmp"
}
make_icon || say "(Could not download the icon, so Cubio will use a standard one.)"

# --- the app menu entry ------------------------------------------------------------------------------
EXEC_PATH="$(printf '%s' "$HOME_DIR/launch.sh" | sed 's/%/%%/g')"
cat > "$APPS/cubio.desktop" <<DESKTOP
[Desktop Entry]
Version=1.0
Type=Application
Name=Cubio
Comment=Play Cubio
Exec="$EXEC_PATH"
Icon=$ICON
Terminal=false
Categories=Game;
StartupNotify=true
DESKTOP
chmod +x "$APPS/cubio.desktop"

# A desktop shortcut too, when the computer has a Desktop folder.
DESK="$(xdg-user-dir DESKTOP 2>/dev/null)"
[ -n "$DESK" ] || DESK="$HOME/Desktop"
if [ -d "$DESK" ]; then
  cp "$APPS/cubio.desktop" "$DESK/Cubio.desktop" && chmod +x "$DESK/Cubio.desktop"
  gio set "$DESK/Cubio.desktop" metadata::trusted true >/dev/null 2>&1 || true
fi
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APPS" >/dev/null 2>&1

# --- uninstaller --------------------------------------------------------------------------------------
cat > "$HOME_DIR/uninstall.sh" <<UNINSTALL
#!/bin/bash
rm -f "$APPS/cubio.desktop" "$DESK/Cubio.desktop"
rm -rf "$HOME_DIR"
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APPS" >/dev/null 2>&1
echo "Cubio was removed."
UNINSTALL
chmod +x "$HOME_DIR/uninstall.sh"

say "Done! Look for \"Cubio\" in your app menu."
say "To remove it later, run: bash \"$HOME_DIR/uninstall.sh\""
command -v notify-send >/dev/null 2>&1 && notify-send "Cubio" "Cubio is installed. Find it in your app menu." >/dev/null 2>&1
if [ "${CUBIO_NO_LAUNCH:-}" != "1" ]; then
  nohup "$HOME_DIR/launch.sh" >/dev/null 2>&1 &
fi
exit 0
