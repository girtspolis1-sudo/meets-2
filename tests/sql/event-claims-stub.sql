-- A minimal copy of the production objects that claiming an imported event builds on:
--   psql -d scratch -f tests/sql/event-claims-stub.sql
--   psql -d scratch -f supabase/migrations/20261112101556_event_claims.sql, …24192039, …event_claim_public_profile
--   psql -d scratch -f tests/sql/event-claims.test.sql
do $$ begin
 if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
 if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema if not exists auth;
create schema if not exists meets_private;
create schema if not exists extensions;
create or replace function auth.uid() returns uuid language sql stable
 as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
create table auth.users(id uuid primary key, email text);
-- Enough of PostGIS for the point copied into the submission.
create domain extensions.geometry as point;
create function extensions.st_x(extensions.geometry) returns double precision language sql immutable as $$ select ($1::point)[0] $$;
create function extensions.st_y(extensions.geometry) returns double precision language sql immutable as $$ select ($1::point)[1] $$;

create table public.events(id uuid primary key default gen_random_uuid(), import_key text, title text, description text, status text default 'published', review_status text,
 primary_category text, date_from date, date_to date, time_from time, time_to time, price_status text, price_min numeric, price_max numeric, attendance_mode text,
 updated_at timestamptz default now(), last_change_summary text);
create table public.event_locations(event_id uuid references public.events(id), venue_name text, address_raw text, map_point extensions.geometry);
create table public.event_sources(id bigserial primary key, event_id uuid, source_url text);
create table public.meets_organizations(id uuid primary key, name text, owner_id uuid, is_public boolean not null default false, updated_at timestamptz);
create table public.meets_organization_members(organization_id uuid, user_id uuid, role text);
create table public.meets_submissions(id uuid primary key default gen_random_uuid(), organization_id uuid, author_id uuid, title text, description text, category text,
 date_from date, date_to date, time_from time, time_to time, venue_name text, address text, latitude double precision, longitude double precision,
 price_status text, price_min numeric, price_max numeric, status text, event_id uuid, schedule_kind text, attendance_mode text, visibility text,
 submitted_at timestamptz, reviewed_at timestamptz, reviewed_by uuid, admin_note text);
create table public.meets_published_occurrences(submission_id uuid, event_id uuid unique, venue_id uuid);

create function public.meets_org_can_edit(p_org uuid) returns boolean language sql stable security definer set search_path to '' as $$
 select auth.uid() is not null and (
 exists(select 1 from public.meets_organizations o where o.id=p_org and o.owner_id=auth.uid())
 or exists(select 1 from public.meets_organization_members m where m.organization_id=p_org and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
 ) $$;
create function public.meets_org_can_read(p_org uuid) returns boolean language sql stable security definer set search_path to '' as $$ select public.meets_org_can_edit(p_org) $$;
create function meets_private.admin_session_valid(p text) returns boolean language sql as $$ select p='admin' $$;
create function meets_private.event_publishability(p uuid) returns jsonb language sql as $$ select '{"allowed":true}'::jsonb $$;
create function meets_private.setting(p text) returns text language sql as $$ select 'https://example.test' $$;
create function meets_private.submission_summary(s public.meets_submissions) returns jsonb language sql as $$ select '[]'::jsonb $$;
create table meets_private.email_outbox(kind text, to_email text, subject text);
create function meets_private.queue_email(p_kind text, p_submission uuid, p_to text, p_subject text, p_heading text, p_lines jsonb, p_note text, p_button_label text, p_button_url text)
returns void language sql as $$ insert into meets_private.email_outbox values(p_kind,p_to,p_subject) $$;
