-- Round 4 of the UX audit (24.12.): a map point and the event's country agree.
-- Runs after tests/sql/stub-schema.sql and the location migrations of 11.11. (the real
-- Latvian border in meets_private.country_borders), as in CI location-sql-tests.
-- Prepares what the stub lacks, applies
--   supabase/migrations/20261224192155_point_country_guard.sql
--   supabase/migrations/20261224201800_country_from_address.sql
-- and checks the guard in its three places, the country from the address and the data fix.

-- What production has and the stub does not.
alter table public.events add column if not exists quality_flags text[] not null default '{}';
alter table public.event_locations
  add column if not exists source_municipality_id bigint,
  add column if not exists settlement_id bigint,
  add column if not exists location_auto_place_id bigint,
  add column if not exists municipality_basis text;
create table if not exists meets_private.location_alias_mappings(
  id uuid primary key default gen_random_uuid(), alias_text text, alias_normalized text, canonical_venue_name text,
  canonical_address_text text, original_address_text text, latitude double precision, longitude double precision,
  municipality_id bigint, country_code text, active boolean default true, deactivated_at timestamptz,
  apply_count integer default 0, last_applied_at timestamptz, source_event_id uuid,
  created_at timestamptz default now(), created_by text, updated_at timestamptz default now(), updated_by text);
do $$ begin
  if to_regprocedure('extensions.st_dwithin(public.geography,public.geography,double precision)') is null then
    create function extensions.st_dwithin(public.geography,public.geography,double precision) returns boolean language sql immutable as 'select public.st_dwithin($1,$2,$3)';
  end if;
  if to_regprocedure('extensions.st_boundary(public.geometry)') is null then
    create function extensions.st_boundary(public.geometry) returns public.geometry language sql immutable as 'select public.st_boundary($1)';
  end if;
  if to_regprocedure('meets_private.normalize_location_alias(text)') is null then
    create function meets_private.normalize_location_alias(text) returns text language sql immutable as 'select meets_private.plain_text($1)';
  end if;
  if to_regprocedure('meets_private.auto_publish_verified_imports()') is null then
    create function meets_private.auto_publish_verified_imports() returns integer language sql as 'select 0';
  end if;
end $$;
create or replace function meets_private.admin_session_valid(text) returns boolean language sql as $$ select $1 = 'test-admin' $$;

-- Rows of today, before the data fix.
insert into public.events(id,title,status) values
  ('00000000-0000-0000-0000-0000000000a1','Spēle Tallinā','published'),
  ('00000000-0000-0000-0000-0000000000a2','Spēle Viļņā bez punkta','published'),
  ('00000000-0000-0000-0000-0000000000a3','Rīgā ar ārzemju adresi','published'),
  ('00000000-0000-0000-0000-0000000000a4','FK Valka Valgā','published'),
  ('06540b6e-705e-4e4c-8c4d-aa91d6b0534c','Audentes U13S – RBS Pārdaugava/Kolibri U13S','published');
insert into public.event_locations(event_id,venue_name,address_raw,country_code,venue_point,location_precision,verified_at) values
  ('00000000-0000-0000-0000-0000000000a1','Kalevi Spordihall','Juhkentali 12, Tallinn, Igaunija','LV',st_setsrid(st_makepoint(24.7536,59.4277),4326)::geography,'venue',now()),
  ('00000000-0000-0000-0000-0000000000a2','Siemens arena','Ozo g. 14, Vilnius, Lietuva',null,null,'unresolved',null),
  ('00000000-0000-0000-0000-0000000000a3','Arēna Rīga','Skanstes iela 21, Igaunija','LV',st_setsrid(st_makepoint(24.1219,56.9667),4326)::geography,'venue',now()),
  ('00000000-0000-0000-0000-0000000000a4','Valga','Valga city, Valga vald, Valga County, Igaunija','LV',st_setsrid(st_makepoint(26.031563,57.777034),4326)::geography,'venue',now()),
  ('06540b6e-705e-4e4c-8c4d-aa91d6b0534c','Rīdzene','97C, Krišjāņa Barona iela, Rīga, LV-1012, Latvija','EE',st_setsrid(st_makepoint(24.14083,56.96238),4326)::geography,'venue',now());

\i supabase/migrations/20261224192155_point_country_guard.sql
do $$ begin
  if not exists (select 1 from pg_trigger where tgname='zz_apply_saved_location_mapping_before_write') then
    create trigger zz_apply_saved_location_mapping_before_write before insert or update on public.event_locations
      for each row execute function meets_private.apply_saved_location_mapping_before_write();
  end if;
end $$;
\i supabase/migrations/20261224201800_country_from_address.sql

-- The rule, with the real border.
do $$ begin
  assert not meets_private.point_matches_country('LT',55.7474807,26.3116837),'Kaunas concert mapped to a ruin 792 m inside Latvia';
  assert meets_private.point_matches_country('LV',55.7474807,26.3116837),'the ruin is in Latvia';
  assert meets_private.point_matches_country('EE',57.7763825,26.0349583),'Valga library: within 500 m of the coarse border';
  assert meets_private.point_matches_country('LV',57.7763825,26.0349583),'… either way';
  assert not meets_private.point_matches_country('LV',59.4370,24.7454),'Tallinn is not Latvia';
  assert meets_private.point_matches_country('EE',59.4370,24.7454),'Tallinn is Estonia';
  assert meets_private.point_matches_country(null,56.9496,24.1052),'no country = Latvia';
  assert not meets_private.point_matches_country('EE',56.96238,24.14083),'Rīga is not Estonia';
  assert meets_private.point_matches_country('EE',null,null),'no point, nothing to check';
  assert meets_private.country_from_address('Juhkentali 12, Tallinn, Igaunija')='EE';
  assert meets_private.country_from_address('Ozo g. 14, Vilnius, Lietuva.')='LT';
  assert meets_private.country_from_address('Rīga, LV-1012, Latvija')='LV';
  assert meets_private.country_from_address('Muitinės gatvė 8, 44280 Kaunas') is null;
end $$;

-- The data fix of 4.2.
do $$ begin
  assert (select country_code from public.event_locations where event_id='00000000-0000-0000-0000-0000000000a1')='EE','Tallinn game: EE';
  assert (select country_code from public.event_locations where event_id='00000000-0000-0000-0000-0000000000a2')='LT','Vilnius game without a point: LT';
  assert (select country_code from public.event_locations where event_id='00000000-0000-0000-0000-0000000000a3')='LV','point clearly in Rīga: left for review';
  assert (select country_code from public.event_locations where event_id='00000000-0000-0000-0000-0000000000a4')='LV','FK Valka in Valga, border zone: a Latvian game stays Latvian';
  assert (select country_code from public.event_locations where event_id='06540b6e-705e-4e4c-8c4d-aa91d6b0534c')='LV','Audentes in Rīdzene: LV';
end $$;

-- Later writes keep the rule (trigger a_country_from_address_before_write).
insert into public.events(id,title,status) values ('00000000-0000-0000-0000-0000000000b1','Jauna spēle','pending_review');
insert into public.event_locations(event_id,venue_name,address_raw,country_code) values ('00000000-0000-0000-0000-0000000000b1','Žalgirio arena','Karaliaus Mindaugo pr. 50, Kaunas, Lietuva','LV');
update public.event_locations set country_code='LV' where event_id='00000000-0000-0000-0000-0000000000a1';
update public.event_locations set address_raw=address_raw||' ' where event_id='00000000-0000-0000-0000-0000000000a4';
do $$ begin
  assert (select country_code from public.event_locations where event_id='00000000-0000-0000-0000-0000000000b1')='LT','new import filed under LV: LT';
  assert (select country_code from public.event_locations where event_id='00000000-0000-0000-0000-0000000000a1')='EE','the next import does not put LV back';
  assert (select country_code from public.event_locations where event_id='00000000-0000-0000-0000-0000000000a4')='LV','FK Valka: the next import keeps it Latvian';
end $$;

-- 2. Applying a saved mapping.
insert into meets_private.location_alias_mappings(id,alias_text,alias_normalized,canonical_venue_name,canonical_address_text,latitude,longitude,country_code) values
  ('00000000-0000-0000-0000-0000000000c1','Evangelical Lutheran Church','evangelical lutheran church','Evangelical Lutheran Church','Ēvaņģeliski luteriskā baznīca (drupas), Augšdaugavas novads, LV-5460, Latvija',55.7474807,26.3116837,'LT'),
  ('00000000-0000-0000-0000-0000000000c2','Raasiku Spordihoone','raasiku spordihoone','Raasiku Spordihoone','Raasiku Spordihoone, Raasiku, Harju maakond, Igaunija',59.3653,25.1838,'LV'),
  ('00000000-0000-0000-0000-0000000000c3','Rīdzene','ridzene','Rīdzene','97C, Krišjāņa Barona iela, Rīga, LV-1012, Latvija',56.96238,24.14083,null);
insert into public.events(id,title,status) values
  ('00000000-0000-0000-0000-0000000000d1','Christmas concert','pending_review'),
  ('00000000-0000-0000-0000-0000000000d2','Spēle Raasiku','pending_review'),
  ('00000000-0000-0000-0000-0000000000d3','Audentes otrreiz','pending_review'),
  ('00000000-0000-0000-0000-0000000000d4','Vecais koncerts','pending_review');
insert into public.event_locations(event_id,venue_name,address_raw,country_code) values
  ('00000000-0000-0000-0000-0000000000d1','Evangelical Lutheran Church','Muitinės gatvė 8, 44280 Kaunas, Kauno apskritis','LT'),
  ('00000000-0000-0000-0000-0000000000d2','Raasiku Spordihoone','Raasiku','LV'),
  ('00000000-0000-0000-0000-0000000000d3','Rīdzene','Rīdzene','EE');
do $$ declare r record; begin
  select * into r from public.event_locations where event_id='00000000-0000-0000-0000-0000000000d1';
  assert r.map_point is null,'LT event: the Latvian point is not applied';
  assert r.location_review_reason like '%citā valstī%','… and the reason says why';
  select * into r from public.event_locations where event_id='00000000-0000-0000-0000-0000000000d2';
  assert r.map_point is not null and r.country_code='EE','a place abroad: applied, the event gets its country';
  select * into r from public.event_locations where event_id='00000000-0000-0000-0000-0000000000d3';
  assert r.map_point is null and r.location_review_reason like '%citā valstī%','EE event, Rīga place: not applied';
end $$;
-- A point this mapping put on an event earlier is taken off at the next write.
alter table public.event_locations disable trigger zz_apply_saved_location_mapping_before_write;
insert into public.event_locations(event_id,venue_name,address_raw,country_code,venue_point,location_precision,location_source,location_basis,verified_at,location_quality) values
  ('00000000-0000-0000-0000-0000000000d4','Evangelical Lutheran Church','Ēvaņģeliski luteriskā baznīca (drupas), Latvija','LT',
   st_setsrid(st_makepoint(26.3116837,55.7474807),4326)::geography,'venue','admin mapping:00000000-0000-0000-0000-0000000000c1','saved admin mapping',now(),'verified_exact');
alter table public.event_locations enable trigger zz_apply_saved_location_mapping_before_write;
do $$ begin
  update public.event_locations set location_note=location_note where event_id='00000000-0000-0000-0000-0000000000d4';
  assert (select map_point is null and location_precision='unresolved' and location_quality='missing_point'
          from public.event_locations where event_id='00000000-0000-0000-0000-0000000000d4'),'the wrong point is taken off';
end $$;

-- 3. Publishing.
insert into public.events(id,title,status) values ('00000000-0000-0000-0000-0000000000e1','LT ar punktu Latvijā','pending_review'),('00000000-0000-0000-0000-0000000000e2','LV ar punktu Latvijā','pending_review');
alter table public.event_locations disable trigger zz_apply_saved_location_mapping_before_write;
insert into public.event_locations(event_id,venue_name,address_raw,country_code,venue_point,location_precision,verified_at,location_quality) values
  ('00000000-0000-0000-0000-0000000000e1','Kāda vieta','Kaut kur','LT',st_setsrid(st_makepoint(26.3116837,55.7474807),4326)::geography,'venue',now(),'verified_exact'),
  ('00000000-0000-0000-0000-0000000000e2','Kāda vieta','Kaut kur','LV',st_setsrid(st_makepoint(26.3116837,55.7474807),4326)::geography,'venue',now(),'verified_exact');
alter table public.event_locations enable trigger zz_apply_saved_location_mapping_before_write;
do $$ begin
  assert not (meets_private.event_publishability('00000000-0000-0000-0000-0000000000e1')->>'allowed')::boolean,'LT event with a Latvian point is not published';
  assert meets_private.event_publishability('00000000-0000-0000-0000-0000000000e1')->>'reason' like 'Kartes punkts ir citā valstī%';
  assert (meets_private.event_publishability('00000000-0000-0000-0000-0000000000e2')->>'allowed')::boolean,'the same point for a Latvian event is fine';
end $$;

-- 1. Saving a mapping in admin.
insert into public.events(id,title,status) values ('00000000-0000-0000-0000-0000000000f1','Koncerts Kauņā','pending_review'),('00000000-0000-0000-0000-0000000000f2','Spēle Jõgevā','pending_review');
insert into public.event_locations(event_id,venue_name,address_raw,country_code) values
  ('00000000-0000-0000-0000-0000000000f1','Kauno arkikatedra','Vilniaus g. 1, Kaunas','LT'),
  ('00000000-0000-0000-0000-0000000000f2','Jõgeva spordihoone','Rohu 10','LV');
do $$
declare v_error text; v_result jsonb;
begin
  begin
    perform meets_private.admin_save_location_mapping('test-admin','00000000-0000-0000-0000-0000000000f1','Baznīca','Augšdaugavas novads, Latvija',55.7474807,26.3116837);
  exception when others then v_error := sqlerrm;
  end;
  assert v_error like 'Punkts ir Latvijā, bet pasākuma valsts ir LT%','saving a Latvian point for a LT event is refused: '||coalesce(v_error,'(no error)');
  assert (select map_point is null from public.event_locations where event_id='00000000-0000-0000-0000-0000000000f1'),'nothing applied';
  v_result := meets_private.admin_save_location_mapping('test-admin','00000000-0000-0000-0000-0000000000f2','Jõgeva spordihoone','Rohu 10, Jõgeva, Igaunija',58.7466,26.3960);
  assert (v_result->>'ok')::boolean,'a place abroad for an event filed under LV is saved';
  assert (select country_code from public.event_locations where event_id='00000000-0000-0000-0000-0000000000f2')='EE','… and the event is in EE';
  assert (select country_code from meets_private.location_alias_mappings where id=(v_result->>'mapping_id')::uuid)='LV','the mapping keeps the alias''s country for later imports';
end $$;
\echo 'point-country: ok'
