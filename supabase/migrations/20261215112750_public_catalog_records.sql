-- One full event record by its id from a table, instead of unpacking the whole stored
-- catalogue for every event page.
--
-- Why: meets_public_catalog_event(id) is called about 1 700 times a day (event pages,
-- /api/events/[id]) and each call unpacks the 8 MB jsonb catalogue (explain analyze on
-- 15 Dec: about 90-150 ms of database time, 241 ms on average at the API gateway).
--
-- 1. meets_private.public_catalog_records: one row per event of the stored catalogue
--    (id, full record). public_catalog_records_meta holds the catalogue version (built_at)
--    the rows belong to.
-- 2. A trigger on the stored catalogue keeps the rows in step, in the same transaction:
--    for a new version it replaces only the events in its change list
--    (public_catalog_versions); when the rows do not hold the previous version, it builds
--    them all again. refresh_public_catalog is not changed.
-- 3. meets_public_catalog_event reads the row when it holds the current version, and
--    otherwise unpacks the stored catalogue as before, so it always gives the same answer.

create table if not exists meets_private.public_catalog_records (
  id text primary key,
  event jsonb not null
);
create table if not exists meets_private.public_catalog_records_meta (
  id smallint primary key check (id = 1),
  built_at timestamptz
);
alter table meets_private.public_catalog_records enable row level security;
alter table meets_private.public_catalog_records_meta enable row level security;
revoke all on table meets_private.public_catalog_records from public, anon, authenticated;
revoke all on table meets_private.public_catalog_records_meta from public, anon, authenticated;

-- All rows again from a stored catalogue.
create or replace function meets_private.rebuild_public_catalog_records(p_data jsonb, p_built timestamptz)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  delete from meets_private.public_catalog_records;
  insert into meets_private.public_catalog_records (id, event)
  select distinct on (x.e->>'id') x.e->>'id', x.e
  from jsonb_array_elements(coalesce(p_data->'events', '[]'::jsonb)) with ordinality x(e, n)
  where x.e->>'id' is not null
  order by x.e->>'id', x.n;
  insert into meets_private.public_catalog_records_meta (id, built_at) values (1, p_built)
  on conflict (id) do update set built_at = excluded.built_at;
end
$function$;

create or replace function meets_private.sync_public_catalog_records()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_held timestamptz;
  v_changed text[];
  v_removed text[];
begin
  if new.id <> 1 then
    return null;
  end if;
  if tg_op = 'UPDATE' and old.built_at is not distinct from new.built_at
     and old.data is not distinct from new.data then
    return null;
  end if;

  select m.built_at into v_held from meets_private.public_catalog_records_meta m where m.id = 1;
  select v.changed_ids, v.removed_ids into v_changed, v_removed
  from meets_private.public_catalog_versions v where v.built_at = new.built_at;

  -- The rows hold the previous version and this version has a change list: replace only
  -- the events in it (the list was made against that previous version).
  if tg_op = 'UPDATE' and found and v_held is not distinct from old.built_at and v_held is not null then
    delete from meets_private.public_catalog_records r
    where r.id = any(v_removed) or r.id = any(v_changed);
    insert into meets_private.public_catalog_records (id, event)
    select distinct on (x.e->>'id') x.e->>'id', x.e
    from jsonb_array_elements(new.data->'events') with ordinality x(e, n)
    where x.e->>'id' = any(v_changed)
    order by x.e->>'id', x.n;
    update meets_private.public_catalog_records_meta set built_at = new.built_at where id = 1;
  else
    perform meets_private.rebuild_public_catalog_records(new.data, new.built_at);
  end if;
  return null;
end
$function$;

revoke all on function meets_private.rebuild_public_catalog_records(jsonb, timestamptz) from public, anon, authenticated;
revoke all on function meets_private.sync_public_catalog_records() from public, anon, authenticated;

drop trigger if exists public_catalog_records_sync on meets_private.public_catalog_snapshot;
create trigger public_catalog_records_sync
  after insert or update of data, built_at on meets_private.public_catalog_snapshot
  for each row execute function meets_private.sync_public_catalog_records();

-- The rows for the catalogue stored now.
select meets_private.rebuild_public_catalog_records(s.data, s.built_at)
from meets_private.public_catalog_snapshot s where s.id = 1;

-- The full public record of one current event (the same fields as meets_public_catalog).
-- Null when the event is not in the stored catalogue.
create or replace function public.meets_public_catalog_event(p_id text)
 returns jsonb
 language sql
 stable
 security definer
 set search_path to ''
as $function$
  select case
    when (select m.built_at from meets_private.public_catalog_records_meta m where m.id = 1)
         is not distinct from (select s.built_at from meets_private.public_catalog_snapshot s where s.id = 1)
    then (select r.event from meets_private.public_catalog_records r
          where r.id = lower(btrim(coalesce(p_id, ''))))
    else (select x.e
          from meets_private.public_catalog_snapshot s, jsonb_array_elements(s.data->'events') x(e)
          where s.id = 1 and x.e->>'id' = lower(btrim(coalesce(p_id, '')))
          limit 1)
  end
$function$;
revoke all on function public.meets_public_catalog_event(text) from public, anon, authenticated;
grant execute on function public.meets_public_catalog_event(text) to anon, service_role;
comment on function public.meets_public_catalog_event(text) is
  'MEETS 2: the full public record of one current event, from public_catalog_records (same version as the stored catalogue). Server only.';

notify pgrst, 'reload schema';
