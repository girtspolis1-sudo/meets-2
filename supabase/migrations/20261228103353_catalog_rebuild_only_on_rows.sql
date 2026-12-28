-- The public catalogue is rebuilt after a change in one of its tables (20261127161232). A statement trigger also
-- fires for an UPDATE that finds no row, and three hourly jobs (meets-auto-publish-verified,
-- meets-place-search-enqueue, meets-location-auto) end with such updates of events and event_locations: on
-- 27.12.2026 they caused 72 of the 81 rebuilds (5 to 6 seconds each), while the catalogue changed six times.
-- An UPDATE of these two tables is now noted only when it wrote a row. The hourly check of
-- refresh_public_catalog() stays, so events that ended leave the catalogue within an hour after midnight.

create or replace function meets_private.note_public_catalog_update()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if exists (select 1 from written) then
    insert into meets_private.public_catalog_changes (txid)
    values (txid_current())
    on conflict (txid) do nothing;
  end if;
  return null;
end
$function$;
revoke all on function meets_private.note_public_catalog_update() from public, anon, authenticated;

create or replace trigger meets_public_catalog_change after insert or delete or truncate
  on public.events for each statement execute function meets_private.note_public_catalog_change();
create or replace trigger meets_public_catalog_change after insert or delete or truncate
  on public.event_locations for each statement execute function meets_private.note_public_catalog_change();

create or replace trigger meets_public_catalog_update after update on public.events
  referencing new table as written
  for each statement execute function meets_private.note_public_catalog_update();
create or replace trigger meets_public_catalog_update after update on public.event_locations
  referencing new table as written
  for each statement execute function meets_private.note_public_catalog_update();
