#!/usr/bin/env bash
set -euo pipefail

echo "CTAT - Cubio to Android Translation"
if [ -f "scripts/ctat-build.mjs" ]; then
  SCRIPT="scripts/ctat-build.mjs"
elif [ -f "ctat-build.mjs" ]; then
  SCRIPT="ctat-build.mjs"
else
  echo "Could not find scripts/ctat-build.mjs. Run this from your Cubio project root."
  exit 1
fi

echo "[1] Check Android environment on this computer"
echo "[2] Build Debug APK"
echo "[3] Build Release AAB (Google Play)"
echo "[4] Build BOTH (APK + AAB)"
echo "[5] Start local CTAT bridge for /monitor (127.0.0.1:4177)"
printf "Choose an option (1-5): "
read -r CHOICE

case "$CHOICE" in
  1) node "$SCRIPT" --check ;;
  2) node "$SCRIPT" --format=apk --mode=debug ;;
  3) node "$SCRIPT" --format=aab --mode=release ;;
  4) node "$SCRIPT" --format=both --mode=release ;;
  5) node "$SCRIPT" --serve ;;
  *) echo "Invalid option." ; exit 1 ;;
esac
