-- Tests of 20261228102000_catalog_rebuild_only_on_rows.sql in an empty Postgres:
--   psql -d scratch -f tests/sql/catalog-change-stub.sql
--   psql -d scratch -f supabase/migrations/20261228102000_catalog_rebuild_only_on_rows.sql
--   psql -d scratch -f tests/sql/catalog-change.test.sql
\set ON_ERROR_STOP 1
create function pg_temp.noted(p_what text, p_sql text, p_want boolean) returns void language plpgsql as $$
declare v_got boolean;
begin
  delete from meets_private.public_catalog_changes;
  execute p_sql;
  select exists(select 1 from meets_private.public_catalog_changes) into v_got;
  if v_got is distinct from p_want then raise exception 'FAILED: % — got %, expected %',p_what,v_got,p_want; end if;
end $$;
select pg_temp.noted('a new event','insert into public.events values (1,''a''),(2,''b'')',true);
select pg_temp.noted('its place','insert into public.event_locations values (1,''x'')',true);
select pg_temp.noted('an update that finds no event','update public.events set title=''c'' where id=9',false);
select pg_temp.noted('an update that finds no place','update public.event_locations set venue_name=venue_name where event_id=9',false);
select pg_temp.noted('an update of an event','update public.events set title=''c'' where id=1',true);
select pg_temp.noted('an update of a place','update public.event_locations set venue_name=''y'' where event_id=1',true);
select pg_temp.noted('an upsert of an event that is there','insert into public.events values (1,''d'') on conflict (id) do update set title=excluded.title',true);
select pg_temp.noted('two updates, the second finds nothing','with a as (update public.events set title=''e'' where id=1 returning 1) select count(*) from a; update public.events set title=''f'' where id=9',true);
select pg_temp.noted('a deleted place','delete from public.event_locations where event_id=1',true);
select pg_temp.noted('a deleted event','delete from public.events where id=2',true);
select pg_temp.noted('emptied places','truncate public.event_locations',true);
\echo catalogue change tests passed
