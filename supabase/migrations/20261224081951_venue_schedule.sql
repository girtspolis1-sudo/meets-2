-- Objekta nodarbību grafiks: the weekly class schedule of a venue (/vietas/[id],
-- tab "Nodarbību grafiks"; editor /registre-vietu/grafiks).
--
-- One row per venue with the whole schedule as one document (its shape and rules:
-- lib/venue-schedule.js): time step, open days, active hours, closed dates, halls,
-- the people in charge with their contacts, and the weekly entries.
--   * draft      what the organizer edits; read by the organizer's team only
--   * published  what visitors see. It is built from the draft here, in the database,
--                without the contacts that are not ticked "Rādīt lapā" and without the
--                name and note of a reserved time, so those never reach the public copy.
-- Classes are not events: nothing here goes to the catalogue, the map or the sitemap,
-- and nobody is sent anything.

create table public.meets_venue_schedules (
 venue_id uuid primary key references public.meets_venues(id) on delete cascade,
 draft jsonb not null check (jsonb_typeof(draft) = 'object' and octet_length(draft::text) <= 200000),
 revision int not null default 1 check (revision > 0),
 published jsonb check (published is null or jsonb_typeof(published) = 'object'),
 published_revision int,
 published_at timestamptz,
 updated_by uuid,
 updated_at timestamptz not null default now(),
 check ((published is null) = (published_at is null) and (published is null) = (published_revision is null))
);
alter table public.meets_venue_schedules enable row level security;

-- The team reads; every write goes through the functions below.
revoke all on table public.meets_venue_schedules from public, anon, authenticated;
grant select on table public.meets_venue_schedules to authenticated;

-- The organizer a venue belongs to, for the policy.
create or replace function public.meets_venue_org(p_venue uuid)
returns uuid
language sql
stable
security definer
set search_path to ''
as $$
 select organization_id from public.meets_venues where id = p_venue
$$;
revoke all on function public.meets_venue_org(uuid) from public, anon;
grant execute on function public.meets_venue_org(uuid) to authenticated;

create policy "venue schedules read" on public.meets_venue_schedules for select to authenticated
 using (public.meets_org_can_read(public.meets_venue_org(venue_id)));

-- What visitors may see of a draft (the same rules as publicSchedule() in
-- lib/venue-schedule.js): only named fields are copied, so a new private field
-- stays private until it is added here.
create or replace function meets_private.venue_schedule_public(p_draft jsonb)
returns jsonb
language sql
immutable
set search_path to ''
as $$
 select jsonb_build_object(
  'step', p_draft->'step', 'days', p_draft->'days', 'hours', p_draft->'hours',
  'holidays', p_draft->'holidays', 'closed', p_draft->'closed',
  'halls', (select coalesce(jsonb_agg(jsonb_build_object('key', h->>'key', 'name', h->>'name') order by n), '[]'::jsonb)
   from jsonb_array_elements(p_draft->'halls') with ordinality as t(h, n)),
  'people', (select coalesce(jsonb_agg(jsonb_build_object('key', p->>'key', 'name', p->>'name',
    'phone', case when p->>'phone_public' = 'true' then coalesce(p->>'phone', '') else '' end,
    'email', case when p->>'email_public' = 'true' then coalesce(p->>'email', '') else '' end) order by n), '[]'::jsonb)
   from jsonb_array_elements(p_draft->'people') with ordinality as t(p, n)
   where exists (select 1 from jsonb_array_elements(p_draft->'items') i
    where i->>'person' = p->>'key' and coalesce(i->>'reserved', 'false') <> 'true')),
  'items', (select coalesce(jsonb_agg(case when i->>'reserved' = 'true'
     then jsonb_build_object('key', i->>'key', 'hall', i->>'hall', 'days', i->'days', 'from', i->>'from', 'to', i->>'to',
      'title', '', 'description', '', 'person', '', 'reserved', true)
     else jsonb_build_object('key', i->>'key', 'hall', i->>'hall', 'days', i->'days', 'from', i->>'from', 'to', i->>'to',
      'title', i->>'title', 'description', coalesce(i->>'description', ''), 'person', coalesce(i->>'person', ''), 'reserved', false)
     end order by n), '[]'::jsonb)
   from jsonb_array_elements(p_draft->'items') with ordinality as t(i, n))
 )
$$;
revoke all on function meets_private.venue_schedule_public(jsonb) from public, anon, authenticated;

-- Saves the draft. p_revision is the revision the editor loaded (0: none yet); when
-- somebody saved meanwhile, nothing is overwritten and the caller gets HTTP 409.
create or replace function public.meets_venue_schedule_save(p_venue uuid, p_draft jsonb, p_revision int)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
 v_revision int;
begin
 if public.meets_org_can_edit(public.meets_venue_org(p_venue)) is not true then
  raise exception 'Nav tiesību labot šīs vietas grafiku' using errcode = '42501';
 end if;
 if jsonb_typeof(p_draft) is distinct from 'object'
  or jsonb_typeof(p_draft->'halls') is distinct from 'array'
  or jsonb_typeof(p_draft->'people') is distinct from 'array'
  or jsonb_typeof(p_draft->'items') is distinct from 'array' then
  raise exception 'Grafika dati nav pilni' using errcode = '22023';
 end if;
 if octet_length(p_draft::text) > 200000 then
  raise exception 'Grafiks ir pārāk liels' using errcode = '22023';
 end if;
 if coalesce(p_revision, 0) = 0 then
  insert into public.meets_venue_schedules(venue_id, draft, updated_by)
  values (p_venue, p_draft, auth.uid())
  on conflict (venue_id) do nothing
  returning revision into v_revision;
 else
  update public.meets_venue_schedules
  set draft = p_draft, revision = revision + 1, updated_by = auth.uid(), updated_at = now()
  where venue_id = p_venue and revision = p_revision
  returning revision into v_revision;
 end if;
 if v_revision is null then
  raise exception 'Grafiku tikmēr ir mainījis kāds cits. Ielādē to no jauna' using errcode = 'PT409';
 end if;
 return jsonb_build_object('revision', v_revision);
end $$;
revoke all on function public.meets_venue_schedule_save(uuid, jsonb, int) from public, anon;
grant execute on function public.meets_venue_schedule_save(uuid, jsonb, int) to authenticated;

-- Puts the saved draft on the venue page, or (p_publish = false) takes the schedule off it.
create or replace function public.meets_venue_schedule_publish(p_venue uuid, p_revision int, p_publish boolean default true)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
 v_at timestamptz;
 v_found boolean;
begin
 if public.meets_org_can_edit(public.meets_venue_org(p_venue)) is not true then
  raise exception 'Nav tiesību labot šīs vietas grafiku' using errcode = '42501';
 end if;
 if p_publish is not true then
  update public.meets_venue_schedules set published = null, published_at = null, published_revision = null
  where venue_id = p_venue;
  return jsonb_build_object('published_at', null, 'published_revision', null);
 end if;
 update public.meets_venue_schedules
 set published = meets_private.venue_schedule_public(draft), published_at = now(), published_revision = revision
 where venue_id = p_venue and revision = p_revision
 returning published_at, true into v_at, v_found;
 if v_found is not true then
  raise exception 'Grafiku tikmēr ir mainījis kāds cits. Ielādē to no jauna' using errcode = 'PT409';
 end if;
 return jsonb_build_object('published_at', v_at, 'published_revision', p_revision);
end $$;
revoke all on function public.meets_venue_schedule_publish(uuid, int, boolean) from public, anon;
grant execute on function public.meets_venue_schedule_publish(uuid, int, boolean) to authenticated;

-- The published schedule of a public venue, for the venue page.
create or replace function public.meets_public_venue_schedule(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
 select s.published || jsonb_build_object('published_at', s.published_at)
 from public.meets_venue_schedules s join public.meets_venues v on v.id = s.venue_id
 where s.venue_id = p_id and v.is_public = true and s.published is not null
$$;
revoke all on function public.meets_public_venue_schedule(uuid) from public;
grant execute on function public.meets_public_venue_schedule(uuid) to anon, authenticated;
