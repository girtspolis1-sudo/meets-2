-- A minimal copy of the production objects that the venue schedule builds on, so
-- the rules can be tested in an empty Postgres:
--   psql -d scratch -f tests/sql/venue-schedule-stub.sql
--   psql -d scratch -f supabase/migrations/20261224081951_venue_schedule.sql
--   psql -d scratch -f tests/sql/venue-schedule.test.sql
do $$ begin
 if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
 if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema if not exists auth;
create schema if not exists meets_private;
create table if not exists auth.users(id uuid primary key);
-- Supabase reads the signed-in user from the request; here a setting stands in for it.
create or replace function auth.uid() returns uuid language sql stable
 as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
-- Supabase opens new tables of the public schema to both roles; the migration has to close them.
alter default privileges in schema public grant all on tables to anon, authenticated;

create table if not exists public.meets_organizations(id uuid primary key, owner_id uuid not null);
create table if not exists public.meets_organization_members(organization_id uuid, user_id uuid, role text);
create table if not exists public.meets_venues(id uuid primary key, organization_id uuid not null references public.meets_organizations(id) on delete cascade, name text not null, is_public boolean not null default false);

create or replace function public.meets_org_can_edit(p_org uuid) returns boolean language sql stable security definer set search_path to '' as $$
 select auth.uid() is not null and (
 exists(select 1 from public.meets_organizations o where o.id=p_org and o.owner_id=auth.uid())
 or exists(select 1 from public.meets_organization_members m where m.organization_id=p_org and m.user_id=auth.uid() and m.role in ('owner','admin','editor')))
$$;
create or replace function public.meets_org_can_read(p_org uuid) returns boolean language sql stable security definer set search_path to '' as $$
 select auth.uid() is not null and (
 exists(select 1 from public.meets_organizations o where o.id=p_org and o.owner_id=auth.uid())
 or exists(select 1 from public.meets_organization_members m where m.organization_id=p_org and m.user_id=auth.uid()))
$$;
