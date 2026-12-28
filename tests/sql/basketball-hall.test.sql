-- The basketball import and the hall of a game. Runs after tests/sql/point-country.test.sql (the
-- real saved-place trigger), as in CI location-sql-tests.
insert into public.municipalities(id,name) values (9001,'Ventspils valstspilsēta'),(9002,'Liepājas valstspilsēta'),(9003,'Balvu novads'),
  (9004,'Rēzeknes valstspilsēta'),(9005,'Ogres novads'),(9006,'Krāslavas novads'),(9007,'Jelgavas valstspilsēta') on conflict do nothing;
alter table public.events
  add column if not exists description text, add column if not exists time_from time, add column if not exists time_to time, add column if not exists timezone text,
  add column if not exists schedule_type text, add column if not exists time_type text, add column if not exists record_type text,
  add column if not exists event_type text, add column if not exists primary_category text, add column if not exists price_status text,
  add column if not exists import_run_id uuid;
create unique index if not exists events_import_key_test on public.events(import_key);
alter table public.event_sources add column if not exists retrieved_on date, add column if not exists details_checked boolean;
create unique index if not exists event_sources_test on public.event_sources(event_id,source_url);
create table if not exists public.categories(id bigint primary key,name text);
create table if not exists public.event_categories(event_id uuid,category_id bigint,primary key(event_id,category_id));
create table if not exists public.import_runs(id uuid primary key default gen_random_uuid(),source_key text,source_commit text,snapshot_date date,
  status text,expected_count int,imported_count int,completed_at timestamptz,added_count int,updated_count int,skipped_count int,error_text text);
create table if not exists public.event_occurrences(event_id uuid,occurrence_key text,occurrence_kind text,date_from date,date_to date,
  time_from time,time_type text,timezone text,primary key(event_id,occurrence_key));
create table if not exists public.sports_competitions(id bigint primary key,competition_key text);
create table if not exists public.event_sports_metadata(event_id uuid primary key,competition_id bigint,source_match_id text,source_venue_id text,
  stage text,group_name text,sport_format text,home_team text,away_team text,metadata_note text,updated_at timestamptz);
insert into public.categories values (1,'Basketbols') on conflict do nothing;
insert into public.sports_competitions values (1,'ljbl:t') on conflict do nothing;
insert into public.sources(id,domain,map_visible) values (9001,'ljbl.test',true) on conflict do nothing;
-- Stand-ins: the municipality from the town, publishing when the place is verified.
create or replace function meets_private.test_municipality() returns trigger language plpgsql as $$ begin
  if new.municipality_id is null then
    select id into new.municipality_id from public.municipalities where name=(case new.locality_text
      when 'Ventspils' then 'Ventspils valstspilsēta' when 'Liepāja' then 'Liepājas valstspilsēta' when 'Rugāji' then 'Balvu novads'
      when 'Rēzekne' then 'Rēzeknes valstspilsēta' when 'Ogre' then 'Ogres novads' when 'Krāslava' then 'Krāslavas novads' end) limit 1;
  end if; return new; end $$;
drop trigger if exists assign_known_lv_municipality_before_write on public.event_locations;
create trigger assign_known_lv_municipality_before_write before insert or update on public.event_locations
  for each row execute function meets_private.test_municipality();
create or replace function meets_private.import_publish_if_ready(p uuid) returns jsonb language plpgsql as $$ declare ok boolean; begin
  select verified_at is not null into ok from public.event_locations where event_id=p;
  update public.events set status=case when ok then 'published' else 'pending_review' end where id=p and status not in ('archived','cancelled');
  return jsonb_build_object('published',ok); end $$;

insert into meets_private.location_alias_mappings(alias_text,alias_normalized,canonical_venue_name,canonical_address_text,latitude,longitude,municipality_id,country_code)
select a,meets_private.normalize_location_alias(a),a,ad,la,lo,(select id from public.municipalities where name=mu),'LV' from (values
  ('Liepājas OC','Brīvības iela 39, Liepāja',56.519055,21.017835,'Liepājas valstspilsēta'),
  ('OC Ventspils','Lielais prospekts 33, Ventspils',57.390392,21.563599,'Ventspils valstspilsēta'),
  ('Rugāji','Rugāji, Balvu novads',57.0017,27.1305,'Rēzeknes valstspilsēta'),
  ('Krāslavas NSS (Pils iela 5)','Pils iela 5, Ķegums, Ogres nov.',56.744973,24.728896,'Ogres novads'),
  ('Krāslavas NSS (Pils iela 5)','Pils iela 5, Krāslava',55.901445,27.160694,'Krāslavas novads'),
  ('Ozolnieku SS','Stadiona iela 5, Ozolnieki',56.691001,23.78896,'Jelgavas valstspilsēta')) v(a,ad,la,lo,mu);

create or replace function pg_temp.game(p_key text,p_hall text,p_town text,p_hall_id text) returns jsonb language sql as $$
  select jsonb_build_object('import_key','sportradar:t:'||p_key,'title','A – B','description','LJBL','date_from',(current_date+20)::text,'time_from','12:00:00',
   'timezone','Europe/Riga','venue_name',p_hall,'country_code',case when p_town is not null then 'LV' end,'locality_text',p_town,
   'fallback_lat',case when p_town is not null then 57.39 end,'fallback_lon',case when p_town is not null then 21.56 end,
   'source_domain','ljbl.test','source_url','https://ljbl.test/'||p_key,'competition_key','ljbl:t','source_match_id',p_key,'source_venue_id',p_hall_id,
   'home_team','A','away_team','B') $$;
create or replace function pg_temp.place(p_key text) returns text language sql as $$
  select e.status||' | '||coalesce(l.venue_name,'-')||' | '||coalesce(mu.name,'-')||' | '||coalesce(l.address_raw,'-')
    from public.events e join public.event_locations l on l.event_id=e.id left join public.municipalities mu on mu.id=l.municipality_id
   where e.import_key='sportradar:t:'||p_key $$;

-- The import of before, then today's faults.
\i supabase/migrations/20261225101319_basketball_unknown_time.sql
select meets_private.import_sportradar_basketball(jsonb_build_array(
  pg_temp.game('wait','Liepājas OC','Ventspils','h-lie'),      -- filed under the home team
  pg_temp.game('moved','OC Ventspils','Ventspils','h-ven'),
  pg_temp.game('stays','OC Ventspils','Ventspils','h-ven'),
  pg_temp.game('hand','OC Ventspils','Ventspils','h-ven'),
  pg_temp.game('kras','Krāslavas NSS (Pils iela 5)','Ogre','h-kra')),'t');
select meets_private.import_sportradar_basketball(jsonb_build_array(pg_temp.game('moved','Liepājas OC','Liepāja','h-lie')),'t');
do $$ begin
  assert pg_temp.place('wait') like 'pending_review | Liepājas OC | Ventspils%',pg_temp.place('wait');
  assert pg_temp.place('moved') like 'published | OC Ventspils%','before: a moved game keeps its hall';
  assert pg_temp.place('kras') like '%Ķegums%','before: Krāslava in Ķegums';
end $$;
-- A game that stands in another hall than the other games with the same id (three with h-lie, one of them in Ventspils).
select meets_private.import_sportradar_basketball(jsonb_build_array(
  pg_temp.game('lie1','Liepājas OC','Liepāja','h-lie'),pg_temp.game('lie2','Liepājas OC','Liepāja','h-lie')),'t');
-- A person moved the point of one game.
update public.event_locations l set location_source='admin',venue_name='Cits laukums',address_raw='Cita iela 1'
  from public.events e where e.id=l.event_id and e.import_key='sportradar:t:hand';
update public.event_locations set location_source='admin' where location_source like 'admin mapping:%' and venue_name='Cits laukums';

\i supabase/migrations/20261225130000_basketball_hall_town.sql
do $$ begin
  assert (select string_agg(e.import_key,',') from public.event_sports_metadata m join public.events e on e.id=m.event_id where source_venue_id='recheck')='sportradar:t:moved',
    (select string_agg(e.import_key,',') from public.event_sports_metadata m join public.events e on e.id=m.event_id where source_venue_id='recheck');
  assert exists(select 1 from meets_private.location_alias_mappings m join public.municipalities u on u.id=m.municipality_id where alias_text='Rugāji' and u.name='Balvu novads');
  assert exists(select 1 from meets_private.location_alias_mappings where alias_text='Ozolnieku SS' and municipality_id is null);
  assert not exists(select 1 from meets_private.location_alias_mappings where active and canonical_address_text like '%Ķegums%');
end $$;
select meets_private.import_sportradar_basketball(jsonb_build_array(
  pg_temp.game('wait','Liepājas OC','Liepāja','h-lie'),
  pg_temp.game('moved','Liepājas OC','Liepāja','h-lie'),
  pg_temp.game('stays','OC Ventspils','Ventspils','h-ven'),
  pg_temp.game('hand','OC Ventspils','Liepāja','h-ven'),
  pg_temp.game('kras','Krāslavas NSS (Pils iela 5)','Krāslava','h-kra'),
  pg_temp.game('rug','Rugāji','Rugāji','h-rug')),'t');
do $$ begin
  assert pg_temp.place('wait')='published | Liepājas OC | Liepājas valstspilsēta | Brīvības iela 39, Liepāja',pg_temp.place('wait');
  assert pg_temp.place('moved')='published | Liepājas OC | Liepājas valstspilsēta | Brīvības iela 39, Liepāja',pg_temp.place('moved');
  assert pg_temp.place('stays') like 'published | OC Ventspils | Ventspils valstspilsēta%',pg_temp.place('stays');
  assert pg_temp.place('hand') like 'published | Cits laukums%','a point set by hand stays: '||pg_temp.place('hand');
  assert pg_temp.place('kras') like 'published % Krāslavas novads | Pils iela 5, Krāslava',pg_temp.place('kras');
  assert pg_temp.place('rug') like 'published | Rugāji | Balvu novads%',pg_temp.place('rug');
end $$;
-- Moved by the league, also when the hall is not known yet; an unnamed hall changes nothing.
select meets_private.import_sportradar_basketball(jsonb_build_array(
  pg_temp.game('stays','Jauna zāle','Liepāja','h-new'),pg_temp.game('hand','Liepājas OC','Liepāja','h-lie'),
  pg_temp.game('wait',null,'Ventspils','h-x')),'t');
do $$ begin
  assert pg_temp.place('stays') like 'pending_review | Jauna zāle | Liepājas%',pg_temp.place('stays');
  assert pg_temp.place('hand') like 'published | Liepājas OC%',pg_temp.place('hand');
  assert pg_temp.place('wait') like 'published | Liepājas OC%',pg_temp.place('wait');
  assert (select source_venue_id from public.event_sports_metadata m join public.events e on e.id=m.event_id where e.import_key='sportradar:t:wait')='h-lie';
  assert not exists(select 1 from public.event_locations where venue_point is not null and fallback_point is not null);
end $$;
select 'basketball-hall: ok' as result;
