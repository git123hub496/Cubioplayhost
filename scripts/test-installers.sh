#!/bin/bash
# Tests the macOS and Linux installers without needing either OS's real tools.
#   bash scripts/test-installers.sh
cd "$(dirname "$0")/.." || exit 1
ROOT="$PWD"
LINUX="$ROOT/public/downloads/install-cubio-linux.sh"
MAC="$ROOT/public/downloads/install-cubio-mac.command"
W="$(mktemp -d)"; fails=0
ok() { if eval "$2"; then echo "PASS $1"; else echo "FAIL $1"; fails=$((fails+1)); fi; }

# --- a tiny test website with real icons ---
mkdir -p "$W/web/a" "$W/web/b" "$W/web/c" "$W/web/d"
python3 - "$W/web" <<'PY'
import struct, sys, zlib
def png(n=32):
    raw = b''.join(b'\x00' + bytes([200, 100, 20, 255]) * n for _ in range(n))
    def ch(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', n, n, 8, 6, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw)) + ch(b'IEND', b'')
root = sys.argv[1]
p = png()
open(root + '/a/index.html', 'w').write('<html><head><link rel="icon" type="image/png" href="/a/icon.png"></head></html>')
open(root + '/a/icon.png', 'wb').write(p)
# b: no <link>, only a favicon.ico that contains a PNG
ico = struct.pack('<HHH', 0, 1, 1) + struct.pack('<BBBBHHII', 32, 32, 0, 0, 1, 32, len(p), 22) + p
open(root + '/b/index.html', 'w').write('<html><head></head></html>')
open(root + '/favicon.ico', 'wb').write(ico)
# c: svg icon, href before rel and relative path
open(root + '/c/index.html', 'w').write("<html><head><link href='logo.svg' rel='icon'></head></html>")
open(root + '/c/logo.svg', 'w').write('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>')
# d: page exists but icon URL is a 404
open(root + '/d/index.html', 'w').write('<html><head><link rel="icon" href="/nope.png"></head></html>')
PY
( cd "$W/web" && python3 -m http.server 8799 >/dev/null 2>&1 & echo $! > "$W/pid" ); sleep 1
URL=http://127.0.0.1:8799

echo "=== LINUX ==="
run_linux() { # $1 = site path, $2 = HOME
  mkdir -p "$2/Desktop"
  HOME="$2" XDG_DATA_HOME= CUBIO_INSTALL_YES=1 CUBIO_NO_LAUNCH=1 CUBIO_SITE="$URL/$1/" bash "$LINUX" 2>&1
}
H="$W/home one"; out="$(run_linux a "$H")"
D="$H/.local/share"
ok "installs launcher, desktop entry, uninstaller" "[ -x '$D/cubio/launch.sh' ] && [ -f '$D/applications/cubio.desktop' ] && [ -x '$D/cubio/uninstall.sh' ]"
ok "PNG favicon found via <link rel=icon> and saved" "head -c 4 '$D/cubio/cubio.png' | od -An -tx1 | grep -q '89 50 4e 47'"
ok "desktop file points at that icon" "grep -q \"^Icon=$D/cubio/cubio.png\" '$D/applications/cubio.desktop'"
ok "Exec path is quoted (home folder has a space)" "grep -q '^Exec=\"$D/cubio/launch.sh\"' '$D/applications/cubio.desktop'"
ok "desktop shortcut copied + executable" "[ -x '$H/Desktop/Cubio.desktop' ]"
ok "desktop entry has required keys" "grep -q '^Type=Application' '$D/applications/cubio.desktop' && grep -q '^Name=Cubio' '$D/applications/cubio.desktop' && grep -q '^Categories=Game;' '$D/applications/cubio.desktop'"
command -v desktop-file-validate >/dev/null && ok "desktop-file-validate accepts it" "desktop-file-validate '$D/applications/cubio.desktop'"
# launcher with a fake Chromium
mkdir -p "$W/stub1" "$W/stub2"
printf '#!/bin/bash\necho "CHROMIUM $*"\n' > "$W/stub1/chromium"; chmod +x "$W/stub1/chromium"
printf '#!/bin/bash\necho "XDG-OPEN $*"\n' > "$W/stub2/xdg-open"; chmod +x "$W/stub2/xdg-open"
l1="$(PATH="$W/stub1" HOME="$H" "$D/cubio/launch.sh")"
ok "launcher uses an installed Chromium in app mode with its own profile" "echo '$l1' | grep -q -- '--app=$URL/a/' && echo '$l1' | grep -q -- '--user-data-dir=$D/cubio/profile'"
l2="$(PATH="$W/stub2" HOME="$H" "$D/cubio/launch.sh")"
ok "launcher falls back to the default browser when none is found" "[ \"\$l2\" = 'XDG-OPEN $URL/a/' ]"
run_linux a "$H" >/dev/null
ok "running it twice is fine (re-install)" "[ -x '$D/cubio/launch.sh' ]"
"$D/cubio/uninstall.sh" >/dev/null
ok "uninstall removes everything" "[ ! -e '$D/cubio' ] && [ ! -e '$D/applications/cubio.desktop' ] && [ ! -e '$H/Desktop/Cubio.desktop' ]"
H2="$W/h2"; run_linux b "$H2" >/dev/null
ok ".ico favicon (no <link>) -> PNG extracted from it" "head -c 4 '$H2/.local/share/cubio/cubio.png' | od -An -tx1 | grep -q '89 50 4e 47'"
rm -f "$W/web/favicon.ico"   # so case d really has no icon anywhere
H3="$W/h3"; run_linux c "$H3" >/dev/null
ok "SVG icon with href-before-rel and a relative path" "[ -f '$H3/.local/share/cubio/cubio.svg' ]"
H4="$W/h4"; out4="$(run_linux d "$H4")"
ok "no usable icon -> still installs, uses a standard icon, says so" "grep -q '^Icon=web-browser' '$H4/.local/share/applications/cubio.desktop' && echo \"\$out4\" | grep -q 'standard one'"
mkdir -p "$W/stubos"; printf '#!/bin/bash\necho Darwin\n' > "$W/stubos/uname"; chmod +x "$W/stubos/uname"
ok "Linux script refuses to run on a Mac" "PATH='$W/stubos:$PATH' bash '$LINUX' 2>&1 | grep -q 'for Linux'"

echo "=== MAC ==="
mkdir -p "$W/mstub"
printf '#!/bin/bash\necho Darwin\n' > "$W/mstub/uname"
printf '#!/bin/bash\necho "$@" >> "$MSTUB_LOG/osascript"; [ -n "$OSA_FAIL" ] && exit 1; exit 0\n' > "$W/mstub/osascript"
printf '#!/bin/bash\n# fake sips: copies input to --out\nin=""; out=""\nwhile [ $# -gt 0 ]; do\n  case "$1" in\n    --out) out="$2"; shift 2;;\n    -s|-z) shift 3;;\n    *) in="$1"; shift;;\n  esac\ndone\ncp "$in" "$out"\n' > "$W/mstub/sips"
printf '#!/bin/bash\n# fake iconutil: needs the full set of 10 sizes\nn=$(ls "$3" | wc -l); [ "$n" = 10 ] || exit 1; echo icns > "$5"\n' > "$W/mstub/iconutil"
printf '#!/bin/bash\necho "$@" >> "$MSTUB_LOG/open"\n' > "$W/mstub/open"
chmod +x "$W"/mstub/*
mac() { # $1 site path, $2 HOME ; extra env passes through
  mkdir -p "$2"; MSTUB_LOG="$W" HOME="$2" PATH="$W/mstub:$PATH" CUBIO_INSTALL_YES=1 CUBIO_NO_LAUNCH=1 CUBIO_SITE="$URL/$1/" bash "$MAC" 2>&1
}
M="$W/mac home"; mout="$(mac a "$M")"; APP="$M/Applications/Cubio.app"
ok "app bundle has the right layout" "[ -x '$APP/Contents/MacOS/Cubio' ] && [ -f '$APP/Contents/Info.plist' ] && [ -f '$APP/Contents/Resources/Cubio.icns' ]"
ok "Info.plist is valid and names the executable + icon" "python3 -c \"import plistlib,sys; p=plistlib.load(open(sys.argv[1],'rb')); assert p['CFBundleExecutable']=='Cubio' and p['CFBundleIconFile']=='Cubio' and p['CFBundlePackageType']=='APPL'\" '$APP/Contents/Info.plist'"
ok "icon pipeline ran (favicon -> png -> 10 sizes -> icns)" "[ \"\$(cat '$APP/Contents/Resources/Cubio.icns')\" = icns ]"
# launcher with a fake Chrome in /Applications
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; mkdir -p "$(dirname "$CH")"
printf '#!/bin/bash\necho "CHROME $*"\n' > "$CH"; chmod +x "$CH"
m1="$(HOME="$M" "$APP/Contents/MacOS/Cubio")"
ok "launcher opens Chrome in app mode with its own profile" "echo \"\$m1\" | grep -q -- '--app=$URL/a/' && echo \"\$m1\" | grep -q -- \"--user-data-dir=$M/Library/Application Support/Cubio/profile\""
rm -rf "/Applications/Google Chrome.app"; rmdir /Applications 2>/dev/null
mkdir -p /usr/bin; printf '#!/bin/bash\necho "OPEN $*"\n' > /usr/bin/open; chmod +x /usr/bin/open
m2="$(HOME="$M" "$APP/Contents/MacOS/Cubio")"; rm -f /usr/bin/open
ok "with no Chromium browser it opens the default browser" "[ \"\$m2\" = 'OPEN $URL/a/' ]"
bash "$M/Library/Application Support/Cubio/uninstall.sh" >/dev/null
ok "uninstall removes the app and its data" "[ ! -e '$APP' ] && [ ! -e '$M/Library/Application Support/Cubio' ]"
M2="$W/mac2"; mout2="$(mac d "$M2")"
ok "no usable icon -> installs anyway and says so" "[ -x '$M2/Applications/Cubio.app/Contents/MacOS/Cubio' ] && echo \"\$mout2\" | grep -q 'standard one'"
M3="$W/mac3"; mkdir -p "$M3"; env -u CUBIO_INSTALL_YES MSTUB_LOG="$W" OSA_FAIL=1 HOME="$M3" PATH="$W/mstub:$PATH" CUBIO_SITE="$URL/a/" bash "$MAC" >/dev/null 2>&1
ok "pressing Cancel in the dialog installs nothing" "[ ! -e '$M3/Applications/Cubio.app' ]"
M4="$W/mac4"; mkdir -p "$M4"; env -u CUBIO_INSTALL_YES MSTUB_LOG="$W" HOME="$M4" PATH="$W/mstub:$PATH" CUBIO_NO_LAUNCH=1 CUBIO_SITE="$URL/a/" bash "$MAC" >/dev/null 2>&1
ok "pressing Install in the dialog installs it (and shows a done message)" "[ -x '$M4/Applications/Cubio.app/Contents/MacOS/Cubio' ] && grep -c 'display dialog' '$W/osascript' | grep -q '[34]'"
ok "Mac script refuses to run on Linux" "bash '$MAC' 2>&1 | grep -q 'for macOS'"

kill "$(cat "$W/pid")" 2>/dev/null; rm -rf "$W"
[ "$fails" = 0 ] && echo "ALL PASSED" || echo "$fails FAILED"; exit "$fails"
