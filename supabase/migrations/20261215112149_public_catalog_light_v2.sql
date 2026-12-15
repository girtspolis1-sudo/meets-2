-- The light catalogue in a smaller form (v2): repeated values are kept once per field.
--
-- Why: after PR #211 almost all of the project's egress is the light catalogue (about
-- 3.6 MB a read, about 0.8 MB deflated). Most of its fields repeat: 886 addresses,
-- 959 venues, 45 municipalities, 141 dates, 817 descriptions and 1 709 update times
-- across 4 453 events.
--
-- Form v2 (meets_public_catalog_light_v2, meets_public_catalog_light_since_v2):
--   {v:2, fetchedAt, competitions, fields:[...], dicts:{name:[values]}, enc:[...], rows:[[...]]}
-- - fields are the same as in v1 (meets_private.light_catalog_fields, LIGHT_FIELDS);
-- - enc names the dictionary of each field (null: the value is in the row, as in v1).
--   home_team and away_team share "team", date_from and date_to "date", time_from and
--   time_to "time";
-- - a row holds the dictionary number of the value (1, 2, ...; 0 for null);
-- - sources: each source as [number of its name in "source", url] (a source with other
--   keys stays as it is).
-- lib/events-server.js turns v2 back into the same objects as v1 (a test checks it).
--
-- v1 stays as it is (meets_public_catalog_light, _since), so the site's current code keeps
-- working; the new code reads v2 and falls back to v1 while this migration is missing.

alter table meets_private.public_catalog_snapshot add column if not exists light_v2 json;

-- The dictionary of each light field, in the order of light_catalog_fields.
create or replace function meets_private.light_catalog_dicts()
 returns text[]
 language sql
 immutable
 set search_path to ''
as $function$
  select array['address_raw', 'age_group', 'alternative_address', 'attendance_mode', 'team', 'competition_group', 'competition_key', 'competition_name', 'competition_stage', 'competition_type', 'country_code', 'cover_height', 'cover_image_path', 'cover_width', 'date', 'date', 'description', 'event_type', 'governing_body', 'team', null, 'latitude', 'location_precision', 'longitude', 'map_visible', 'municipality', 'organization_id', 'organizer_name', 'price_max', 'price_min', 'price_status', 'price_text', 'primary_category', 'settlement', 'source', 'sport_format', 'sport_level', 'status', 'tags', 'time', 'time', 'time_type', null, 'updated_at', 'venue_name']::text[]
$function$;

-- "dicts":{...},"enc":[...],"rows":[...] for light rows of form v1 (light_catalog_rows, as
-- jsonb), in the given order. Built from v1 itself, so it holds exactly the same values;
-- the dictionaries hold only the values of these rows.
create or replace function meets_private.light_catalog_v2(p_rows jsonb)
 returns text
 language sql
 immutable
 set search_path to ''
as $function$
  with ev as materialized (
    select ev.n, ev.r from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) with ordinality ev(r, n)
  ),
  vals as (
    select x.k, x.v from ev cross join lateral (values
          ('address_raw', ev.r->0), ('age_group', ev.r->1), ('alternative_address', ev.r->2), ('attendance_mode', ev.r->3),
          ('team', ev.r->4), ('competition_group', ev.r->5), ('competition_key', ev.r->6), ('competition_name', ev.r->7),
          ('competition_stage', ev.r->8), ('competition_type', ev.r->9), ('country_code', ev.r->10), ('cover_height', ev.r->11),
          ('cover_image_path', ev.r->12), ('cover_width', ev.r->13), ('date', ev.r->14), ('date', ev.r->15),
          ('description', ev.r->16), ('event_type', ev.r->17), ('governing_body', ev.r->18), ('team', ev.r->19),
          ('latitude', ev.r->21), ('location_precision', ev.r->22), ('longitude', ev.r->23), ('map_visible', ev.r->24),
          ('municipality', ev.r->25), ('organization_id', ev.r->26), ('organizer_name', ev.r->27), ('price_max', ev.r->28),
          ('price_min', ev.r->29), ('price_status', ev.r->30), ('price_text', ev.r->31), ('primary_category', ev.r->32),
          ('settlement', ev.r->33), ('sport_format', ev.r->35), ('sport_level', ev.r->36), ('status', ev.r->37),
          ('tags', ev.r->38), ('time', ev.r->39), ('time', ev.r->40), ('time_type', ev.r->41),
          ('updated_at', ev.r->43), ('venue_name', ev.r->44)
    ) x(k, v)
    union all
    select 'source', y.s->'source'
    from ev, jsonb_array_elements(case when jsonb_typeof(ev.r->34) = 'array' then ev.r->34 else '[]'::jsonb end) y(s)
    where jsonb_typeof(y.s) = 'object' and jsonb_typeof(y.s->'source') = 'string'
  ),
  -- Every value of a dictionary once, numbered from 1 in a fixed order (0 stands for null).
  dict as materialized (
    select z.k, z.v, row_number() over (partition by z.k order by z.v) as i
    from (select distinct vals.k, vals.v from vals where vals.v is not null and vals.v <> 'null'::jsonb) z
  ),
  mp as (
    select
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'address_raw') as "address_raw",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'age_group') as "age_group",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'alternative_address') as "alternative_address",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'attendance_mode') as "attendance_mode",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'competition_group') as "competition_group",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'competition_key') as "competition_key",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'competition_name') as "competition_name",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'competition_stage') as "competition_stage",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'competition_type') as "competition_type",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'country_code') as "country_code",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'cover_height') as "cover_height",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'cover_image_path') as "cover_image_path",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'cover_width') as "cover_width",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'date') as "date",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'description') as "description",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'event_type') as "event_type",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'governing_body') as "governing_body",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'latitude') as "latitude",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'location_precision') as "location_precision",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'longitude') as "longitude",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'map_visible') as "map_visible",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'municipality') as "municipality",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'organization_id') as "organization_id",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'organizer_name') as "organizer_name",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'price_max') as "price_max",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'price_min') as "price_min",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'price_status') as "price_status",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'price_text') as "price_text",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'primary_category') as "primary_category",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'settlement') as "settlement",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'source') as "source",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'sport_format') as "sport_format",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'sport_level') as "sport_level",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'status') as "status",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'tags') as "tags",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'team') as "team",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'time') as "time",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'time_type') as "time_type",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'updated_at') as "updated_at",
      jsonb_object_agg(d.v::text, d.i) filter (where d.k = 'venue_name') as "venue_name"
    from dict d
  ),
  dicts as (
    select '{' || coalesce(string_agg(to_json(g.k)::text || ':' || g.arr, ',' order by g.k), '') || '}' as t
    from (select dict.k, '[' || string_agg(dict.v::text, ',' order by dict.i) || ']' as arr from dict group by dict.k) g
  )
  select '"dicts":' || (select dicts.t from dicts)
    || ',"enc":' || to_json(meets_private.light_catalog_dicts())::text
    || ',"rows":[' || coalesce((select string_agg(r.row_text, ',' order by r.n) from (
      select ev.n, array_to_json(array[
        to_json(coalesce((mp."address_raw"->>(ev.r->0)::text)::int, 0)) /* address_raw */,
        to_json(coalesce((mp."age_group"->>(ev.r->1)::text)::int, 0)) /* age_group */,
        to_json(coalesce((mp."alternative_address"->>(ev.r->2)::text)::int, 0)) /* alternative_address */,
        to_json(coalesce((mp."attendance_mode"->>(ev.r->3)::text)::int, 0)) /* attendance_mode */,
        to_json(coalesce((mp."team"->>(ev.r->4)::text)::int, 0)) /* away_team */,
        to_json(coalesce((mp."competition_group"->>(ev.r->5)::text)::int, 0)) /* competition_group */,
        to_json(coalesce((mp."competition_key"->>(ev.r->6)::text)::int, 0)) /* competition_key */,
        to_json(coalesce((mp."competition_name"->>(ev.r->7)::text)::int, 0)) /* competition_name */,
        to_json(coalesce((mp."competition_stage"->>(ev.r->8)::text)::int, 0)) /* competition_stage */,
        to_json(coalesce((mp."competition_type"->>(ev.r->9)::text)::int, 0)) /* competition_type */,
        to_json(coalesce((mp."country_code"->>(ev.r->10)::text)::int, 0)) /* country_code */,
        to_json(coalesce((mp."cover_height"->>(ev.r->11)::text)::int, 0)) /* cover_height */,
        to_json(coalesce((mp."cover_image_path"->>(ev.r->12)::text)::int, 0)) /* cover_image_path */,
        to_json(coalesce((mp."cover_width"->>(ev.r->13)::text)::int, 0)) /* cover_width */,
        to_json(coalesce((mp."date"->>(ev.r->14)::text)::int, 0)) /* date_from */,
        to_json(coalesce((mp."date"->>(ev.r->15)::text)::int, 0)) /* date_to */,
        to_json(coalesce((mp."description"->>(ev.r->16)::text)::int, 0)) /* description */,
        to_json(coalesce((mp."event_type"->>(ev.r->17)::text)::int, 0)) /* event_type */,
        to_json(coalesce((mp."governing_body"->>(ev.r->18)::text)::int, 0)) /* governing_body */,
        to_json(coalesce((mp."team"->>(ev.r->19)::text)::int, 0)) /* home_team */,
        (ev.r->20)::json /* id */,
        to_json(coalesce((mp."latitude"->>(ev.r->21)::text)::int, 0)) /* latitude */,
        to_json(coalesce((mp."location_precision"->>(ev.r->22)::text)::int, 0)) /* location_precision */,
        to_json(coalesce((mp."longitude"->>(ev.r->23)::text)::int, 0)) /* longitude */,
        to_json(coalesce((mp."map_visible"->>(ev.r->24)::text)::int, 0)) /* map_visible */,
        to_json(coalesce((mp."municipality"->>(ev.r->25)::text)::int, 0)) /* municipality */,
        to_json(coalesce((mp."organization_id"->>(ev.r->26)::text)::int, 0)) /* organization_id */,
        to_json(coalesce((mp."organizer_name"->>(ev.r->27)::text)::int, 0)) /* organizer_name */,
        to_json(coalesce((mp."price_max"->>(ev.r->28)::text)::int, 0)) /* price_max */,
        to_json(coalesce((mp."price_min"->>(ev.r->29)::text)::int, 0)) /* price_min */,
        to_json(coalesce((mp."price_status"->>(ev.r->30)::text)::int, 0)) /* price_status */,
        to_json(coalesce((mp."price_text"->>(ev.r->31)::text)::int, 0)) /* price_text */,
        to_json(coalesce((mp."primary_category"->>(ev.r->32)::text)::int, 0)) /* primary_category */,
        to_json(coalesce((mp."settlement"->>(ev.r->33)::text)::int, 0)) /* settlement */,
        (select coalesce(('[' || string_agg(case when jsonb_typeof(z.s) is distinct from 'object' then z.s::text
            when jsonb_typeof(z.s->'source') = 'string' and z.s ? 'url' and (z.s - 'source' - 'url') = '{}'::jsonb
            then '[' || (mp."source"->>(z.s->'source')::text) || ',' || (z.s->'url')::text || ']'
            else z.s::text end, ',' order by z.o) || ']')::json, '[]'::json)
         from jsonb_array_elements(case when jsonb_typeof(ev.r->34) = 'array' then ev.r->34 else '[]'::jsonb end) with ordinality z(s, o)) /* sources */,
        to_json(coalesce((mp."sport_format"->>(ev.r->35)::text)::int, 0)) /* sport_format */,
        to_json(coalesce((mp."sport_level"->>(ev.r->36)::text)::int, 0)) /* sport_level */,
        to_json(coalesce((mp."status"->>(ev.r->37)::text)::int, 0)) /* status */,
        to_json(coalesce((mp."tags"->>(ev.r->38)::text)::int, 0)) /* tags */,
        to_json(coalesce((mp."time"->>(ev.r->39)::text)::int, 0)) /* time_from */,
        to_json(coalesce((mp."time"->>(ev.r->40)::text)::int, 0)) /* time_to */,
        to_json(coalesce((mp."time_type"->>(ev.r->41)::text)::int, 0)) /* time_type */,
        (ev.r->42)::json /* title */,
        to_json(coalesce((mp."updated_at"->>(ev.r->43)::text)::int, 0)) /* updated_at */,
        to_json(coalesce((mp."venue_name"->>(ev.r->44)::text)::int, 0)) /* venue_name */
      ])::text as row_text
      from ev cross join mp
      -- offset 0: the rows are built here, so the sort below holds the row text only
      -- (otherwise it would carry the dictionaries with every row).
      offset 0
    ) r), '') || ']'
$function$;

-- {v:2, fetchedAt, competitions, fields, dicts, enc, rows} from the light catalogue v1.
create or replace function meets_private.light_public_catalog_v2(p_light jsonb)
 returns json
 language sql
 immutable
 set search_path to ''
as $function$
  select ('{"v":2,"fetchedAt":' || coalesce((p_light->'fetchedAt')::text, 'null')
    || ',"competitions":' || coalesce((p_light->'competitions')::text, '[]')
    || ',"fields":' || to_json(meets_private.light_catalog_fields())::text
    || ',' || meets_private.light_catalog_v2(p_light->'rows')
    || '}')::json
$function$;

revoke all on function meets_private.light_catalog_dicts() from public, anon, authenticated;
revoke all on function meets_private.light_catalog_v2(jsonb) from public, anon, authenticated;
revoke all on function meets_private.light_public_catalog_v2(jsonb) from public, anon, authenticated;

-- As in 20261214044226, plus the v2 form.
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
  v_light json;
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
      and compact is not null and light is not null and light_v2 is not null
  ) then
    return;
  end if;

  v_data := meets_private.build_public_catalog();
  select s.data into v_old
  from meets_private.public_catalog_snapshot s where s.id = 1;

  -- The same events and competitions as the stored copy (only the build time
  -- differs): keep the copy and its version, so the site's servers keep theirs.
  if v_old is not null and (v_old - 'fetchedAt') = (v_data - 'fetchedAt') then
    -- A form the stored copy lacks (as right after a migration or a restore) is built from
    -- the stored copy itself, so it carries the same version.
    update meets_private.public_catalog_snapshot s set checked_at = v_now,
      compact = coalesce(s.compact, meets_private.compact_public_catalog(s.data)),
      light = coalesce(s.light, meets_private.light_public_catalog(s.data)),
      light_v2 = coalesce(s.light_v2, meets_private.light_public_catalog_v2(
        coalesce(s.light, meets_private.light_public_catalog(s.data))::jsonb))
    where s.id = 1;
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

  v_light := meets_private.light_public_catalog(v_data);
  insert into meets_private.public_catalog_snapshot (id, data, compact, light, light_v2, built_at, checked_at)
  values (1, v_data, meets_private.compact_public_catalog(v_data),
          v_light, meets_private.light_public_catalog_v2(v_light::jsonb), v_now, v_now)
  on conflict (id) do update set data = excluded.data, compact = excluded.compact, light = excluded.light,
    light_v2 = excluded.light_v2, built_at = excluded.built_at, checked_at = excluded.checked_at;
end
$function$;
revoke all on function meets_private.refresh_public_catalog() from public, anon, authenticated;

-- The stored catalogue gets its v2 form now, with the same version (built_at), so servers
-- that switch to v2 keep their copies up to date.
update meets_private.public_catalog_snapshot
   set light_v2 = meets_private.light_public_catalog_v2(light::jsonb)
 where id = 1 and light is not null;

-- The light catalogue in form v2. Null until it is built.
create or replace function public.meets_public_catalog_light_v2()
 returns json
 language sql
 stable
 security definer
 set search_path to ''
as $function$
  select light_v2 from meets_private.public_catalog_snapshot where id = 1
$function$;

-- As meets_public_catalog_light_since, in form v2 (dictionaries of the changed rows only).
create or replace function public.meets_public_catalog_light_since_v2(p_since timestamptz)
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

  return ('{"v":2,"since":' || to_json(p_since)::text
    || ',"fetchedAt":' || coalesce((v_data->'fetchedAt')::text, 'null')
    || ',"competitions":' || case when v_competitions then coalesce((v_data->'competitions')::text, '[]') else 'null' end
    || ',"fields":' || to_json(meets_private.light_catalog_fields())::text
    || ',' || meets_private.light_catalog_v2(meets_private.light_catalog_rows(coalesce((
         select jsonb_agg(x.e order by x.n)
         from jsonb_array_elements(v_data->'events') with ordinality x(e, n)
         where x.e->>'id' = any(v_changed)), '[]'::jsonb))::jsonb)
    || ',"removed":' || to_json(v_removed)::text
    || '}')::json;
end
$function$;

revoke all on function public.meets_public_catalog_light_v2() from public, anon, authenticated;
revoke all on function public.meets_public_catalog_light_since_v2(timestamptz) from public, anon, authenticated;
grant execute on function public.meets_public_catalog_light_v2() to anon, service_role;
grant execute on function public.meets_public_catalog_light_since_v2(timestamptz) to anon, service_role;
comment on function public.meets_public_catalog_light_v2() is
  'MEETS 2: the light catalogue in form v2 (dictionaries per field). Server only.';
comment on function public.meets_public_catalog_light_since_v2(timestamptz) is
  'MEETS 2: changes since a version, in form v2. Server only.';

notify pgrst, 'reload schema';
