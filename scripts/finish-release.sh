#!/bin/bash
# Gets a tagged release onto this Mac, saying what is going on the whole way. GitHub normally builds
# it. When GitHub has no Mac free for a few minutes, or its build fails, it is built here instead
# (needs Rust: https://rustup.rs). Safe to stop with Ctrl+C and run again.
#   bash scripts/finish-release.sh 1.8.3
set -euo pipefail
REPO=jpfiorilla/wii-memcard-manager
API="https://api.github.com/repos/$REPO"
APP="${1:?which version? e.g. bash scripts/finish-release.sh 1.8.3}"
URL="https://github.com/$REPO/releases/download/v$APP/Wii.Memcard.Manager_$APP.zip"
LAST_ZIP="https://github.com/$REPO/releases/latest/download"
POLL=${WMM_POLL_SECONDS:-45}       # GitHub allows 60 of these an hour without signing in
PATIENCE=${WMM_QUEUE_SECONDS:-180} # how long to wait for a free Mac before building here
GIVE_UP=${WMM_GIVE_UP_SECONDS:-2400}
cd "$(dirname "$0")/.."
export PATH="$HOME/.cargo/bin:$PATH"

SAID=""
say() { [ "$1" = "$SAID" ] || echo "$(date +%H:%M) $1"; SAID="$1"; }
json() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const v=(new Function("j","return "+process.argv[1]))(JSON.parse(s));if(v!=null)console.log(v)}catch{}})' "$1"; }

RUN=""
STATE=""
# Sets STATE to what GitHub's Mac build is doing: queued (or not there yet), in_progress, success,
# failure, cancelled, or unknown when GitHub doesn't answer.
check_mac_build() {
  local reply
  STATE=unknown
  if [ -z "$RUN" ]; then
    reply=$(curl -fsS "$API/actions/runs?branch=v$APP&event=push&per_page=1" 2>/dev/null) || return 0
    RUN=$(echo "$reply" | json 'j.workflow_runs[0]?.id')
  fi
  if [ -n "$RUN" ]; then
    reply=$(curl -fsS "$API/actions/runs/$RUN/jobs" 2>/dev/null) || return 0
    STATE=$(echo "$reply" | json '(m=>m&&(m.conclusion||m.status))(j.jobs.find(x=>/macos/.test(x.name)))')
  else
    STATE=""
  fi
  STATE=${STATE:-queued}
}

build_here() {
  local work tree zip tag
  tag="v$APP"
  work=$(mktemp -d /tmp/wmm-build.XXXXXX)
  tree="$work/src"
  echo "$(date +%H:%M) building $APP on this Mac, about 5 minutes (details: $work/build.log)"
  git fetch -q origin "refs/tags/$tag:refs/tags/$tag" 2>/dev/null || true
  # A copy of exactly what was tagged, so nothing in this folder is touched or gets in.
  git -c advice.detachedHead=false clone -q --no-local --branch "$tag" . "$tree" 2>>"$work/build.log" || { echo "FAILED: could not copy $tag. Your app was not touched."; return 1; }
  # TM Sync (the Wii half) can't be compiled on a Mac: use this release's if it's out, else the latest one.
  mkdir -p "$tree/tm-sync/dist"
  curl -fsSL -o "$work/tm-sync.zip" "https://github.com/$REPO/releases/download/$tag/tm-sync-$APP.zip" 2>/dev/null || {
    local latest
    latest=$(curl -fsS "$API/releases/latest" | json 'j.tag_name.replace(/^v/,"")')
    curl -fsSL -o "$work/tm-sync.zip" "$LAST_ZIP/tm-sync-$latest.zip" || { echo "FAILED: could not download TM Sync. Your app was not touched."; return 1; }
    echo "$(date +%H:%M) including TM Sync $latest, because $APP's isn't out yet"
  }
  unzip -oq "$work/tm-sync.zip" -d "$tree/tm-sync/dist"
  (cd "$tree" && env -u CI bash -ec 'npm ci && npm test -- --run && CSC_IDENTITY_AUTO_DISCOVERY=false npm run build') >>"$work/build.log" 2>&1 || {
    echo "FAILED: the build here stopped. Last lines:"
    tail -15 "$work/build.log"
    echo "Your app was not touched."
    return 1
  }
  # Without this the app would work except for making scenarios.
  [ -x "$tree/build/slp-savestates/slp-savestates" ] || { echo "FAILED: the part that makes scenarios wasn't built. Your app was not touched."; return 1; }
  zip="$tree/release/$APP/Wii Memcard Manager_$APP.zip"
  bash scripts/install-release.sh "$APP" "$zip"
}

can_build_here() { [ "$(uname)" = Darwin ] && command -v cargo >/dev/null; }

STARTED=$(date +%s)
QUEUED_SINCE=""
WARNED=""
while true; do
  if curl -fsIL -o /dev/null "$URL" 2>/dev/null; then
    say "published"
    exec bash scripts/install-release.sh "$APP"
  fi
  NOW=$(date +%s)
  check_mac_build
  case "$STATE" in
    in_progress) say "GitHub's Mac is building it, about 8 minutes" ;;
    success) say "built; GitHub is publishing it" ;;
    failure | cancelled | timed_out)
      if can_build_here; then
        say "GitHub gave up on the Mac build ($STATE)"
        build_here; exit
      fi
      echo "NOT INSTALLED: GitHub gave up on the Mac build ($STATE), usually because it had no Mac free."
      echo "Install Rust (https://rustup.rs) to build it here, then run: bash scripts/finish-release.sh $APP"
      echo "Your app was not touched."
      exit 1 ;;
    unknown) say "GitHub isn't saying how it's going; still checking" ;;
    *)
      QUEUED_SINCE=${QUEUED_SINCE:-$NOW}
      say "waiting for GitHub to have a Mac free"
      if [ $((NOW - QUEUED_SINCE)) -ge "$PATIENCE" ]; then
        if can_build_here; then
          say "GitHub still has no Mac free, so not waiting for it"
          build_here; exit
        elif [ -z "$WARNED" ]; then
          WARNED=1
          echo "$(date +%H:%M) still none free. With Rust installed (https://rustup.rs) this would build here instead of waiting."
        fi
      fi ;;
  esac
  if [ $((NOW - STARTED)) -ge "$GIVE_UP" ]; then
    echo "NOT INSTALLED: GitHub still hasn't published $APP. Try again later: bash scripts/finish-release.sh $APP"
    echo "Your app was not touched."
    exit 1
  fi
  sleep "$POLL"
done
