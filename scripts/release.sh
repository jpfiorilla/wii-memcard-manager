#!/bin/bash
# Tags a release from GitHub's main, but only if it is releasable, then waits for the release
# to be published and installs it with install-release.sh.
#   bash scripts/release.sh "what changed"
set -euo pipefail
REPO=jpfiorilla/wii-memcard-manager
cd "$(dirname "$0")/.."
git fetch -q origin main --tags
SHA=$(git rev-parse origin/main)
show() { git show "origin/main:$1"; }
APP=$(show package.json | sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' | head -1)
WII=$(show tm-sync/source/version.h | sed -n 's/.*TMSYNC_VERSION "\([^"]*\)".*/\1/p')
META=$(show tm-sync/meta.xml | sed -n 's:.*<version>\(.*\)</version>.*:\1:p')
if [ "$APP" != "$WII" ] || [ "$APP" != "$META" ]; then
  echo "NOT RELEASED: versions disagree on main (package.json $APP, version.h $WII, meta.xml $META)"; exit 1
fi
if git ls-remote --exit-code --tags origin "refs/tags/v$APP" >/dev/null; then
  echo "NOT RELEASED: v$APP is already tagged; bump the version first"; exit 1
fi
git tag -a "v$APP" "$SHA" -m "v$APP: ${1:-release}"
git push origin "v$APP"
URL="https://github.com/$REPO/releases/download/v$APP/Wii.Memcard.Manager_$APP.zip"
echo "tagged v$APP at ${SHA:0:7}; waiting for the release build (about 5 minutes)"
for i in $(seq 1 60); do
  curl -fsIL -o /dev/null "$URL" && break
  [ "$i" = 60 ] && { echo "NOT INSTALLED: the release never published; check GitHub Actions. Your app was not touched."; exit 1; }
  sleep 20
done
bash scripts/install-release.sh "$APP"
