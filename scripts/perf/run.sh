#!/bin/bash
# One measured build: its own mock Supabase (the repo's catalogue migrations), a clean
# production build, then every scenario on fresh and warm servers. Results go to
# scripts/perf/results/<label>.json (not committed).
#
#   scripts/perf/run.sh <repo dir> <label> <app port> <mock port>
#
# Compare `main` with a branch: build main in a worktree (git worktree add ../meets-main
# origin/main, then npm ci there) and run this script once for each, on other ports.
set -u
DIR=$(cd "$1" && pwd); LABEL=$2; PORT=$3; MPORT=$4
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=$HERE/results/$LABEL.json; mkdir -p "$HERE/results"; rm -f "$OUT"
MOCK=http://127.0.0.1:$MPORT APP=http://127.0.0.1:$PORT
export SUPABASE_URL=$MOCK SUPABASE_PUBLISHABLE_KEY=mock NEXT_PUBLIC_ALLOW_INDEXING=true \
  NEXT_PUBLIC_SITE_URL=https://www.meets.lv NEXT_TELEMETRY_DISABLED=1 SITE_INDEX_ORIGIN=$MOCK

stop_app(){ pkill -f "next start -p $PORT" 2>/dev/null; pkill -f "next-server.*$PORT" 2>/dev/null
  for i in $(seq 1 20); do curl -s -o /dev/null "$APP" || break; sleep 0.5; done
  # A server started by `next start` shows up as next-server: stop the one on this port.
  fuser -k -n tcp "$PORT" >/dev/null 2>&1; for i in $(seq 1 20); do fuser -n tcp "$PORT" >/dev/null 2>&1 || break; sleep 0.5; done; }
start_app(){ fuser -n tcp "$PORT" >/dev/null 2>&1 && { echo "port $PORT is still taken"; exit 1; }
  (cd "$DIR" && nohup npx next start -p "$PORT" >> "$HERE/results/$LABEL-server.log" 2>&1 &)
  for i in $(seq 1 60); do curl -s -o /dev/null "$APP/robots.txt" && return; sleep 1; done; echo "server did not start"; exit 1; }
fresh(){ stop_app; rm -rf "$DIR/.next/cache" "$DIR/.next/server/route-cache" "$DIR"/.next/server/app/pasakumi/*.html "$DIR"/.next/server/app/pasakumi/*.rsc 2>/dev/null; start_app; }

# The mock for this repo's migrations (a fresh one: earlier runs change its data).
fuser -k -n tcp "$MPORT" >/dev/null 2>&1 && sleep 1
(cd "$HERE" && REPO="$DIR" PORT=$MPORT nohup node mock-supabase.mjs > "$HERE/results/$LABEL-mock.log" 2>&1 &)
for i in $(seq 1 120); do curl -s -o /dev/null "$MOCK/__stats" && break; sleep 1; done
head -1 "$HERE/results/$LABEL-mock.log"

stop_app
(cd "$DIR" && rm -rf .next && curl -s "$MOCK/__reset" >/dev/null && timeout 1200 npx next build > "$HERE/results/$LABEL-build.log" 2>&1) || { echo "build failed"; tail -30 "$HERE/results/$LABEL-build.log"; exit 1; }
echo "next build                                   $(curl -s $MOCK/__stats)"
S="node $HERE/scenarios.mjs"; A="--app $APP --mock $MOCK --repo $DIR --out $OUT"
# The CDN copy of the site index (branches that have /api/site-index), read once from a
# server that is then stopped: in production the CDN keeps it for an hour.
start_app; curl -s "$MOCK/__site-index?from=$APP"; echo " site index"
fresh; $S session $A; $S change $A; $S noop $A
fresh; $S burst-pages $A
fresh; $S burst-ended $A
fresh; $S burst-og $A
echo "results: $OUT (the server keeps running on $PORT, the mock on $MPORT)"
