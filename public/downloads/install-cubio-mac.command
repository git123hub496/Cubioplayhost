#!/bin/bash
# Cubio installer for macOS.
# Makes Cubio.app in your own Applications folder. It opens Cubio in its own window using
# Chrome, Edge, Brave, Chromium or Vivaldi (or your normal browser if none is installed).
# No administrator password is needed, and nothing is installed system-wide.
#
# Run it:  curl -fsSL https://cubioplay.com/downloads/install-cubio-mac.command | bash

SITE="${CUBIO_SITE:-https://cubioplay.com/}"
APP_DIR="$HOME/Applications"
APP="$APP_DIR/Cubio.app"
DATA="$HOME/Library/Application Support/Cubio"

say() { printf '%s\n' "$*"; }

if [ "$(uname -s)" != "Darwin" ]; then
  say "This installer is for macOS. On Linux use install-cubio-linux.sh instead."
  exit 1
fi

# --- ask first -------------------------------------------------------------------------------
if [ "${CUBIO_INSTALL_YES:-}" != "1" ]; then
  if ! osascript -e 'display dialog "Install Cubio on this Mac?" with title "Cubio Setup" buttons {"Cancel", "Install"} default button "Install"' >/dev/null 2>&1; then
    say "Cancelled. Nothing was installed."
    exit 0
  fi
fi

say "Installing Cubio..."
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" "$DATA" || { say "Could not create $APP"; exit 1; }

# --- the launcher: looks for a browser each time you open Cubio ---------------------------------
{
  printf '#!/bin/bash\n'
  printf 'SITE=%q\n' "$SITE"
  cat <<'LAUNCHER'
PROFILE="$HOME/Library/Application Support/Cubio/profile"
CANDIDATES=(
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  "$HOME/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
  "$HOME/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"
  "/Applications/Chromium.app/Contents/MacOS/Chromium"
  "/Applications/Vivaldi.app/Contents/MacOS/Vivaldi"
)
for BROWSER in "${CANDIDATES[@]}"; do
  if [ -x "$BROWSER" ]; then
    # Its own profile, so Cubio gets its own window and remembers its size.
    exec "$BROWSER" --app="$SITE" --user-data-dir="$PROFILE" --window-size=1280,800 --no-first-run --no-default-browser-check
  fi
done
# No Chromium-based browser found: open Cubio in your normal browser instead.
exec /usr/bin/open "$SITE"
LAUNCHER
} > "$APP/Contents/MacOS/Cubio"
chmod +x "$APP/Contents/MacOS/Cubio"

cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>Cubio</string>
  <key>CFBundleDisplayName</key><string>Cubio</string>
  <key>CFBundleIdentifier</key><string>com.cubioplay.app</string>
  <key>CFBundleExecutable</key><string>Cubio</string>
  <key>CFBundleIconFile</key><string>Cubio</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSMinimumSystemVersion</key><string>10.13</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.games</string>
  <key>NSHighResolutionCapable</key><true/>
</dict>
</plist>
PLIST

# --- icon: use the website's favicon (best effort; the app works without it) --------------------
make_icon() {
  local tmp html href origin raw ext s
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
  ext="${href##*.}"; ext="${ext%%\?*}"
  case "$ext" in png|ico|jpg|jpeg|gif) ;; *) ext="png" ;; esac
  raw="$tmp/source.$ext"
  if ! curl -fsSL --max-time 20 -o "$raw" "$href" 2>/dev/null || [ ! -s "$raw" ]; then
    raw="$tmp/source.ico"
    curl -fsSL --max-time 20 -o "$raw" "$origin/favicon.ico" 2>/dev/null || return 1
    [ -s "$raw" ] || return 1
  fi
  sips -s format png "$raw" --out "$tmp/icon.png" >/dev/null 2>&1 || return 1
  mkdir -p "$tmp/Cubio.iconset"
  for s in 16 32 128 256 512; do
    sips -z "$s" "$s" "$tmp/icon.png" --out "$tmp/Cubio.iconset/icon_${s}x${s}.png" >/dev/null 2>&1 || return 1
    sips -z "$((s * 2))" "$((s * 2))" "$tmp/icon.png" --out "$tmp/Cubio.iconset/icon_${s}x${s}@2x.png" >/dev/null 2>&1 || return 1
  done
  iconutil -c icns "$tmp/Cubio.iconset" -o "$APP/Contents/Resources/Cubio.icns" >/dev/null 2>&1 || return 1
  rm -rf "$tmp"
}
make_icon || say "(Could not download the icon, so Cubio will use the standard one.)"

# --- uninstaller ---------------------------------------------------------------------------------
cat > "$DATA/uninstall.sh" <<UNINSTALL
#!/bin/bash
rm -rf "$APP" "$DATA"
echo "Cubio was removed."
UNINSTALL
chmod +x "$DATA/uninstall.sh"

touch "$APP"
say "Done! Cubio is in your Applications folder: $APP"
say "To remove it later: drag Cubio to the Trash, or run: bash \"$DATA/uninstall.sh\""

if [ "${CUBIO_INSTALL_YES:-}" != "1" ]; then
  osascript -e 'display dialog "Cubio is installed. Find it in your Applications folder (Home > Applications)." with title "Cubio Setup" buttons {"OK"} default button "OK"' >/dev/null 2>&1
fi
[ "${CUBIO_NO_LAUNCH:-}" = "1" ] || open "$APP" >/dev/null 2>&1
exit 0
