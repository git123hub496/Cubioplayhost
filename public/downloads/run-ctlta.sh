#!/usr/bin/env bash
set -euo pipefail

echo "CTLTA - Cubio Translation Layer to Android"
if [ -f "scripts/ctlta-build.mjs" ]; then
  SCRIPT="scripts/ctlta-build.mjs"
elif [ -f "ctlta-build.mjs" ]; then
  SCRIPT="ctlta-build.mjs"
else
  echo "Could not find scripts/ctlta-build.mjs. Run this from your Cubio project root."
  exit 1
fi

echo "[1] Check local Android environment"
echo "[2] Build Debug APK (for direct install and downloads)"
echo "[3] Build Release AAB (for Google Play)"
echo "[4] Build BOTH (APK + AAB)"
echo "[5] Start local CTLTA bridge for /monitor (127.0.0.1:4177)"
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
