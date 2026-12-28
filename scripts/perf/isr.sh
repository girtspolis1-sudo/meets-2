#!/bin/bash
# ISR determinism of one build: the same pages rendered by two fresh servers on the same
# data, the second with its clock an hour later (clock-shift.mjs). A page whose output
# differs would be stored again by Vercel (an ISR write) at every hourly rebuild.
#
#   scripts/perf/isr.sh <repo dir, built> <label> [pages]
# SHIFT_MS (default an hour) moves the second clock; MUTATE=n changes n events in the second
# server's data first (a catalogue version), to see how far one change reaches; BUMP=1 changes
# only updated_at of every current event there (an import rewriting unchanged rows).
set -u
DIR=$(cd "$1" && pwd); LABEL=$2; PAGES=${3:-150}
HERE=$(cd "$(dirname "$0")" && pwd); LOG=$HERE/results; mkdir -p "$LOG"
export NEXT_PUBLIC_ALLOW_INDEXING=true NEXT_PUBLIC_SITE_URL=https://www.meets.lv NEXT_TELEMETRY_DISABLED=1 SUPABASE_PUBLISHABLE_KEY=mock
fuser -k -n tcp 3010 3011 54330 54331 >/dev/null 2>&1; sleep 1
for p in 54330 54331; do (cd "$HERE" && REPO="$DIR" PORT=$p nohup node mock-supabase.mjs > "$LOG/isr-$LABEL-mock-$p.log" 2>&1 &); done
for p in 54330 54331; do for i in $(seq 1 120); do curl -s -o /dev/null "http://127.0.0.1:$p/__stats" && break; sleep 1; done; done
[ "${MUTATE:-0}" -gt 0 ] && curl -s "http://127.0.0.1:54331/__mutate?n=$MUTATE" >/dev/null
[ "${BUMP:-0}" -gt 0 ] && curl -s "http://127.0.0.1:54331/__bump" >/dev/null
COPY=$DIR-isr; rm -rf "$COPY"; mkdir -p "$COPY"
(cd "$DIR" && tar --exclude=./node_modules --exclude=./.git --exclude=./scripts/perf/node_modules -cf - .) | (cd "$COPY" && tar -xf -)
ln -s "$DIR/node_modules" "$COPY/node_modules"
for d in "$DIR" "$COPY"; do rm -rf "$d/.next/cache" "$d/.next/server/route-cache" "$d"/.next/server/app/pasakumi/*.html "$d"/.next/server/app/pasakumi/*.rsc; done
(cd "$DIR" && SUPABASE_URL=http://127.0.0.1:54330 nohup npx next start -p 3010 > "$LOG/isr-$LABEL-a.log" 2>&1 &)
(cd "$COPY" && SUPABASE_URL=http://127.0.0.1:54331 CLOCK_SHIFT_MS=${SHIFT_MS:-3660000} NODE_OPTIONS="--import $HERE/clock-shift.mjs" nohup npx next start -p 3011 > "$LOG/isr-$LABEL-b.log" 2>&1 &)
for p in 3010 3011; do for i in $(seq 1 60); do curl -s -o /dev/null "http://127.0.0.1:$p/robots.txt" && break; sleep 1; done; done
node "$HERE/isr-diff.mjs" --a http://127.0.0.1:3010 --b http://127.0.0.1:3011 --mock http://127.0.0.1:54330 --repo "$DIR" --pages "$PAGES" > "$LOG/isr-$LABEL.txt"
tail -1 "$LOG/isr-$LABEL.txt"
fuser -k -n tcp 3010 3011 54330 54331 >/dev/null 2>&1; rm -rf "$COPY"
