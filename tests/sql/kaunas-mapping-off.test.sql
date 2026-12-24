-- supabase/migrations/20261224160113_kaunas_mapping_off.sql on the stub schema
-- (tests/sql/stub-schema.sql) with the mapping table and the saved-mapping trigger as in
-- production (24.12.): the mapping is switched off, the events that used it get the source
-- address back and no point, other events are not touched, and the trigger does not put the
-- point back on the next write.
create table if not exists meets_private.location_alias_mappings(
  id uuid primary key, alias_text text, alias_normalized text, canonical_venue_name text,
  canonical_address_text text, original_address_text text, latitude double precision, longitude double precision,
  municipality_id bigint, country_code text, active boolean default true, deactivated_at timestamptz,
  apply_count integer default 0, last_applied_at timestamptz, source_event_id uuid,
  created_at timestamptz default now(), created_by text, updated_at timestamptz default now(), updated_by text);

-- The saved-mapping trigger, reduced to what decides here (production:
-- meets_private.apply_saved_location_mapping_before_write): an update that keeps an
-- "admin mapping:" source re-applies that mapping if it is active; otherwise an active
-- mapping with the same alias and a matching country is applied.
create or replace function meets_private.test_apply_mapping() returns trigger language plpgsql as $$
declare v meets_private.location_alias_mappings%rowtype;
begin
  if tg_op = 'UPDATE' and coalesce(old.location_source,'') like 'admin mapping:%'
     and (new.location_source is not distinct from old.location_source or new.location_source is null) then
    select * into v from meets_private.location_alias_mappings
     where id = replace(old.location_source,'admin mapping:','')::uuid and active;
  end if;
  if v.id is null then
    select * into v from meets_private.location_alias_mappings
     where active and alias_normalized = lower(btrim(coalesce(new.venue_name,new.address_raw)))
       and (country_code is null or new.country_code is null or country_code = new.country_code)
     limit 1;
  end if;
  if v.id is null then return new; end if;
  new.address_raw := v.canonical_address_text;
  new.venue_point := st_setsrid(st_makepoint(v.longitude,v.latitude),4326)::geography;
  new.fallback_point := null;
  new.location_precision := 'venue';
  new.location_source := 'admin mapping:'||v.id;
  new.verified_at := now();
  return new;
end $$;
create trigger zz_test_apply_mapping before insert or update on public.event_locations
  for each row execute function meets_private.test_apply_mapping();

insert into meets_private.location_alias_mappings(id,alias_text,alias_normalized,canonical_venue_name,canonical_address_text,
  original_address_text,latitude,longitude,country_code,created_by)
values ('66ebf536-54a0-4ba1-867b-5a68f68e786f','Evangelical Lutheran Church','evangelical lutheran church','Evangelical Lutheran Church',
  'Ēvaņģeliski luteriskā baznīca (drupas), Melderi–Smeline, Ēģipte, Medumu pagasts, Augšdaugavas novads, LV-5460, Latvija',
  'Muitinės gatvė 8, 44280 Kaunas, Kauno apskritis',55.7474807,26.3116837,'LT','admin'),
       ('11111111-1111-1111-1111-111111111111','Cita vieta','cita vieta','Cita vieta','Rīga',null,56.95,24.1,'LV','admin');

insert into public.events(id,title,status) values
  ('7471c186-1f9c-4a52-94ba-7458e8488828','Christmas concert','published'),
  ('1338d5f4-fc91-4dcd-97e1-686cead35586','Christmas concert','archived'),
  ('22222222-2222-2222-2222-222222222222','Cits pasākums','published');
insert into public.event_locations(event_id,venue_name,address_raw,country_code) values
  ('7471c186-1f9c-4a52-94ba-7458e8488828','Evangelical Lutheran Church','Muitinės gatvė 8, 44280 Kaunas, Kauno apskritis','LT'),
  ('1338d5f4-fc91-4dcd-97e1-686cead35586','Evangelical Lutheran Church','Muitinės gatvė 8, 44280 Kaunas, Kauno apskritis','LT'),
  ('22222222-2222-2222-2222-222222222222','Cita vieta','Rīga','LV');

do $$ begin
  assert (select count(*) from public.event_locations where location_source like 'admin mapping:66ebf536%' and map_point is not null) = 2,
    'before: both concerts on the mapped point';
end $$;

\i supabase/migrations/20261224160113_kaunas_mapping_off.sql

do $$
declare r record;
begin
  assert not (select active from meets_private.location_alias_mappings where id='66ebf536-54a0-4ba1-867b-5a68f68e786f'), 'mapping off';
  assert (select deactivated_at is not null from meets_private.location_alias_mappings where id='66ebf536-54a0-4ba1-867b-5a68f68e786f'), 'deactivated_at';
  for r in select * from public.event_locations where event_id in ('7471c186-1f9c-4a52-94ba-7458e8488828','1338d5f4-fc91-4dcd-97e1-686cead35586') loop
    assert r.map_point is null, 'no point';
    assert r.location_precision = 'unresolved', 'unresolved';
    assert r.address_raw = 'Muitinės gatvė 8, 44280 Kaunas, Kauno apskritis', 'source address back';
    assert r.country_code = 'LT', 'LT';
    assert r.verified_at is null, 'not verified';
    assert r.location_source = 'migration:kaunas-mapping-off', 'source';
  end loop;
  assert (select location_source from public.event_locations where event_id='22222222-2222-2222-2222-222222222222') like 'admin mapping:1111%',
    'other events untouched';
end $$;

-- The next import write (same venue name, Fienta address) does not bring the point back.
update public.event_locations set venue_name='Evangelical Lutheran Church', address_raw='Muitinės gatvė 8, 44280 Kaunas, Kauno apskritis'
 where event_id='7471c186-1f9c-4a52-94ba-7458e8488828';
do $$ begin
  assert (select map_point is null from public.event_locations where event_id='7471c186-1f9c-4a52-94ba-7458e8488828'), 'stays off the map';
end $$;

-- Running it again changes nothing.
\i supabase/migrations/20261224160113_kaunas_mapping_off.sql
do $$ begin
  assert (select count(*) from public.event_locations where map_point is null) = 2, 'idempotent';
end $$;
\echo 'kaunas-mapping-off: ok'
