# meets.lv (meets-2)

Next.js 16 App Router + React 19 (plain JavaScript), Supabase (project `MEETS 2`, ref `qplvmhtwkjiyjmgpjzzz`), deployed to Vercel from `main`. UI copy is in Latvian.

## Database changes

- Every schema or data change goes into a new file in `supabase/migrations/` named `YYYYMMDDHHMMSS_short_name.sql` (unique version, later than the last one) and is applied with `supabase db push` or `apply_migration` using the same version and name.
- Never run DDL directly in the SQL editor or with `execute_sql` without the matching migration file: the database must stay reproducible from git.
- `database/` holds reference queries and notes, not migrations.
- To re-sync history with the live project, run the **DB migration history** workflow (Actions tab).

## Public data

- Browser code reads events through `/api/events` (light list form, `lib/catalog-wire.js`) and `/api/events/[id]` (full record). Never call `meets_public_catalog` from the browser.
- The public list is two files: `/api/events?area=lv` (Latvia, with the national teams' games and finals abroad) and `/api/events?area=abroad` (Estonia, Lithuania; `lib/catalog-area.js`). `useEvents()` reads the first; a page that needs the rest passes `abroad:true`, and the map and the catalogue switch it on when the chosen place or the map's view reaches over the border (`lib/abroad.js`). Without a chosen place or country both show Latvia. The home page's part (`?window=8`) has every country. Event pages abroad are `noindex` and out of the sitemap (`searchIndexable`).
- New public event fields must be added to `PUBLIC_FIELDS` (lib/catalog.js) and, if the list needs them, to `LIST_FIELDS` (lib/catalog-wire.js) and to the light server catalogue (`LIGHT_FIELDS` plus a migration that changes `meets_private.light_catalog_fields` and `light_catalog_rows`, and for form v2 `light_catalog_dicts` and `light_catalog_v2`, which read row cells by position; tests check they match).
- The server (`lib/events-server.js`) keeps one light copy of the catalogue per process (`meets_public_catalog_light_v2`: form v2, repeated values once per field, about half the size of v1 `meets_public_catalog_light`, which stays for older code), brings it up to date with `meets_public_catalog_light_since_v2` (only the changed events) and reads one full record with `meets_public_catalog_event` (a row of `meets_private.public_catalog_records`, which a trigger on the stored catalogue keeps at its version; when it does not, the function unpacks the catalogue as before). Do not read `meets_public_catalog` per request: it is about 8 MB and counts against Supabase egress.
- In production a new server process takes that copy from `/api/catalogue-light` (the CDN keeps it six hours, then refreshes it in the background for a day; `lib/catalog-cdn.js`) and catches up with `meets_public_catalog_light_since_v2`; when it cannot, it reads Supabase as before. The catalogue keeps two days of versions, so any CDN copy can be caught up.
- `public.events.updated_at` is public (sitemap dates, IndexNow, the catalogue's change detection). A trigger (`zz_keep_updated_at_when_unchanged`) keeps it when a write changes only bookkeeping columns (`import_run_id`, `last_change_summary`, `image_checked_at`), so imports may upsert unchanged rows. The event page gives its client components `clientEvent(event)` (lib/client-event.js), without fields they never read, such as `updated_at`.
- An event page on a server without that copy (`findEventForPage`, `lib/event-page-data.js`) reads one answer instead: `meets_public_event_page(p_key, p_today)` (the full record, or the ended event, plus the light rows the page lists: same municipality that day, the teams' games), `meets_public_event_neighbours` for an ended event's related events, and `/api/site-index` (indexable listing paths and league names, kept by the CDN for an hour). The same pure functions in `lib/event-listings.js` pick from these rows; when they cannot be enough, or after about 1.5 MB of such reads, the page reads the catalogue as before.
- Organizer events are also shared by link: `/ielugums/[token]` (page) and `/sludinajums/[token]` (printable A4 flyer) read one event through `meets_shared_event(p_token)` (lib/shared-event-server.js). Private events (`visibility='private'`, status `private`) are never reviewed and never in the catalogue or on the map.

## Cached pages (ISR)

- Event pages (`/pasakumi/[id]`) and time pages (`/pasakumi/<municipality>/<time>`) are rebuilt every hour; listing pages every 6 hours: municipality pages (next.config.mjs rewrites `/pasakumi/<municipality>` to `app/pasakumi/novads/[novads]`, pattern `MUNICIPALITY_PATH_PATTERN` in lib/seo.js), category, category × municipality and league pages.
- Vercel stores a rebuilt page again (an ISR write, counted in 8 KB units of compressed output, 200 000 per 30 days on Hobby) only when its HTML or RSC differs. Keep the server output the same from day to day: text that depends on today ("Šodien", "Rīt", "Pēc 3 dienām") is rendered in the browser (`WhenChip`, `ListingDayTitle`, `useRigaToday`), and server pages do not pass `today` to client components. Pass a client component only the fields it reads (`whenEvent`).
- `scripts/perf/isr.sh` shows which pages change on the same data an hour or a day later.

## English pages (/en)

- `/en`, `/en/weekend`, `/en/<town>` (11 towns, `EN_PLACES` in `lib/en/paths.js`; next.config.mjs rewrites only these to `app/en/places/[place]`) are rebuilt every 6 hours; `/en/events/<slug-id>` is made on request, `noindex` and closed in robots.txt. The map, accounts and organizer tools are in Latvian only.
- Every English word is in `lib/en/texts.js`, dates and prices in `lib/en/format.js`, the choice of events in `lib/en/events.js` (Latvia, no council meetings, of sport only national teams and finals). Event names and descriptions are not translated; text with Latvian letters is marked `lang="lv"`.
- `<html lang>` is `lv` in the layout; the header, footer, phone menu and cookie question choose their language from the address (`isEnPath`). A page with a pair gets hreflang from `pageMeta` (`languageAlternates`).

## Claiming imported events

- "Tas ir mans pasākums" (`/organizators/pieteikt?event=<id>`, `meets_claim_event`): one imported event, approved by an admin (`meets_admin_decide_event_claim`). The catalogue names an organizer only while its profile is public, so a claim from a non-public organizer carries `publish_profile` (the person's consent) and approving makes the profile public. What can be claimed: `meets_private.event_claimable`. The plan for claiming a whole venue is in the project doc `claude/plan_pieteikums_vietai.md`.

## Signing in halfway

- The confirmation e-mail and Google always lead to `/profils`. `lib/next-step.js` remembers the page where the person began (known paths only, two days) and `next-step-card.jsx` there offers the way back; a new page that asks to sign in halfway needs its path in `PLACES`. The event, venue and tournament forms move the draft written before signing in to the account and never overwrite the account's own.
- `/registre-vietu/grafiks` without `?venue=` (`venue-start.jsx`) opens the only venue, lists several, or makes the first one with its organizer.

## Test account

- `/izmeginat` opens "Testa konts": no password, no server account. `lib/demo/state.js` puts a session with a token the server refuses into the browser, `lib/demo/gate.js` (loaded by the layout and `lib/account-store.js`) answers every writing `/api/*` request there from `lib/demo/backend.js`, over samples from `lib/demo/seed.js`. Nothing reaches Supabase, the map, statistics or e-mail; the entries are removed after midnight in Rīga and the visitor's own hearts and drafts come back.
- A new action in `/api/organizer`, `/api/tournaments`, `/api/venue-schedule` or `/api/registries` needs an answer in `lib/demo/backend.js` too (`tests/demo.test.js` checks). Links made there open from the browser through the "not found" pages (`demo-link-page.jsx`). Never turn it into a shared Supabase account: anyone could change its password, and submissions send e-mails.

## Tournaments and team roles

- Sports tournaments: tables `meets_tournaments`, `meets_tournament_teams`, `meets_tournament_games`, `meets_tournament_scorers`. The rules (formats, schedule, tables, places, checks) are pure functions in `lib/tournament.js`, shared by `/api/tournaments`, the wizard `/registre-turnira`, the public page and the print sheets. Save a whole tournament only through `meets_tournament_save` (it keeps results of unchanged games). Formats: `round_robin` (Grupu turnīrs), `groups_places`, `groups_final` (final group, stage `final`, places `Z1…` in `settings.places`), `groups_knockout`, `knockout`, `custom` (own stages after the groups in `settings.stages`: final group, knockout or games for places, each taking a run of group places); every group format is built from `planStages()`. The wizard starts with the format.
- Public by link only: `/turniri/[token]` (published; `meets_shared_tournament`, youth tournaments hide results, coaches never shown), `/turniri/[token]/druka` (A4 sheets), court secretary `/rezultati/[token]` (`meets_scorer_tournament`, `meets_scorer_set_score`, limited to its court). A tournament has no catalogue record of its own; on the map it is the event it is linked to. A tournament can be linked to an event (`submission_id`, wizard `?event=<submission id>`; the other way round the wizard makes the event with `/registre-pasakumu/vienkarsi?tournament=<id>` and links it with `meets_tournament_link_event`). While linked, the event's `event_sports_metadata` row (`metadata_note='turnīrs'`, kept by `meets_private.sync_tournament_sports`) says its sport and, for a youth tournament, `age_group='Jaunieši'`, so it is not shown by default; the event pages `/pasakumi/[id]` and `/ielugums/[token]` show its published tournaments through `meets_event_tournaments`.
- Organizer roles: owner and admin manage the team; editor ("Rīkotājs") creates and manages; contributor ("Labotājs") edits existing events and tournaments but creates nothing; viewer reads. One event or tournament can be given to a person through an item invitation (`meets_item_access`). Check edit rights on one item with `meets_can_edit_item(kind, id, org)`, creating with `meets_org_can_edit`.

## Door pages

- `/turniri`, `/rikotajiem` and `/vietam` lead tournament makers, organizers and venues to their tool. Names and addresses are in `lib/doors.js` (footer, "Rīko ko citu?", sitemap, 308 redirects from `/turnīri` and the like); the frame is `app/components/door-page.jsx` with `door-page.css`, loaded only there. The doors differ by the plate in the hero, never by colour: rozā is the accent on navy, karmīns on light ground, karmīns never on navy.
- They are fully static (no ISR). The tournaments on `/turniri` are read in the browser from `/api/tournament-events` (the CDN keeps it six hours; `lib/tournament-list.js`: Latvia, no youth, hidden under three).
- "Atrast" on `/rikotajiem` asks `/api/venue-search?q=` (server copy of the catalogue, CDN ten minutes) and shows the answer in the place of the sample; `/rikotajiem?q=<vieta>` opens with it, so it can be sent to an organizer. `lib/venue-search.js` cleans venue names (addresses, parishes, "SH" = "Sporta halle") and leaves out towns, online events and council meetings; when a source writes places in a new way, extend its lists and test.
- `/turniri` is indexed, everything below it is not: `noindexSource` (lib/seo.js) makes the header rule `/turniri/:path+`. The sample `/turniri/paraugs` and the plates use invented data (`lib/tournament-demo.js`, `lib/venue-demo.js`), never a real venue or team.

- The tournament wizard `/registre-turnira` works without an account. The unsaved tournament is kept in the browser (`lib/tournament-draft.js`: a guest key and one per account); "Saglabāt" signs in on the same page, asks only for the organizer's name when there is none, and then saves through `meets_tournament_save`. An account's own unsaved draft is never replaced without asking. `/profils` shows "Turpināt turnīru" while a draft waits (the confirmation e-mail and Google lead there). Publishing, court links and invitations need a saved tournament.
- The public tournament page ends with links to the map around the linked event's place (`nearbyMapHref`) and to `/turniri`; links only, also for youth tournaments.

## Venue class schedule

- "Nodarbību grafiks" of a venue (`/vietas/[id]`, first tab when published) is one document per venue in `meets_venue_schedules`: `draft` (the organizer's team) and `published` (visitors). Its shape and all rules are pure functions in `lib/venue-schedule.js`, shared by the editor `/registre-vietu/grafiks?venue=<id>`, `/api/venue-schedule` and the page. Classes are not events: never in the catalogue, on the map or in the sitemap.
- Write only through `meets_venue_schedule_save` (with the loaded `revision`; a newer one answers 409) and `meets_venue_schedule_publish`. The public copy is built in the database by `meets_private.venue_schedule_public`, which leaves out contacts without "Rādīt lapā" and what a reserved time is for; `publicSchedule()` is the same for the preview. A new field stays private until it is added to both.

## Training register (trial)

- `/registre-treninu` ("Treniņu reģistrs": groups, participants, attendance, statistics) works only in the test account (`/izmeginat`): the rules are pure functions in `lib/training-register.js`, the invented data is `lib/demo/training-seed.js`, the answers are in `lib/demo/backend.js`. There is no table and no `/api/training-register` route. Do not add them before the questions about personal data (controller, retention, who sees what) are decided; illness is not a reason on purpose (health data).

## Sessions and admin

- Read the signed-in session only through `lib/account-store.js` (`useAccountSession`, `freshSession`).
- Admin rights: account e-mail in `meets_private.admin_email_allowlist` → row in `public.admin_users`; checked by `meets_private.is_meets_admin()`. There is no public admin sign-in.

## Deployments

- A push to `main` deploys to Vercel, and each deployment causes a wave of ISR writes: join waiting pull requests in one `release/…` branch and squash it into `main` once.
- `scripts/vercel-ignore.sh` (`ignoreCommand` in vercel.json) skips the deployment when the commit changes only `supabase/`, `tests/`, `.github/`, `database/` or `*.md`, or its message has `[skip deploy]`. It compares one commit with the one before, so push such a commit to `main` alone, never after a website commit in the same push.
- Merging does not apply migrations or deploy Supabase functions.

## Commands

- `npm test` — unit tests (node:test)
- `npm run build` — production build (CI runs both)
