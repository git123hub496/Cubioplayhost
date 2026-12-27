#!/usr/bin/env bash
set -euo pipefail

# Installs OpenJDK 21 and the Android Command-Line SDK tools on Linux servers
# so CTAT (/api/ctat/build) can compile APKs and AABs directly on the backend.

SDK_ROOT="${ANDROID_HOME:-$HOME/Android/Sdk}"
CMDLINE_URL="https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip"
TMP_ZIP="/tmp/android-cmdline-tools.zip"

if ! command -v java >/dev/null 2>&1; then
  echo "Installing OpenJDK 21 headless..."
  DEBIAN_FRONTEND=noninteractive apt-get update -qq
  DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends openjdk-21-jdk-headless unzip curl ca-certificates
else
  echo "Java already installed: $(java -version 2>&1 | head -n 1)"
fi

mkdir -p "$SDK_ROOT/cmdline-tools"

if [ ! -x "$SDK_ROOT/cmdline-tools/latest/bin/sdkmanager" ]; then
  echo "Downloading Android command-line tools..."
  curl -fsSL "$CMDLINE_URL" -o "$TMP_ZIP"
  rm -rf /tmp/cmdline-unpack
  mkdir -p /tmp/cmdline-unpack
  unzip -q "$TMP_ZIP" -d /tmp/cmdline-unpack
  rm -rf "$SDK_ROOT/cmdline-tools/latest"
  mv /tmp/cmdline-unpack/cmdline-tools "$SDK_ROOT/cmdline-tools/latest"
  rm -rf /tmp/cmdline-unpack "$TMP_ZIP"
fi

SDKMANAGER="$SDK_ROOT/cmdline-tools/latest/bin/sdkmanager"
export ANDROID_HOME="$SDK_ROOT"
export ANDROID_SDK_ROOT="$SDK_ROOT"

echo "Accepting Android SDK licenses..."
set +o pipefail
yes | "$SDKMANAGER" --sdk_root="$SDK_ROOT" --licenses >/dev/null
set -o pipefail

echo "Installing platform-tools, Android 35 platform, and build-tools 34/35..."
"$SDKMANAGER" --sdk_root="$SDK_ROOT" \
  "platform-tools" \
  "platforms;android-35" \
  "build-tools;34.0.0" \
  "build-tools;35.0.0"

echo "CTAT Android SDK setup complete at $SDK_ROOT"
