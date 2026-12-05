-- The stored public catalogue is also kept in a compact, ready-to-send form.
--
-- Every new server instance of the site reads the whole catalogue before its first
-- answer. meets_public_catalog() returns the jsonb snapshot (about 9 MB as text,
-- 4 765 events, every key repeated in every event): Postgres turns it into text on
-- each call (about 0.3-0.6 s of CPU), and when several instances start at once the
-- reads queue up (on 5 Dec at 07:28 four of them ran 23 s and failed).
--
-- The compact form lists the field names once and every event as a row of values
-- (about 5.2 MB, 43% smaller). It is built together with the snapshot, only when
-- the catalogue changes, and stored as json (text), so reading it is a copy, not a
-- conversion. meets_public_catalog() is unchanged; the site reads
-- meets_public_catalog_compact() and falls back to it.

alter table meets_private.public_catalog_snapshot add column if not exists compact json;

-- {v:1, fetchedAt, competitions, fields:[...], rows:[[...], ...]}: the same events in
-- the same order; a field an event does not have is null in its row.
create or replace function meets_private.compact_public_catalog(p_data jsonb)
 returns json
 language sql
 immutable
 set search_path to ''
as $function$
  with f as (
    select coalesce(array_agg(k order by k), '{}') as ks
    from (select distinct jsonb_object_keys(e) as k from jsonb_array_elements(p_data->'events') e) x
  )
  select json_build_object(
    'v', 1,
    'fetchedAt', p_data->'fetchedAt',
    'competitions', coalesce(p_data->'competitions', '[]'::jsonb),
    'fields', to_jsonb(f.ks),
    'rows', coalesce((
      select jsonb_agg(
        (select jsonb_agg(ev.e->u.k order by u.i) from unnest(f.ks) with ordinality u(k, i))
        order by ev.n)
      from jsonb_array_elements(p_data->'events') with ordinality ev(e, n)
    ), '[]'::jsonb)
  )
  from f
$function$;
revoke all on function meets_private.compact_public_catalog(jsonb) from public, anon, authenticated;

-- As in 20261127161232, with the compact form written next to the snapshot.
create or replace function meets_private.refresh_public_catalog()
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_changes integer;
  v_data jsonb;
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

  -- Nothing changed: keep the stored copy, but rebuild at least once an hour.
  if v_changes = 0 and exists (
    select 1 from meets_private.public_catalog_snapshot
    where id = 1 and built_at > now() - interval '1 hour' and compact is not null
  ) then
    return;
  end if;

  v_data := meets_private.build_public_catalog();
  insert into meets_private.public_catalog_snapshot (id, data, compact, built_at)
  values (1, v_data, meets_private.compact_public_catalog(v_data), now())
  on conflict (id) do update set data = excluded.data, compact = excluded.compact, built_at = excluded.built_at;
end
$function$;
revoke all on function meets_private.refresh_public_catalog() from public, anon, authenticated;

-- The compact catalogue for the site's server (lib/events-server.js). Null until the
-- first build after this migration; the site then reads meets_public_catalog().
create or replace function public.meets_public_catalog_compact()
 returns json
 language sql
 stable
 security definer
 set search_path to ''
as $function$
  select compact from meets_private.public_catalog_snapshot where id = 1
$function$;
revoke all on function public.meets_public_catalog_compact() from public, anon, authenticated;
grant execute on function public.meets_public_catalog_compact() to anon, service_role;
comment on function public.meets_public_catalog_compact() is
  'MEETS 2: the stored public catalogue in compact form (fields once, events as rows). Server only.';

-- Fill the compact form for the current snapshot now, so the site can use it at once.
update meets_private.public_catalog_snapshot
set compact = meets_private.compact_public_catalog(data)
where id = 1;

notify pgrst, 'reload schema';
