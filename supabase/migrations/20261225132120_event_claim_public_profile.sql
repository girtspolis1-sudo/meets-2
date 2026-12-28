-- "Tas ir mans pasākums": the organizer's name must show after approval.
-- The catalogue names an organizer only while its profile is public, and a new profile is not,
-- so an approved claim could change nothing for visitors. Now the claim carries the organizer's permission to make
-- the profile public, and approving the claim does it. Without either, a claim is not taken.
-- Same rights as before: whoever may claim (meets_org_can_edit) may also publish the profile
-- (meets_update_organization_profile). No e-mail is added or changed.

alter table public.meets_event_claims add column if not exists publish_profile boolean not null default false;

-- One function with an optional fourth argument: calls with three arguments keep working.
drop function if exists public.meets_claim_event(uuid,uuid,text);
create or replace function public.meets_claim_event(p_event uuid, p_org uuid, p_message text default '', p_publish_profile boolean default false)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare v_id uuid; v_publish boolean := coalesce(p_publish_profile,false);
begin
  if auth.uid() is null then raise exception 'Lūdzu, pieslēdzies.' using errcode='42501'; end if;
  if not public.meets_org_can_edit(p_org) then
    raise exception 'Pieteikt pasākumu var tikai rīkotāja īpašnieks, administrators vai rīkotājs.' using errcode='42501';
  end if;
  if not meets_private.event_claimable(p_event) then
    raise exception 'Šo pasākumu nevar pieteikt: tas jau pieder rīkotājam vai vairs nav aktuāls.' using errcode='22023';
  end if;
  if (select count(*) from public.meets_event_claims c where c.organization_id=p_org and c.status='pending')>=50 then
    raise exception 'Rīkotājam jau ir 50 neizskatīti pieteikumi.' using errcode='22023';
  end if;
  -- An event shows its organizer only while the profile is public.
  if not v_publish and not exists(select 1 from public.meets_organizations o where o.id=p_org and o.is_public) then
    raise exception 'Atļauj rādīt rīkotāja vārdu publiski: citādi pasākumam rīkotājs nebūs redzams.' using errcode='22023';
  end if;
  insert into public.meets_event_claims(event_id,organization_id,user_id,message,publish_profile)
  values(p_event,p_org,auth.uid(),left(btrim(coalesce(p_message,'')),1000),v_publish)
  on conflict (event_id,organization_id) where status='pending' do update set message=excluded.message,
    publish_profile=meets_event_claims.publish_profile or excluded.publish_profile
  returning id into v_id;
  return jsonb_build_object('id',v_id,'status','pending');
end
$$;
revoke execute on function public.meets_claim_event(uuid,uuid,text,boolean) from public,anon;
grant execute on function public.meets_claim_event(uuid,uuid,text,boolean) to authenticated;

-- Admin: the list also says whether approving will make the profile public.
create or replace function public.meets_admin_event_claims(p_session_token text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  if not meets_private.admin_session_valid(p_session_token) then raise exception 'Unauthorized' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(x order by (x->>'status')='pending' desc,(x->>'created_at') desc),'[]'::jsonb) from (
    select jsonb_build_object('id',c.id,'status',c.status,'message',c.message,'admin_note',c.admin_note,'created_at',c.created_at,
      'decided_at',c.decided_at,'event_id',c.event_id,'title',e.title,'date_from',e.date_from,'venue_name',l.venue_name,
      'source_url',(select es.source_url from public.event_sources es where es.event_id=e.id order by es.id limit 1),
      'organization_id',o.id,'organization_name',o.name,'organization_public',o.is_public,'publish_profile',c.publish_profile,
      'user_email',u.email,'claimable',meets_private.event_claimable(c.event_id)) x
      from public.meets_event_claims c
      join public.events e on e.id=c.event_id
      left join public.event_locations l on l.event_id=e.id
      join public.meets_organizations o on o.id=c.organization_id
      left join auth.users u on u.id=c.user_id
     where c.status='pending' or c.decided_at>now()-interval '30 days') q);
end
$$;

-- Admin decides; the rest is as in 20261112101556_event_claims.sql.
create or replace function public.meets_admin_decide_event_claim(p_session_token text, p_claim uuid, p_approve boolean, p_note text default '')
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  c public.meets_event_claims%rowtype;
  e public.events%rowtype;
  l public.event_locations%rowtype;
  s public.meets_submissions%rowtype;
  v_note text := left(btrim(coalesce(p_note,'')),1000);
  v_email text;
begin
  if not meets_private.admin_session_valid(p_session_token) then raise exception 'Unauthorized' using errcode='42501'; end if;
  select * into c from public.meets_event_claims where id=p_claim for update;
  if not found or c.status<>'pending' then raise exception 'Pieteikums jau ir izskatīts.' using errcode='22023'; end if;
  select email into v_email from auth.users where id=c.user_id;

  if not p_approve then
    update public.meets_event_claims set status='rejected',admin_note=v_note,decided_at=now(),decided_by=auth.uid() where id=c.id;
    return jsonb_build_object('status','rejected');
  end if;

  if not meets_private.event_claimable(c.event_id) then
    raise exception 'Pasākumu vairs nevar piešķirt: tas jau pieder rīkotājam vai vairs nav aktuāls.' using errcode='22023';
  end if;
  -- Approved without a public profile the event would go on without its organizer's name.
  if not exists(select 1 from public.meets_organizations o where o.id=c.organization_id and o.is_public) then
    if not c.publish_profile then
      raise exception 'Rīkotāja profils nav publisks, un rīkotājs nav atļāvis to publicēt. Lūdz pieteikties vēlreiz.' using errcode='22023';
    end if;
    update public.meets_organizations set is_public=true,updated_at=now() where id=c.organization_id;
  end if;
  select * into e from public.events where id=c.event_id for update;
  select * into l from public.event_locations where event_id=c.event_id;

  insert into public.meets_submissions(organization_id,author_id,title,description,category,date_from,date_to,time_from,time_to,
    venue_name,address,latitude,longitude,price_status,price_min,price_max,status,event_id,schedule_kind,attendance_mode,
    visibility,submitted_at,reviewed_at,reviewed_by,admin_note)
  values(c.organization_id,c.user_id,left(btrim(e.title),200),coalesce(e.description,''),left(coalesce(nullif(e.primary_category,''),'Cits'),100),
    e.date_from,case when e.date_to>=e.date_from then e.date_to end,e.time_from,e.time_to,
    left(coalesce(l.venue_name,''),200),left(coalesce(l.address_raw,l.venue_name,''),300),
    extensions.st_y(l.map_point::extensions.geometry),extensions.st_x(l.map_point::extensions.geometry),
    coalesce(e.price_status,'unknown'),e.price_min,case when e.price_max>=coalesce(e.price_min,0) then e.price_max end,
    'published',e.id,'once',case when e.attendance_mode in ('online','hybrid') then e.attendance_mode else 'in_person' end,
    'public',now(),now(),auth.uid(),'Pārņemts no importēta pasākuma; rīkotāja pieteikums apstiprināts.')
  returning * into s;
  insert into public.meets_published_occurrences(submission_id,event_id,venue_id) values(s.id,e.id,null)
  on conflict (event_id) do nothing;

  update public.meets_event_claims set status='approved',admin_note=v_note,submission_id=s.id,decided_at=now(),decided_by=auth.uid() where id=c.id;
  update public.meets_event_claims set status='rejected',admin_note='Pasākums piešķirts citam rīkotājam.',decided_at=now(),decided_by=auth.uid()
   where event_id=c.event_id and status='pending' and id<>c.id;

  if v_email is not null then
    perform meets_private.queue_email('organizer_published',s.id,v_email,'Pasākums piešķirts: '||s.title,
      'Pasākums tagad ir tavā rīkotāja vidē',meets_private.submission_summary(s),
      'Pievieno attēlu, aprakstu un cenu. Kad saglabāsi izmaiņas, tās tiks pārbaudītas un publicētas.',
      'Atvērt rīkotāja vidi',meets_private.setting('site_url')||'/organizators?org='||c.organization_id);
  end if;
  return jsonb_build_object('status','approved','submission_id',s.id);
end
$$;
