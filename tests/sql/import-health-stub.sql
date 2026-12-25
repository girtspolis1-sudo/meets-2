-- A minimal copy of the production objects the import health check, the daily digest list and the
-- paused imports use, so the migrations of 25.12.2026 can be tested in an empty Postgres:
--   psql -d scratch -f tests/sql/import-health-stub.sql
--   psql -d scratch -f supabase/migrations/20261225055843_ljbl_import_timeout.sql
--   psql -d scratch -f supabase/migrations/20261225055910_import_health_daily_and_paused.sql
--   psql -d scratch -f supabase/migrations/20261225055920_pause_sources_closed_by_robots.sql
--   psql -d scratch -f supabase/migrations/20261225055929_floorball_games_stale_note.sql
--   psql -d scratch -f tests/sql/import-health.test.sql
create schema if not exists meets_private;
create schema if not exists cron;
create table cron.job(jobid bigserial primary key,jobname text unique,schedule text,active boolean not null default true);
create function cron.alter_job(job_id bigint,schedule text default null,command text default null,database text default null,
 username text default null,active boolean default null) returns void language sql as $$
 update cron.job j set active=coalesce($6,j.active) where j.jobid=$1 $$;
create table public.import_runs(id uuid primary key default gen_random_uuid(),source_key text,source_commit text,
 imported_at timestamptz not null default now(),status text,expected_count integer,imported_count integer,
 completed_at timestamptz,added_count integer,updated_count integer,skipped_count integer,error_text text);
create table public.sources(id bigint primary key,domain text,calendar_url text,municipality_id bigint,retrieved_on date);
create table meets_private.source_registry(source_id bigint,display_name text,source_format text,last_read_at timestamptz,
 last_attempt_at timestamptz,last_status text,last_error text,last_result jsonb);
create table meets_private.municipality_sync_source_runs(run_id uuid,source_id bigint,state text,finished_at timestamptz,detail text);
create table meets_private.calendar_feeds(id bigint primary key,url text,label text,feed_format text,active boolean not null default true,
 last_status text,last_error text,last_run_at timestamptz,last_success_at timestamptz,zero_runs integer not null default 0,
 gap_detected_at timestamptz,created_at timestamptz not null default now()-interval '60 days');
create table public.events(id uuid primary key default gen_random_uuid(),import_key text unique,title text,description text,
 date_from date,status text not null default 'published');
create function meets_private.admin_session_valid(p text) returns boolean language sql as $$ select p='ok' $$;
create function meets_private.import_sportradar_basketball(p_items jsonb,p_source_commit text) returns jsonb language sql as $$ select '{}'::jsonb $$;
create function public.meets_import_sportradar_basketball(p_items jsonb,p_source_commit text default 'x') returns jsonb
 language sql set search_path to '' as $$ select meets_private.import_sportradar_basketball(p_items,p_source_commit) $$;

insert into cron.job(jobname,schedule,active) values
 ('sync-athletics-events-weekly','0 0 * * 3',true),('sync-lff-events-weekly','15 0 * * 3',true),('sync-lff-youth-events','25 3 * * 1,3,5',true),
 ('sync-estlat-basketball-events','30 0 * * 3',true),('sync-lbs-basketball-events','45 0 * * 3',true),('sync-ljbl-basketball-daily','40 4 * * *',true),
 ('sync-handball-events','15 2 * * *',true),('sync-hockey-events','35 1 * * *',true),('sync-volleyball-events','50 1 * * *',true),
 ('sync-floorball-events','5 2 * * 3',false),('sync-sigulda-events','20 1 * * 3',true),('meets-municipalities-weekly','0 3 * * 3',true);
insert into meets_private.calendar_feeds(id,url,label,feed_format,last_status,last_run_at,last_success_at) values
 (1,'https://rezekne.lv/events/?ical=1','Rēzeknes valstspilsēta','ics','success',now(),now()),
 (2,'https://saulkrasti.lv/events/?ical=1','Saulkrastu novads','ics','success',now(),now());
insert into public.events(import_key,title,description,date_from,status) values
 ('floorball.lv:past','Pagājusi spēle','Florbola 1. līga vīriešiem',current_date-3,'published'),
 ('floorball.lv:next','Gaidāma spēle','Florbola 1. līga vīriešiem',current_date+5,'published'),
 ('floorball.lv:gone','Arhivēta spēle','Florbola 1. līga vīriešiem',current_date+5,'archived'),
 ('hockey:next','Hokeja spēle','Optibet hokeja līga',current_date+5,'published');
