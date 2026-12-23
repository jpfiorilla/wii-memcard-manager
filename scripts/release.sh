#!/bin/bash
# Tags a release from GitHub's main, but only if it is releasable, then gets it onto this Mac
# with finish-release.sh.
#   bash scripts/release.sh "what changed"
set -euo pipefail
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
echo "$(date +%H:%M) tagged v$APP at ${SHA:0:7}. GitHub builds it; this says what it's doing."
exec bash scripts/finish-release.sh "$APP"
