#!/bin/bash
# Installs a published Wii Memcard Manager release on this Mac, safely:
# the new app is downloaded and checked BEFORE the running one is touched, the old app is
# moved aside (never deleted), and it is put back if anything fails after that.
#   bash scripts/install-release.sh            # latest release
#   bash scripts/install-release.sh 1.5.0      # a specific version
#   bash scripts/install-release.sh 1.5.0 x.zip   # that version, from a zip built on this Mac
set -euo pipefail
REPO=jpfiorilla/wii-memcard-manager
APP="/Applications/Wii Memcard Manager.app"
VERSION="${1:-}"
LOCAL_ZIP="${2:-}"
if [ -z "$VERSION" ]; then
  VERSION=$(curl -fsSL "https://api.github.com/repos/$REPO/releases/latest" | sed -n 's/.*"tag_name": *"v\{0,1\}\([^"]*\)".*/\1/p' | head -1)
  [ -n "$VERSION" ] || { echo "FAILED: could not find the latest release"; exit 1; }
fi
URL="https://github.com/$REPO/releases/download/v$VERSION/Wii.Memcard.Manager_$VERSION.zip"
WORK=$(mktemp -d /tmp/wmm-install.XXXXXX)
echo "installing $VERSION from ${LOCAL_ZIP:-$URL}"

# 1. Download and unpack. Nothing installed is touched yet.
if [ -n "$LOCAL_ZIP" ]; then cp "$LOCAL_ZIP" "$WORK/app.zip"; else curl -fsSL -o "$WORK/app.zip" "$URL"; fi || { echo "FAILED: $VERSION is not published (download failed). Your current app was not touched."; exit 1; }
ditto -x -k "$WORK/app.zip" "$WORK/unzipped"
NEW="$WORK/unzipped/Wii Memcard Manager.app"
[ -d "$NEW" ] || { echo "FAILED: the download has no app in it. Your current app was not touched."; exit 1; }
GOT=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$NEW/Contents/Info.plist")
[ "$GOT" = "$VERSION" ] || { echo "FAILED: downloaded app is $GOT, expected $VERSION. Your current app was not touched."; exit 1; }
xattr -cr "$NEW"

# 2. Swap: quit, move the old app aside, move the new one in; put the old one back on failure.
osascript -e 'quit app "Wii Memcard Manager"' >/dev/null 2>&1 || true
sleep 3
BACKUP="$WORK/previous.app"
[ -d "$APP" ] && mv "$APP" "$BACKUP"
if ! mv "$NEW" "$APP"; then
  [ -d "$BACKUP" ] && mv "$BACKUP" "$APP"
  open "$APP" || true
  echo "FAILED: could not install the new app; your previous app was restored and reopened."
  exit 1
fi

# 3. Start it and confirm it is running.
open "$APP"
sleep 5
if pgrep -f "Wii Memcard Manager.app/Contents/MacOS" >/dev/null; then
  echo "OK: $VERSION installed and running (previous app kept at $BACKUP until restart)"
else
  echo "WARNING: $VERSION installed but not running yet; open it from Applications"
fi
