-- A minimal copy of the production objects that 20261225071500_stage_event_sources.sql uses, so it can be
-- tested in an empty Postgres:
--   psql -d scratch -f tests/sql/stage-sources-stub.sql
--   psql -d scratch -f supabase/migrations/20261225071500_stage_event_sources.sql
--   psql -d scratch -f tests/sql/stage-sources.test.sql
create schema meets_private;
create schema cron;
create table cron.job(jobid bigserial primary key,jobname text unique,schedule text,command text,active boolean not null default true);
create function cron.schedule(p_name text,p_schedule text,p_command text) returns bigint language sql as $$
 insert into cron.job(jobname,schedule,command) values($1,$2,$3)
 on conflict(jobname) do update set schedule=excluded.schedule,command=excluded.command returning jobid $$;
create table public.municipalities(id bigint primary key,name text unique);
insert into public.municipalities values(19,'Rīgas valstspilsēta'),(31,'Rēzeknes valstspilsēta');
create table public.sources(id bigint generated always as identity primary key,domain text not null unique,calendar_url text,municipality_id bigint,
 retrieved_on date,map_visible boolean not null default true);
insert into public.sources(domain,calendar_url,municipality_id) values('riga.lv','https://www.riga.lv/lv/notikumu-kalendars',19),('opera.lv','https://opera.lv/old',null);
create table public.import_runs(id uuid primary key default gen_random_uuid(),source_key text,source_commit text,
 imported_at timestamptz not null default now(),status text,expected_count integer,imported_count integer,
 completed_at timestamptz,added_count integer,updated_count integer,skipped_count integer,error_text text);
create table meets_private.source_registry(source_id bigint,display_name text,source_format text,last_read_at timestamptz,
 last_attempt_at timestamptz,last_status text,last_error text,last_result jsonb);
create table meets_private.location_auto_places(id bigint generated always as identity primary key,place_key text not null,municipality_id bigint not null,
 method text not null check(method in('address_register','culture_institution','settlement_center','source_page_address')),source_ref text not null,label text,address text,
 latitude double precision not null,longitude double precision not null,basis text not null,sample_name text,active boolean not null default true,unique(place_key,municipality_id));
create function meets_private.admin_session_valid(p text) returns boolean language sql as $$ select p='ok' $$;
create function meets_private.location_place_key(p text) returns text language sql as $$ select lower(translate(p,'Īī','Ii')) $$;
create function meets_private.location_auto_register_match(p_text text,p_municipality bigint) returns jsonb language sql as $$
 select case when p_text like '%Lāčplēša iela 25%' and p_municipality=19
  then '{"std":"Lāčplēša iela 25, Rīga, LV-1011","kods":101111745,"status":"match","latitude":56.954707,"longitude":24.124963}'::jsonb else '{"status":"none"}'::jsonb end $$;
