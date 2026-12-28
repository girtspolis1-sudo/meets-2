-- The two tables and the note of a change as in 20261127161232_catalog_rebuild_on_change.sql.
create role anon; create role authenticated;
create schema meets_private;
create table public.events(id int primary key,title text);
create table public.event_locations(event_id int primary key,venue_name text);
create table meets_private.public_catalog_changes(txid bigint primary key,changed_at timestamptz not null default now());
create function meets_private.note_public_catalog_change() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  insert into meets_private.public_catalog_changes (txid) values (txid_current()) on conflict (txid) do nothing;
  return null;
end $$;
create trigger meets_public_catalog_change after insert or update or delete or truncate on public.events for each statement execute function meets_private.note_public_catalog_change();
create trigger meets_public_catalog_change after insert or update or delete or truncate on public.event_locations for each statement execute function meets_private.note_public_catalog_change();
