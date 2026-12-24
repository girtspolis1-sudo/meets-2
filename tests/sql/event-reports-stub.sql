-- A minimal copy of the production objects that event reports build on, so the rules can be
-- tested in an empty Postgres:
--   psql -d scratch -f tests/sql/event-reports-stub.sql
--   psql -d scratch -f supabase/migrations/20261224192109_event_reports.sql
--   psql -d scratch -f tests/sql/event-reports.test.sql
do $$ begin
 if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
 if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema if not exists auth;
create schema if not exists meets_private;
create schema if not exists cron;
create or replace function auth.uid() returns uuid language sql stable
 as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
-- Supabase opens new tables of the public schema to both roles; the migration has to close them.
alter default privileges in schema public grant all on tables to anon, authenticated;
create table if not exists cron.job(jobname text primary key, schedule text, command text);
create or replace function cron.schedule(p_name text, p_schedule text, p_command text) returns bigint language sql
 as $$ insert into cron.job values(p_name,p_schedule,p_command) on conflict (jobname) do update set command=excluded.command returning 1::bigint $$;

create table if not exists public.events(id uuid primary key, title text not null, date_from date, date_to date, time_from time, status text not null);
create table if not exists public.event_locations(event_id uuid primary key references public.events(id) on delete cascade, venue_name text);
create table if not exists public.event_sources(id bigint generated always as identity primary key, event_id uuid, source_url text);
create table if not exists public.admin_users(user_id uuid primary key);
create or replace function meets_private.admin_session_valid(p_session_token text) returns boolean language sql stable security definer set search_path to ''
 as $$ select auth.uid() is not null and exists(select 1 from public.admin_users a where a.user_id=auth.uid()) $$;
