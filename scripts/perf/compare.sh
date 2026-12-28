#!/bin/bash
# Do event pages rendered without a catalogue copy match the pages rendered from one?
# Builds the branch once and runs three servers, each with its own mock (same data):
#   A  the branch, fresh: no catalogue copy, so every event page takes the single-page path
#      (MEETS_PAGE_BUDGET keeps it there for the whole run);
#   B  the branch with its copy loaded;
#   M  main (its build from run.sh), with its copy loaded.
# Then compares A with B and, after a restart of A, A with main (compare-pages.mjs).
#
#   scripts/perf/compare.sh <branch dir> <main dir>
set -u
BR=$(cd "$1" && pwd); MAIN=$(cd "$2" && pwd)
HERE=$(cd "$(dirname "$0")" && pwd); LOG=$HERE/results; mkdir -p "$LOG"
export NEXT_PUBLIC_ALLOW_INDEXING=true NEXT_PUBLIC_SITE_URL=https://www.meets.lv NEXT_TELEMETRY_DISABLED=1 SUPABASE_PUBLISHABLE_KEY=mock
M1=http://127.0.0.1:54331 M2=http://127.0.0.1:54332 M3=http://127.0.0.1:54333
A=http://127.0.0.1:3011 B=http://127.0.0.1:3012 M=http://127.0.0.1:3013
fuser -k -n tcp 54331 54332 54333 3011 3012 3013 >/dev/null 2>&1; sleep 1

mock(){ (cd "$HERE" && REPO="$1" PORT="$2" nohup node mock-supabase.mjs > "$LOG/compare-mock-$2.log" 2>&1 &)
  for i in $(seq 1 120); do curl -s -o /dev/null "http://127.0.0.1:$2/__stats" && return; sleep 1; done; echo "mock $2 did not start"; exit 1; }
serve(){ # dir port mock [env...]
  local dir=$1 port=$2 m=$3; shift 3
  rm -rf "$dir/.next/cache" "$dir/.next/server/route-cache" "$dir"/.next/server/app/pasakumi/*.html "$dir"/.next/server/app/pasakumi/*.rsc 2>/dev/null
  (cd "$dir" && env SUPABASE_URL="$m" "$@" nohup npx next start -p "$port" > "$LOG/compare-server-$port.log" 2>&1 &)
  for i in $(seq 1 60); do curl -s -o /dev/null "http://127.0.0.1:$port/robots.txt" && return; sleep 1; done; echo "server $port did not start"; exit 1; }
mock "$BR" 54331; mock "$BR" 54332; mock "$MAIN" 54333

# One build of the branch; B runs from a copy, so the two servers keep their own page caches.
(cd "$BR" && rm -rf .next && SUPABASE_URL=$M2 timeout 1200 npx next build > "$LOG/compare-build.log" 2>&1) || { echo "build failed"; tail -20 "$LOG/compare-build.log"; exit 1; }
COPY=$BR-copy; rm -rf "$COPY"; mkdir -p "$COPY"
(cd "$BR" && tar --exclude=./node_modules --exclude=./.git -cf - .) | (cd "$COPY" && tar -xf -)
ln -s "$BR/node_modules" "$COPY/node_modules"

serve "$COPY" 3012 $M2
serve "$MAIN" 3013 $M3
curl -s "$M1/__site-index?from=$B"; echo " site index for A (the CDN copy)"
serve "$BR" 3011 $M1 SITE_INDEX_ORIGIN=$M1 MEETS_PAGE_BUDGET=1000000000000

echo "== A (branch, no copy) vs B (branch, copy)"
node "$HERE/compare-pages.mjs" --a $A --b $B --mock $M1 --mock-a $M1 --warm-b --repo "$BR"; r1=$?
fuser -k -n tcp 3011 >/dev/null 2>&1; sleep 1
serve "$BR" 3011 $M1 SITE_INDEX_ORIGIN=$M1 MEETS_PAGE_BUDGET=1000000000000
echo "== A (branch, no copy) vs main (copy)"
node "$HERE/compare-pages.mjs" --a $A --b $M --mock $M1 --mock-a $M1 --warm-b --repo "$BR"; r2=$?
fuser -k -n tcp 54331 54332 54333 3011 3012 3013 >/dev/null 2>&1
exit $((r1|r2))
