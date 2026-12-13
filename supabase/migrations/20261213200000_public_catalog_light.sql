-- The site's servers read a light catalogue, bring it up to date with only what changed,
-- and read the full record of one event when a page needs it.
--
-- Why: almost all of the project's egress is the catalogue. In the 24 hours to
-- 13 Dec 19:30 UTC the servers read meets_public_catalog() 480 times (about 8.4 MB
-- each, about 4 GB): 203 reads by a running server whose copy had become old, 277
-- by a new server instance. Most fields of the full record are only shown on the
-- event page (full description, terms, location notes, all source links).
--
-- 1. light (json): the same events in the same order, as rows under one field list,
--    with the fields the lists, map, home page, listing pages and sitemap use. The
--    description is cleaned of tags and spaces and cut to 320 characters (the lists
--    show 280, lib/catalog-wire.js); sources keep one link per source name, as the
--    list already does. About 3.5 MB instead of 8.4 MB.
-- 2. A rebuild that gives the same events and competitions keeps the stored copy and
--    its version (built_at), so servers do not download an identical catalogue. Only
--    checked_at moves. (Today the hourly rebuild always made a new version.)
-- 3. public_catalog_versions lists, for every new version of the last two days, the
--    events that changed or left. meets_public_catalog_light_since(version) answers a
--    server that holds that version with only those rows.
-- 4. meets_public_catalog_event(id): the full public record of one current event, from
--    the same stored catalogue (event page, /api/events/[id]).
--
-- meets_public_catalog() and meets_public_catalog_compact() are unchanged; the site
-- falls back to them while this migration is not applied.

alter table meets_private.public_catalog_snapshot
  add column if not exists light json,
  add column if not exists checked_at timestamptz;

create table if not exists meets_private.public_catalog_versions (
  built_at timestamptz primary key,
  changed_ids text[] not null default '{}',
  removed_ids text[] not null default '{}',
  competitions_changed boolean not null default false
);
alter table meets_private.public_catalog_versions enable row level security;
revoke all on table meets_private.public_catalog_versions from public, anon, authenticated;

-- The fields of a light row, in this order. Keep in step with light_catalog_rows.
create or replace function meets_private.light_catalog_fields()
 returns text[]
 language sql
 immutable
 set search_path to ''
as $function$
  select array[
    'address_raw','age_group','alternative_address','attendance_mode','away_team',
    'competition_group','competition_key','competition_name','competition_stage','competition_type',
    'country_code','cover_height','cover_image_path','cover_width','date_from','date_to',
    'description','event_type','governing_body','home_team','id','latitude','location_precision',
    'longitude','map_visible','municipality','organization_id','organizer_name',
    'price_max','price_min','price_status','price_text','primary_category','settlement',
    'sources','sport_format','sport_level','status','tags','time_from','time_to',
    'time_type','title','updated_at','venue_name'
  ]::text[]
$function$;

-- Events (a jsonb array of catalogue records) as a JSON array of light rows, in the
-- given order. Every row is built in one expression (no per-field rows), which keeps
-- a full build at about 0.6 s.
create or replace function meets_private.light_catalog_rows(p_events jsonb)
 returns text
 language sql
 immutable
 set search_path to ''
as $function$
  select '[' || coalesce(string_agg(r.row_text, ',' order by r.n), '') || ']'
  from (
    select ev.n, array_to_json(array[
      (e->'address_raw')::json, (e->'age_group')::json, (e->'alternative_address')::json,
      (e->'attendance_mode')::json, (e->'away_team')::json,
      (e->'competition_group')::json, (e->'competition_key')::json, (e->'competition_name')::json,
      (e->'competition_stage')::json, (e->'competition_type')::json,
      (e->'country_code')::json, (e->'cover_height')::json, (e->'cover_image_path')::json,
      (e->'cover_width')::json, (e->'date_from')::json, (e->'date_to')::json,
      -- The same cleaning as lib/catalog-wire.js (JavaScript \s, tags to spaces, trim).
      to_json(nullif(left(btrim(regexp_replace(regexp_replace(
        coalesce(e->>'description', ''), '<[^>]*>', ' ', 'g'),
        '[\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+', ' ', 'g')), 320), '')),
      (e->'event_type')::json, (e->'governing_body')::json, (e->'home_team')::json, (e->'id')::json,
      (e->'latitude')::json, (e->'location_precision')::json,
      (e->'longitude')::json, (e->'map_visible')::json, (e->'municipality')::json,
      (e->'organization_id')::json, (e->'organizer_name')::json,
      (e->'price_max')::json, (e->'price_min')::json, (e->'price_status')::json,
      (e->'price_text')::json, (e->'primary_category')::json, (e->'settlement')::json,
      (select coalesce(jsonb_agg(s.src order by s.o), '[]'::jsonb)
         from (select distinct on (coalesce(y.src->>'source', '')) y.src, y.o
                 from jsonb_array_elements(case when jsonb_typeof(e->'sources') = 'array'
                                                then e->'sources' else '[]'::jsonb end)
                      with ordinality y(src, o)
                order by coalesce(y.src->>'source', ''), y.o) s)::json,
      (e->'sport_format')::json, (e->'sport_level')::json, (e->'status')::json, (e->'tags')::json,
      (e->'time_from')::json, (e->'time_to')::json,
      (e->'time_type')::json, (e->'title')::json, (e->'updated_at')::json, (e->'venue_name')::json
    ])::text as row_text
    from jsonb_array_elements(coalesce(p_events, '[]'::jsonb)) with ordinality ev(e, n)
  ) r
$function$;

-- {v:1, fetchedAt, competitions, fields:[...], rows:[[...], ...]}
create or replace function meets_private.light_public_catalog(p_data jsonb)
 returns json
 language sql
 immutable
 set search_path to ''
as $function$
  select ('{"v":1,"fetchedAt":' || coalesce((p_data->'fetchedAt')::text, 'null')
    || ',"competitions":' || coalesce((p_data->'competitions')::text, '[]')
    || ',"fields":' || to_json(meets_private.light_catalog_fields())::text
    || ',"rows":' || meets_private.light_catalog_rows(p_data->'events')
    || '}')::json
$function$;

revoke all on function meets_private.light_catalog_fields() from public, anon, authenticated;
revoke all on function meets_private.light_catalog_rows(jsonb) from public, anon, authenticated;
revoke all on function meets_private.light_public_catalog(jsonb) from public, anon, authenticated;

-- As in 20261205054820, plus: the light form, the change list, and no new version
-- when nothing in the catalogue changed.
create or replace function meets_private.refresh_public_catalog()
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_changes integer;
  v_data jsonb;
  v_old jsonb;
  v_complete boolean;
  v_now timestamptz := now();
begin
  -- A build that runs longer than a minute must not be joined by a second one. The lock
  -- is taken before the change rows are read, so a skipped run leaves them in place.
  if not pg_try_advisory_xact_lock(201026, 1121) then
    return;
  end if;

  -- First take the changes, then build. Every statement here gets its own snapshot
  -- (READ COMMITTED), so the build sees at least every transaction whose change row
  -- this delete removed. Rows of transactions still running are not visible to the
  -- delete and stay for the next run, so no change is lost.
  delete from meets_private.public_catalog_changes;
  get diagnostics v_changes = row_count;

  -- Nothing changed: keep the stored copy, but check it at least once an hour (a new
  -- day in Riga drops the events that ended).
  if v_changes = 0 and exists (
    select 1 from meets_private.public_catalog_snapshot
    where id = 1 and coalesce(checked_at, built_at) > v_now - interval '1 hour'
      and compact is not null and light is not null
  ) then
    return;
  end if;

  v_data := meets_private.build_public_catalog();
  select s.data, (s.compact is not null and s.light is not null) into v_old, v_complete
  from meets_private.public_catalog_snapshot s where s.id = 1;

  -- The same events and competitions as the stored copy (only the build time
  -- differs): keep the copy and its version, so the site's servers keep theirs.
  if v_old is not null and v_complete and (v_old - 'fetchedAt') = (v_data - 'fetchedAt') then
    update meets_private.public_catalog_snapshot set checked_at = v_now where id = 1;
    return;
  end if;

  -- What changed since the stored copy, for servers that already hold it. Every new
  -- version gets a row, so a server's version and all later ones are always listed
  -- (or, after two days, none of them: the server then reads the whole catalogue).
  if v_old is not null then
    insert into meets_private.public_catalog_versions (built_at, changed_ids, removed_ids, competitions_changed)
    select v_now,
      coalesce(array_agg(n.id) filter (where n.id is not null and (o.id is null or o.e is distinct from n.e)), '{}'),
      coalesce(array_agg(o.id) filter (where n.id is null), '{}'),
      (v_old->'competitions') is distinct from (v_data->'competitions')
    from (select x->>'id' as id, x as e from jsonb_array_elements(v_old->'events') x) o
    full join (select x->>'id' as id, x as e from jsonb_array_elements(v_data->'events') x) n on n.id = o.id
    on conflict (built_at) do nothing;
  else
    -- No stored copy to compare with: no older version can be brought up to date.
    delete from meets_private.public_catalog_versions;
    insert into meets_private.public_catalog_versions (built_at) values (v_now) on conflict (built_at) do nothing;
  end if;
  delete from meets_private.public_catalog_versions where built_at < v_now - interval '2 days';

  insert into meets_private.public_catalog_snapshot (id, data, compact, light, built_at, checked_at)
  values (1, v_data, meets_private.compact_public_catalog(v_data),
          meets_private.light_public_catalog(v_data), v_now, v_now)
  on conflict (id) do update set data = excluded.data, compact = excluded.compact, light = excluded.light,
    built_at = excluded.built_at, checked_at = excluded.checked_at;
end
$function$;
revoke all on function meets_private.refresh_public_catalog() from public, anon, authenticated;

-- The light catalogue for the site's server (lib/events-server.js). Null until it is built.
create or replace function public.meets_public_catalog_light()
 returns json
 language sql
 stable
 security definer
 set search_path to ''
as $function$
  select light from meets_private.public_catalog_snapshot where id = 1
$function$;

-- What changed since the version a server holds: {v:1, since, fetchedAt, competitions
-- (null when unchanged), fields, rows (current light rows of the changed events, in
-- catalogue order), removed (ids no longer in the catalogue)}. Null when that version
-- is unknown (older than two days, or never built): the server then reads the whole
-- light catalogue.
create or replace function public.meets_public_catalog_light_since(p_since timestamptz)
 returns json
 language plpgsql
 stable
 security definer
 set search_path to ''
as $function$
declare
  v_built timestamptz;
  v_data jsonb;
  v_changed text[];
  v_removed text[];
  v_competitions boolean;
begin
  select s.built_at, s.data into v_built, v_data
  from meets_private.public_catalog_snapshot s where s.id = 1;
  if v_built is null or p_since is null or p_since > v_built then
    return null;
  end if;
  if p_since < v_built and not exists (
    select 1 from meets_private.public_catalog_versions v where v.built_at = p_since
  ) then
    return null;
  end if;

  select coalesce(array_agg(distinct c.id), '{}') into v_changed
  from meets_private.public_catalog_versions v, unnest(v.changed_ids) c(id)
  where v.built_at > p_since and v.built_at <= v_built;
  select coalesce(array_agg(distinct r.id), '{}') into v_removed
  from meets_private.public_catalog_versions v, unnest(v.removed_ids) r(id)
  where v.built_at > p_since and v.built_at <= v_built;
  select coalesce(bool_or(v.competitions_changed), false) into v_competitions
  from meets_private.public_catalog_versions v
  where v.built_at > p_since and v.built_at <= v_built;
  -- An event that left and came back is in the catalogue again: not removed.
  v_removed := array(
    select r.id from unnest(v_removed) r(id)
    except select x->>'id' from jsonb_array_elements(v_data->'events') x
  );

  return ('{"v":1,"since":' || to_json(p_since)::text
    || ',"fetchedAt":' || coalesce((v_data->'fetchedAt')::text, 'null')
    || ',"competitions":' || case when v_competitions then coalesce((v_data->'competitions')::text, '[]') else 'null' end
    || ',"fields":' || to_json(meets_private.light_catalog_fields())::text
    || ',"rows":' || meets_private.light_catalog_rows(coalesce((
         select jsonb_agg(x.e order by x.n)
         from jsonb_array_elements(v_data->'events') with ordinality x(e, n)
         where x.e->>'id' = any(v_changed)), '[]'::jsonb))
    || ',"removed":' || to_json(v_removed)::text
    || '}')::json;
end
$function$;

-- The full public record of one current event (the same fields as meets_public_catalog),
-- from the stored catalogue. Null when the event is not in it.
create or replace function public.meets_public_catalog_event(p_id text)
 returns jsonb
 language sql
 stable
 security definer
 set search_path to ''
as $function$
  select x.e
  from meets_private.public_catalog_snapshot s, jsonb_array_elements(s.data->'events') x(e)
  where s.id = 1 and x.e->>'id' = lower(btrim(coalesce(p_id, '')))
  limit 1
$function$;

revoke all on function public.meets_public_catalog_light() from public, anon, authenticated;
revoke all on function public.meets_public_catalog_light_since(timestamptz) from public, anon, authenticated;
revoke all on function public.meets_public_catalog_event(text) from public, anon, authenticated;
grant execute on function public.meets_public_catalog_light() to anon, service_role;
grant execute on function public.meets_public_catalog_light_since(timestamptz) to anon, service_role;
grant execute on function public.meets_public_catalog_event(text) to anon, service_role;
comment on function public.meets_public_catalog_light() is
  'MEETS 2: the stored public catalogue in light form (list fields, rows). Server only.';
comment on function public.meets_public_catalog_light_since(timestamptz) is
  'MEETS 2: light catalogue rows changed since a version the server holds, or null. Server only.';
comment on function public.meets_public_catalog_event(text) is
  'MEETS 2: the full public record of one current event from the stored catalogue. Server only.';

-- Build the light form for the current copy now, so the site can use it at once. The
-- current version stays (no new built_at): servers keep their copy.
update meets_private.public_catalog_snapshot
set light = meets_private.light_public_catalog(data), checked_at = coalesce(checked_at, built_at)
where id = 1;
-- The current version is the first one changes can be counted from.
insert into meets_private.public_catalog_versions (built_at)
select built_at from meets_private.public_catalog_snapshot where id = 1
on conflict (built_at) do nothing;

notify pgrst, 'reload schema';
