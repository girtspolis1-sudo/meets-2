-- Basketball games are shown in the hall where they are played. Two faults of the import:
-- 1. A game that the league moved to another hall kept its first hall for good, because a
--    verified place was never replaced.
-- 2. The town was taken from the hall and the home team together, so a round played in
--    Liepāja by a team from Ventspils was filed under Ventspils: its hall, although approved,
--    was not found (26 LJBL games waiting on 25.12.), or the game was listed in the wrong
--    municipality. The town now comes from the hall (inferPlace in _shared/basketball.js).
-- The import now forgets the stored place in both cases and looks for it again.
-- Deploy sync-lbs-basketball-events first.

CREATE OR REPLACE FUNCTION meets_private.import_sportradar_basketball(p_items jsonb, p_source_commit text DEFAULT 'lbs-sportradar-v1'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_run_id uuid;
  v_item jsonb;
  v_event_id uuid;
  v_competition_id bigint;
  v_source_id bigint;
  v_category_id bigint;
  v_total integer := coalesce(jsonb_array_length(p_items),0);
  v_created integer := 0;
  v_updated integer := 0;
  v_mapped integer := 0;
  v_unresolved integer := 0;
  v_published integer := 0;
  v_pending integer := 0;
  v_old_exists boolean;
  v_lat double precision;
  v_lon double precision;
  v_date date;
  v_time time;
  v_time_type text;
  v_publish_result jsonb;
begin
  if jsonb_typeof(coalesce(p_items,'[]'::jsonb)) <> 'array' then
    raise exception 'Items must be an array' using errcode='22023';
  end if;

  select id into v_category_id
  from public.categories
  where name='Basketbols'
  limit 1;

  if v_category_id is null then
    raise exception 'Basketbols category missing';
  end if;

  insert into public.import_runs(
    source_key,source_commit,snapshot_date,status,expected_count,imported_count
  )
  values(
    'lbs-sportradar-'||to_char(clock_timestamp(),'YYYYMMDD-HH24MISS-MS'),
    p_source_commit,current_date,'loading',v_total,0
  )
  returning id into v_run_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_date := (v_item->>'date_from')::date;
    v_time := nullif(nullif(v_item->>'time_from','')::time,time '00:00');
    v_time_type := case when v_time is null then 'unspecified' else 'start_only' end;
    v_lat := nullif(v_item->>'fallback_lat','')::double precision;
    v_lon := nullif(v_item->>'fallback_lon','')::double precision;

    select exists(
      select 1 from public.events
      where import_key=v_item->>'import_key'
    ) into v_old_exists;

    insert into public.events(
      import_key,title,description,date_from,date_to,time_from,timezone,
      schedule_type,time_type,attendance_mode,record_type,event_type,
      primary_category,status,price_status,review_status,quality_flags,
      import_run_id,last_change_summary
    )
    values(
      v_item->>'import_key',
      v_item->>'title',
      nullif(v_item->>'description',''),
      v_date,v_date,v_time,
      coalesce(nullif(v_item->>'timezone',''),'Europe/Riga'),
      'single_day',v_time_type,'in_person','event','sports_match',
      'Basketbols','pending_review','unknown','needs_review',ARRAY[]::text[],
      v_run_id,
      'Official LBS/Sportradar fixture sync'
    )
    on conflict(import_key) do update set
      title=excluded.title,
      description=excluded.description,
      date_from=excluded.date_from,
      date_to=excluded.date_to,
      time_from=excluded.time_from,
      timezone=excluded.timezone,
      schedule_type=excluded.schedule_type,
      time_type=excluded.time_type,
      attendance_mode=excluded.attendance_mode,
      record_type=excluded.record_type,
      event_type=excluded.event_type,
      primary_category=excluded.primary_category,
      status=public.events.status,
      review_status=public.events.review_status,
      import_run_id=excluded.import_run_id,
      updated_at=now(),
      last_change_summary='Official LBS/Sportradar fixture sync'
    returning id into v_event_id;

    if v_old_exists then v_updated := v_updated+1; else v_created := v_created+1; end if;

    insert into public.event_occurrences(
      event_id,occurrence_key,occurrence_kind,date_from,date_to,time_from,time_type,timezone
    )
    values(
      v_event_id,'source','confirmed_date',v_date,v_date,v_time,v_time_type,
      coalesce(nullif(v_item->>'timezone',''),'Europe/Riga')
    )
    on conflict(event_id,occurrence_key) do update set
      occurrence_kind=excluded.occurrence_kind,
      date_from=excluded.date_from,
      date_to=excluded.date_to,
      time_from=excluded.time_from,
      time_type=excluded.time_type,
      timezone=excluded.timezone;

    -- The league moved the game to another hall, or the stored town is not the town of the
    -- hall: forget the place, so that the insert below and the saved places start afresh. A
    -- point that a person set for this one game stays unless the hall changed.
    -- The same rule for which games are sent: changedGames() in _shared/basketball.js.
    update public.event_locations l set
      venue_name=v_item->>'venue_name',
      address_raw=v_item->>'venue_name',
      address_normalized=null,
      country_code=coalesce(nullif(v_item->>'country_code',''),l.country_code),
      locality_text=nullif(v_item->>'locality_text',''),
      municipality_id=null,municipality_basis=null,
      venue_point=null,fallback_point=null,verified_at=null,
      location_precision='unresolved',
      location_basis='Sportradar venue + locality inference',
      location_source=nullif(v_item->>'source_url',''),
      location_note=null
    where l.event_id=v_event_id
      and nullif(v_item->>'venue_name','') is not null
      and (
        exists(select 1 from public.event_sports_metadata m
                where m.event_id=v_event_id and m.source_venue_id is not null
                  and nullif(v_item->>'source_venue_id','') is not null
                  and m.source_venue_id<>v_item->>'source_venue_id')
        or (nullif(v_item->>'locality_text','') is not null
            and l.locality_text is distinct from v_item->>'locality_text'
            and (l.locality_text is not null or l.municipality_id is null)
            and (l.verified_at is null or l.location_source like 'admin mapping:%'))
      );

    insert into public.event_locations as l(
      event_id,venue_name,address_raw,country_code,locality_text,
      fallback_point,location_precision,location_basis,municipality_basis,
      location_source,location_note
    )
    values(
      v_event_id,
      nullif(v_item->>'venue_name',''),
      nullif(v_item->>'venue_name',''),
      nullif(v_item->>'country_code',''),
      nullif(v_item->>'locality_text',''),
      case when v_lat is not null and v_lon is not null
           then extensions.st_setsrid(extensions.st_makepoint(v_lon,v_lat),4326)::extensions.geography
           else null end,
      case when v_lat is not null and v_lon is not null then 'settlement_center' else 'unresolved' end,
      'Sportradar venue + locality inference',
      'Sportradar venue/locality inference',
      nullif(v_item->>'source_url',''),
      case when v_lat is not null and v_lon is not null
           then 'Arēna nolasīta no oficiālā kalendāra; kartē izmantots aptuvens pilsētas/apdzīvotās vietas centra punkts.'
           else 'Arēna nolasīta no oficiālā kalendāra; kartes punkts vēl jāprecizē.'
      end
    )
    on conflict(event_id) do update set
      venue_name=case when l.verified_at is null then excluded.venue_name else l.venue_name end,
      address_raw=case when l.verified_at is null then excluded.address_raw else l.address_raw end,
      country_code=coalesce(l.country_code,excluded.country_code),
      locality_text=coalesce(l.locality_text,excluded.locality_text),
      fallback_point=case
        when l.verified_at is null and l.venue_point is null then coalesce(l.fallback_point,excluded.fallback_point)
        else l.fallback_point
      end,
      location_precision=case
        when l.verified_at is null and l.venue_point is null then excluded.location_precision
        else l.location_precision
      end,
      location_basis=case when l.verified_at is null then excluded.location_basis else l.location_basis end,
      municipality_basis=case when l.verified_at is null then excluded.municipality_basis else l.municipality_basis end,
      location_source=case when l.verified_at is null then coalesce(excluded.location_source,l.location_source) else l.location_source end,
      location_note=case when l.verified_at is null then excluded.location_note else l.location_note end;

    select meets_private.import_publish_if_ready(v_event_id) into v_publish_result;
    if coalesce((v_publish_result->>'published')::boolean,false) then
      v_published:=v_published+1;
    else
      v_pending:=v_pending+1;
    end if;

    if v_lat is not null and v_lon is not null then v_mapped:=v_mapped+1; else v_unresolved:=v_unresolved+1; end if;

    select id into v_competition_id
    from public.sports_competitions
    where competition_key=v_item->>'competition_key'
    limit 1;

    if v_competition_id is null then
      raise exception 'Competition missing: %',v_item->>'competition_key';
    end if;

    insert into public.event_sports_metadata(
      event_id,competition_id,source_match_id,source_venue_id,
      stage,group_name,sport_format,home_team,away_team,metadata_note,updated_at
    )
    values(
      v_event_id,v_competition_id,
      nullif(v_item->>'source_match_id',''),
      nullif(v_item->>'source_venue_id',''),
      nullif(v_item->>'stage',''),
      nullif(v_item->>'group_name',''),
      'basketball',
      nullif(v_item->>'home_team',''),
      nullif(v_item->>'away_team',''),
      'Imported from official Sportradar Synergy fixture feed',
      now()
    )
    on conflict(event_id) do update set
      competition_id=excluded.competition_id,
      source_match_id=excluded.source_match_id,
      -- Without the name of the hall the id is not taken over: the move is then still seen next time.
      source_venue_id=case when nullif(v_item->>'venue_name','') is null then coalesce(event_sports_metadata.source_venue_id,excluded.source_venue_id)
                           else excluded.source_venue_id end,
      stage=excluded.stage,
      group_name=excluded.group_name,
      sport_format=excluded.sport_format,
      home_team=excluded.home_team,
      away_team=excluded.away_team,
      metadata_note=excluded.metadata_note,
      updated_at=now();

    select id into v_source_id
    from public.sources
    where domain=v_item->>'source_domain'
    limit 1;

    if v_source_id is null then
      raise exception 'Source missing: %',v_item->>'source_domain';
    end if;

    insert into public.event_sources(
      event_id,source_id,source_url,retrieved_on,details_checked
    )
    values(
      v_event_id,v_source_id,nullif(v_item->>'source_url',''),current_date,true
    )
    on conflict(event_id,source_url) do update set
      source_id=excluded.source_id,
      retrieved_on=excluded.retrieved_on,
      details_checked=true;

    insert into public.event_categories(event_id,category_id)
    values(v_event_id,v_category_id)
    on conflict(event_id,category_id) do nothing;
  end loop;

  update public.import_runs
  set status='complete',imported_count=v_total,completed_at=now(),added_count=v_created,updated_count=v_updated,skipped_count=0,error_text=null
  where id=v_run_id;

  return jsonb_build_object(
    'ok',true,'run_id',v_run_id,'total',v_total,
    'created',v_created,'updated',v_updated,
    'mapped',v_mapped,'unresolved',v_unresolved,
    'published_after_validation',v_published,
    'pending_review',v_pending
  );
exception
  when others then
    if v_run_id is not null then
      update public.import_runs set status='failed',completed_at=now(),error_text=left(sqlerrm,500) where id=v_run_id;
    end if;
    raise;
end
$function$;

-- Halls approved under a neighbouring municipality only, now also found by their own.
insert into meets_private.location_alias_mappings(alias_text,original_address_text,alias_normalized,municipality_id,country_code,
  canonical_venue_name,canonical_address_text,latitude,longitude,source_event_id,active,created_by,updated_by)
select m.alias_text,m.original_address_text,m.alias_normalized,mu.id,m.country_code,m.canonical_venue_name,m.canonical_address_text,
  m.latitude,m.longitude,m.source_event_id,true,'admin','admin'
from (values ('Rugāji','Rēzeknes valstspilsēta','Balvu novads'),
             ('Ozolnieku SS','Jelgavas valstspilsēta',null)) as v(alias_text,from_name,to_name)
join public.municipalities f on f.name=v.from_name
join meets_private.location_alias_mappings m on m.active and m.alias_text=v.alias_text and m.municipality_id=f.id
left join public.municipalities mu on mu.name=v.to_name
where not exists (select 1 from meets_private.location_alias_mappings x
   where x.alias_normalized=m.alias_normalized and x.municipality_id is not distinct from mu.id and x.country_code is not distinct from m.country_code);

-- The hall in Krāslava was once saved with an address in Ķegums.
update meets_private.location_alias_mappings
   set active=false,deactivated_at=now(),updated_at=now(),updated_by='admin'
 where active and alias_text='Krāslavas NSS (Pils iela 5)' and canonical_address_text like '%Ķegums%';

-- Games already standing in a hall that differs from the other games with the same hall id of the
-- source: they were moved. Without the id the next import takes the hall from the calendar again.
with g as (
  select m.event_id,m.source_venue_id,l.address_raw
    from public.event_sports_metadata m
    join public.events e on e.id=m.event_id
    join public.event_locations l on l.event_id=m.event_id
   where e.import_key like 'sportradar:%' and e.date_from>=(now() at time zone 'Europe/Riga')::date
     and m.source_venue_id is not null and l.location_source like 'admin mapping:%'
), a as (
  select source_venue_id,address_raw,count(*) n from g group by 1,2
)
update public.event_sports_metadata m set source_venue_id='recheck'
  from g join a on a.source_venue_id=g.source_venue_id and a.address_raw=g.address_raw
 where m.event_id=g.event_id
   and exists (select 1 from a b where b.source_venue_id=g.source_venue_id and b.address_raw<>g.address_raw and b.n>=a.n);
