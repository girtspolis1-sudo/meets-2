-- "Sekot novadam": an account follows a whole municipality or city. Kept like the followed
-- teams (20261128191206_follow_team.sql): own rows only. Nothing is sent to anyone; the
-- events are picked in the browser from the public catalogue (lib/municipality-follow.js).

-- A real municipality or state city, by the name events carry. public.municipalities also
-- holds "Ārpus Latvijas (Igaunija)" and "Vairākas pašvaldības", which cannot be followed.
create or replace function public.meets_municipality_follow_valid(p_name text)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
 select p_name ~ ' (novads|valstspilsēta)$'
    and exists(select 1 from public.municipalities m where m.name=p_name)
$$;
revoke all on function public.meets_municipality_follow_valid(text) from public,anon;
grant execute on function public.meets_municipality_follow_valid(text) to authenticated,service_role;

create table if not exists public.meets_user_municipality_follows(
 user_id uuid not null references auth.users(id) on delete cascade,
 municipality text not null check (length(municipality) between 3 and 140),
 created_at timestamptz not null default now(),
 primary key (user_id,municipality)
);
alter table public.meets_user_municipality_follows enable row level security;
drop policy if exists meets_user_municipality_follows_own_select on public.meets_user_municipality_follows;
create policy meets_user_municipality_follows_own_select on public.meets_user_municipality_follows
 for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists meets_user_municipality_follows_own_insert on public.meets_user_municipality_follows;
create policy meets_user_municipality_follows_own_insert on public.meets_user_municipality_follows
 for insert to authenticated with check (user_id=(select auth.uid()));
-- Restrictive, so it holds together with the own-row rule above.
drop policy if exists meets_user_municipality_follows_valid on public.meets_user_municipality_follows;
create policy meets_user_municipality_follows_valid on public.meets_user_municipality_follows
 as restrictive for insert to authenticated with check (public.meets_municipality_follow_valid(municipality));
drop policy if exists meets_user_municipality_follows_own_delete on public.meets_user_municipality_follows;
create policy meets_user_municipality_follows_own_delete on public.meets_user_municipality_follows
 for delete to authenticated using (user_id=(select auth.uid()));
revoke all on public.meets_user_municipality_follows from public,anon,authenticated;
grant select,insert,delete on public.meets_user_municipality_follows to authenticated;
