-- Fienta import switched on (claude/prompt_fienta_imports.md, PR2).
--
-- * The Fienta feed and its nightly job (04:10 UTC) are switched on. The source
--   fienta.com stays hidden (map_visible=false): events are written for review and
--   nothing is published until the owner turns the source on (Admin → Avotu
--   redzamība) after a week of review.
-- * A possible duplicate with an event of another source cannot be published by any
--   path, online events included (enforce_publish_quality checked online first).
-- * The admin list shows the flag ("Iespējams dublikāts ar cita avota pasākumu") and
--   the action "Nav dublikāts" removes it (meets_admin_clear_duplicate). Removing the
--   flag publishes nothing by itself.

-- 1. No publishing of a possible duplicate, online events included ---------------------
create or replace function meets_private.enforce_publish_quality()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_check jsonb;
begin
  if new.status='published'
     and (tg_op='INSERT' or old.status is distinct from 'published') then

    if 'possible_duplicate'=any(coalesce(new.quality_flags,'{}'::text[])) then
      raise exception 'Publish blocked: %','Iespējams dublikāts ar cita avota pasākumu; jāpārskata adminā.'
        using errcode='23514';
    end if;

    if new.attendance_mode='online' then
      return new;
    end if;

    if tg_op='INSERT' then
      raise exception 'New physical events must be created pending review and published only after exact location verification'
        using errcode='23514';
    end if;

    v_check := meets_private.event_publishability(new.id);
    if coalesce((v_check->>'allowed')::boolean,false) is not true then
      raise exception 'Publish blocked: %',coalesce(v_check->>'reason','Lokācija nav verificēta')
        using errcode='23514';
    end if;
  end if;

  return new;
end
$function$;

-- 2. Admin list: the duplicate flag (true or nothing, to keep the rows small) -----------
create or replace function meets_private.read_admin_catalog_rows(p_session_token text, p_past boolean default false)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not meets_private.admin_session_valid(p_session_token) then
    raise exception 'Unauthorized' using errcode='42501';
  end if;

  return jsonb_build_object(
    'fetchedAt',now(),
    'fields',jsonb_build_array('id','title','description','date_from','date_to','time_from','time_to','time_type',
      'attendance_mode','record_type','event_type','primary_category','status','price_status','price_min','price_max',
      'venue_name','address_raw','location_precision','municipality','settlement','country_code','latitude','longitude',
      'location_quality','location_review_reason','geocode_query','geocode_candidates','geocode_suggested_at',
      'governing_body','competition_name','sport_format','tags','sources','location_auto','possible_duplicate'),
    'rows',(
      with tags as (
        select ec.event_id, jsonb_agg(c.name order by c.name) as tags
        from public.event_categories ec
        join public.categories c on c.id=ec.category_id
        group by ec.event_id
      ),
      src as (
        select es.event_id,
               jsonb_agg(jsonb_build_object('source',s.domain,'url',es.source_url,
                 'via',(select jsonb_agg(k order by k) from jsonb_object_keys(es.seen_via) k),
                 'seen',nullif(es.seen_via,'{}'::jsonb)) order by es.id) as sources
        from public.event_sources es
        join public.sources s on s.id=es.source_id
        group by es.event_id
      )
      select coalesce(jsonb_agg(jsonb_build_array(
        c.id,c.title,c.description,c.date_from,c.date_to,c.time_from,c.time_to,c.time_type,
        c.attendance_mode,c.record_type,c.event_type,c.primary_category,c.status,c.price_status,c.price_min,c.price_max,
        c.venue_name,c.address_raw,c.location_precision,c.municipality,c.settlement,c.country_code,c.latitude,c.longitude,
        c.location_quality,c.location_review_reason,c.geocode_query,c.geocode_candidates,c.geocode_suggested_at,
        c.governing_body,c.competition_name,c.sport_format,c.tags,c.sources,c.location_auto,c.possible_duplicate
      ) order by c.date_from,c.id),'[]'::jsonb)
      from (
        select v.id,v.title,left(regexp_replace(coalesce(v.description,''),'\s+',' ','g'),300) as description,
               v.date_from,v.date_to,v.time_from,v.time_to,v.time_type,v.attendance_mode,v.record_type,v.event_type,
               v.primary_category,v.status,v.price_status,v.price_min,v.price_max,
               v.venue_name,v.address_raw,v.location_precision,v.municipality,v.settlement,v.country_code,
               round(v.latitude::numeric,6) as latitude,round(v.longitude::numeric,6) as longitude,
               l.location_quality,l.location_review_reason,l.geocode_query,
               nullif(l.geocode_candidates,'[]'::jsonb) as geocode_candidates,l.geocode_suggested_at,
               sc.governing_body,sc.name as competition_name,coalesce(sm.sport_format,sc.sport_format) as sport_format,
               tags.tags,
               coalesce(src.sources,'[]'::jsonb) as sources,
               ap.method as location_auto,
               case when 'possible_duplicate'=any(coalesce(v.quality_flags,'{}'::text[])) then true end as possible_duplicate
          from public.event_overview v
          left join public.event_locations l on l.event_id=v.id
          left join public.event_sports_metadata sm on sm.event_id=v.id
          left join public.sports_competitions sc on sc.id=sm.competition_id
          left join tags on tags.event_id=v.id
          left join src on src.event_id=v.id
          left join meets_private.location_auto_places ap on ap.id=l.location_auto_place_id and ap.active
         where case when p_past
                 then coalesce(v.date_to,v.date_from) between (now() at time zone 'Europe/Riga')::date-14 and (now() at time zone 'Europe/Riga')::date-1
                 else coalesce(v.date_to,v.date_from)>=(now() at time zone 'Europe/Riga')::date end
      ) c
    )
  );
end
$function$;


-- 3. "Nav dublikāts": the admin keeps the event as its own ----------------------------
create or replace function public.meets_admin_clear_duplicate(p_session_token text, p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare v_id uuid;
begin
  if not meets_private.admin_session_valid(p_session_token) then raise exception 'Unauthorized' using errcode='42501'; end if;
  update public.events
     set quality_flags=array_remove(quality_flags,'possible_duplicate'),
         last_change_summary='Admin: nav dublikāts',updated_at=now()
   where id=p_event_id and 'possible_duplicate'=any(coalesce(quality_flags,'{}'::text[]))
  returning id into v_id;
  if v_id is null and not exists(select 1 from public.events where id=p_event_id) then
    raise exception 'Pasākums nav atrasts' using errcode='P0002';
  end if;
  return jsonb_build_object('event_id',p_event_id,'cleared',v_id is not null);
end
$$;
revoke all on function public.meets_admin_clear_duplicate(text,uuid) from public,anon;
grant execute on function public.meets_admin_clear_duplicate(text,uuid) to authenticated;

-- 4. Feed and nightly job on (the source stays hidden) ---------------------------------
update meets_private.calendar_feeds set active=true,updated_at=now() where feed_format='fienta';
select cron.alter_job((select jobid from cron.job where jobname='sync-fienta-events'), active := true);
