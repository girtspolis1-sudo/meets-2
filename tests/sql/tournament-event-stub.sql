-- A minimal copy of the production objects that linking a tournament to an event builds on:
--   psql -d scratch -f tests/sql/tournament-event-stub.sql
--   psql -d scratch -f supabase/migrations/20261225110000_tournament_event_sports.sql
--   psql -d scratch -f tests/sql/tournament-event.test.sql
do $$ begin
 if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
 if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema if not exists auth;
create schema if not exists meets_private;
create or replace function auth.uid() returns uuid language sql stable
 as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;

create table public.events(id uuid primary key, title text);
create table public.event_sports_metadata(event_id uuid primary key references public.events(id) on delete cascade,
 competition_id bigint, group_name text, age_group text, sport_format text, metadata_note text, updated_at timestamptz not null default now());
create table public.meets_organizations(id uuid primary key, owner_id uuid);
create table public.meets_organization_members(organization_id uuid, user_id uuid, role text);
create table public.meets_item_access(user_id uuid, item_kind text, item_id uuid, organization_id uuid);
create table public.meets_submissions(id uuid primary key, organization_id uuid, title text);
create table public.meets_published_occurrences(submission_id uuid not null references public.meets_submissions(id) on delete cascade,
 event_id uuid not null unique references public.events(id) on delete cascade, venue_id uuid);
create table public.meets_tournaments(id uuid primary key, organization_id uuid not null, submission_id uuid references public.meets_submissions(id) on delete set null,
 sport text not null, youth boolean not null default false, status text not null default 'draft', updated_at timestamptz not null default now());

-- The bodies below are the production ones.
create function public.meets_org_can_edit(p_org uuid) returns boolean language sql stable security definer set search_path to '' as $$
 select auth.uid() is not null and (
 exists(select 1 from public.meets_organizations o where o.id=p_org and o.owner_id=auth.uid())
 or exists(select 1 from public.meets_organization_members m where m.organization_id=p_org and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
 ) $$;
create function public.meets_can_edit_item(p_kind text, p_item uuid, p_org uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select auth.uid() is not null and (
    public.meets_org_can_edit(p_org)
    or exists(select 1 from public.meets_organization_members m where m.organization_id = p_org and m.user_id = auth.uid() and m.role = 'contributor')
    or exists(select 1 from public.meets_item_access a where a.user_id = auth.uid() and a.item_kind = p_kind and a.item_id = p_item and a.organization_id = p_org)) $$;
create function public.meets_team_sport(p_sport text) returns text language sql immutable set search_path to '' as $$
 select case p_sport when 'basket3x3' then 'basketball' when 'basket5x5' then 'basketball' when 'hockey' then 'ice_hockey' else p_sport end $$;
create function meets_private.sanitize_sports_metadata() returns trigger language plpgsql set search_path to '' as $$
begin
  if lower(coalesce(new.group_name,'')) = 'latvijas futbola federācija' then
    if tg_op='UPDATE' and old.group_name is not null and lower(old.group_name) <> 'latvijas futbola federācija' then new.group_name := old.group_name;
    else new.group_name := null; end if;
  end if;
  return new;
end $$;
create trigger sanitize_sports_metadata_before_write before insert or update on public.event_sports_metadata
 for each row execute function meets_private.sanitize_sports_metadata();
