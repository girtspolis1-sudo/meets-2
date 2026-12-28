# Performance measurements (Supabase egress, page size)

Local, repeatable before/after measurements for changes to how the site reads the catalogue.
Nothing here runs in `npm test` or in production.

- `mock-supabase.mjs`: a stand-in for Supabase's REST API. PGlite (Postgres 17 in WebAssembly)
  with stub catalogue objects. The repo's own catalogue migrations (from
  `20261205054820_public_catalog_compact` on) are applied, and synthetic events are sized like
  production (4 350 current, 300 ended). It counts every RPC call and its response bytes.
- `scenarios.mjs`: request sequences against `next start`. Each one reports Supabase calls and
  MB: a fresh server's first event page, the list, a detail view, warm pages, share images,
  health checks, the Excel export, a catalogue change, a rebuild without changes, and crawler
  bursts on fresh servers (event pages, ended events, share images).
- `compare-pages.mjs`: two servers on the same data must give the same output. It compares
  event pages first (visible text, links, JSON-LD; a fresh server renders them without a
  catalogue copy), then the list rows, detail records, listing pages and sitemap URLs.
- `compare.sh <branch dir> <main dir>`: event pages rendered without a catalogue copy against
  the same pages rendered from one, on the branch and against main (three servers, three
  mocks with the same data).
- `mobile.mjs`: a phone session (Pixel 5, CPU ×4, 150 ms latency). Home → map → list, with
  requests, API bytes and time until the list data arrives.
- `run.sh`: one measured build (its own mock, clean build, all scenarios). The mock also stands
  in for the CDN copy of `/api/site-index` (read once from the built server, counted as
  `cdn:`, not as Supabase).

## Setup

```bash
cd scripts/perf && npm install      # PGlite and playwright-core, only for these scripts
```

A Chrome/Chromium binary is needed for `mobile.mjs` (`CHROME=/path/to/chrome`).

## Compare `main` with a branch

```bash
git worktree add ../meets-main origin/main && (cd ../meets-main && npm ci)
scripts/perf/run.sh ../meets-main main 3001 54322     # before
scripts/perf/run.sh . branch 3000 54321               # after
node scripts/perf/compare-pages.mjs --a http://127.0.0.1:3001 --b http://127.0.0.1:3000 --mock http://127.0.0.1:54321
node scripts/perf/mobile.mjs --app http://127.0.0.1:3001 --label main
node scripts/perf/mobile.mjs --app http://127.0.0.1:3000 --label branch
```

Both mocks make the same events (same seed). `compare-pages.mjs` reads the event list from the
`--mock` it is given. Results go to `scripts/perf/results/` (not committed).

## ISR Writes

Vercel bills an ISR write when a rebuilt page differs from the stored one, in 8 KB units of
compressed output.

- `isr.sh <dir> <label> [pages]`: two fresh servers of one build on the same data, the second
  with its clock moved (`SHIFT_MS`, default one hour; `86400000` for the next day; `MUTATE=n`
  changes n events first). `isr-diff.mjs` lists the pages whose HTML or RSC differ, that is,
  the pages Vercel would store again.
- `isr-units.mjs`: what one write of each page kind costs. On a fresh `next start` it requests
  a sample of every ISR route (sitemap paths plus the town × time and category × town pages
  that listing pages link to), then sizes what the server stored for each page under
  `.next/server/route-cache` (`.next/server/app` before Next.js 16.5: `.html`, `.rsc`,
  `.meta`, `.segments/*`): raw, gzip and brotli, and units rounded per file and for the whole
  write. Vercel's own per-route numbers decide which rounding matches.

```bash
scripts/perf/run.sh . branch 3000 54321    # or any fresh `next start` on the mock
node scripts/perf/isr-units.mjs --app http://127.0.0.1:3000 --repo . --per 30 --out scripts/perf/results/units.json
```

## Production numbers

Use the Supabase edge logs (MCP `query_logs`, source `edge_logs`, `user-agent: node`) for call
counts. The queries are in the project document `claude/prompt_optimizacija_2_posms.md`.
Response sizes come from the database (`octet_length(...)`), because the logs do not record the
size of chunked responses.
