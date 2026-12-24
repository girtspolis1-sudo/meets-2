-- UX audit 24.12., round 4.1: a map point and the event's country must agree.
--
-- meets_private.point_in_country knows only the Latvian border, so the rule is: a point is in
-- Latvia exactly when coalesce(country_code,'LV') = 'LV'. The stored border is coarse
-- (531 points): in Valka/Valga a point in Estonia can fall a few hundred metres inside it.
-- Within 500 m of that border the two cannot be told apart, and the point is accepted. (The
-- church ruin a Kaunas concert was mapped to on 02.12. is 792 m inside Latvia.)
--
-- Checked in three places; when they disagree the point is not applied and the event stays
-- for review with a reason a person can act on:
--   1. saving a mapping in admin (admin_save_location_mapping): refused with a message;
--   2. applying a saved mapping (apply_saved_location_mapping_before_write): not applied,
--      a point that came from that mapping is taken off. A mapping whose own address ends
--      in Igaunija or Lietuva, with its point outside Latvia, gives the event that country
--      (imports file away games abroad under LV);
--   3. publishing (event_publishability): not allowed.
-- apply_auto_location_before_write already applies only Latvian places to Latvian events.
-- No data is changed by this migration.

create or replace function meets_private.point_matches_country(p_country text, p_latitude double precision, p_longitude double precision)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select case
    when p_latitude is null or p_longitude is null then true
    when exists (
      select 1 from meets_private.country_borders b
       where b.country_code = 'LV'
         and extensions.st_dwithin(
               extensions.st_boundary(b.geom)::extensions.geography,
               extensions.st_setsrid(extensions.st_makepoint(p_longitude, p_latitude), 4326)::extensions.geography,
               500)
    ) then true
    else meets_private.point_in_country('LV', p_latitude, p_longitude)
         = (coalesce(nullif(upper(btrim(p_country)), ''), 'LV') = 'LV')
  end
$$;

-- The country an address ends with ('EE', 'LT', 'LV') or null.
create or replace function meets_private.country_from_address(p_address text)
returns text
language sql
immutable
set search_path to ''
as $$
  select case
    when p_address ~* '(igaunija|estonia|eesti)[\s.]*$' then 'EE'
    when p_address ~* '(lietuva|lithuania|lietuvos(\s+respublika)?)[\s.]*$' then 'LT'
    when p_address ~* '(latvija|latvia)[\s.]*$' then 'LV'
  end
$$;

comment on function meets_private.point_matches_country(text, double precision, double precision) is
  'True when a point and a country agree: in Latvia exactly when the country is LV (or empty); within 500 m of the stored Latvian border always true.';

-- 1. Saving a mapping in admin.
create or replace function meets_private.admin_save_location_mapping(p_session_token text, p_sample_event_id uuid, p_venue_name text, p_address_text text, p_latitude double precision, p_longitude double precision)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_location public.event_locations%rowtype;
  v_alias_text text;
  v_original_address text;
  v_alias_normalized text;
  v_municipality_id bigint;
  v_country_code text;
  v_target_country text;
  v_place_country text;
  v_mapping_id uuid;
  v_updated integer := 0;
  v_published integer := 0;
begin
  if not meets_private.admin_session_valid(p_session_token) then
    raise exception 'Unauthorized' using errcode='42501';
  end if;

  if p_latitude is null or p_longitude is null
     or p_latitude < 53.5 or p_latitude > 60.8
     or p_longitude < 16.0 or p_longitude > 31.5
  then
    raise exception 'Coordinates outside Baltic review bounds' using errcode='22023';
  end if;

  if nullif(trim(coalesce(p_venue_name,'')),'') is null then
    raise exception 'Venue name is required' using errcode='22023';
  end if;

  select l.* into v_location
  from public.event_locations l
  where l.event_id=p_sample_event_id;

  if v_location.event_id is null then
    raise exception 'Event location not found' using errcode='P0002';
  end if;

  v_alias_text := coalesce(
    nullif(trim(v_location.venue_name),''),
    nullif(trim(v_location.address_raw),'')
  );
  v_original_address := nullif(trim(v_location.address_raw),'');
  v_alias_normalized := meets_private.normalize_location_alias(v_alias_text);
  v_municipality_id := coalesce(v_location.municipality_id,v_location.source_municipality_id);
  v_country_code := v_location.country_code;

  if length(v_alias_normalized) < 3 then
    raise exception 'Location alias is too short for reusable mapping' using errcode='22023';
  end if;

  -- The point must be in the event's country (round 4.1). A place abroad (the chosen
  -- address ends in Igaunija or Lietuva, the point is not in Latvia) gives its country to
  -- the events it is applied to; the mapping keeps the alias's country, so imports that file
  -- such games under LV still find it.
  v_target_country := v_country_code;
  v_place_country := meets_private.country_from_address(p_address_text);
  if v_place_country in ('EE','LT') and coalesce(v_country_code,'LV')='LV'
     and meets_private.point_matches_country(v_place_country,p_latitude,p_longitude) then
    v_target_country := v_place_country;
  end if;
  if not meets_private.point_matches_country(v_target_country,p_latitude,p_longitude) then
    raise exception '%', case when coalesce(nullif(upper(btrim(v_target_country)),''),'LV')='LV'
        then 'Punkts nav Latvijā, bet pasākuma valsts ir Latvija. Izvēlies punktu Latvijā vai vispirms labo valsti.'
        else 'Punkts ir Latvijā, bet pasākuma valsts ir '||upper(v_target_country)||'. Izvēlies punktu tajā valstī vai vispirms labo valsti.'
      end
      using errcode='22023';
  end if;

  select id into v_mapping_id
  from meets_private.location_alias_mappings
  where alias_normalized=v_alias_normalized
    and municipality_id is not distinct from v_municipality_id
    and country_code is not distinct from v_country_code
  limit 1;

  if v_mapping_id is null then
    insert into meets_private.location_alias_mappings(
      alias_text,original_address_text,alias_normalized,
      municipality_id,country_code,
      canonical_venue_name,canonical_address_text,
      latitude,longitude,source_event_id,
      active,created_by,updated_by,deactivated_at
    )
    values(
      v_alias_text,v_original_address,v_alias_normalized,
      v_municipality_id,v_country_code,
      trim(p_venue_name),nullif(trim(coalesce(p_address_text,'')),''),
      p_latitude,p_longitude,p_sample_event_id,
      true,'admin','admin',null
    )
    returning id into v_mapping_id;
  else
    update meets_private.location_alias_mappings
    set alias_text=v_alias_text,
        original_address_text=coalesce(original_address_text,v_original_address),
        canonical_venue_name=trim(p_venue_name),
        canonical_address_text=nullif(trim(coalesce(p_address_text,'')),''),
        latitude=p_latitude,
        longitude=p_longitude,
        source_event_id=p_sample_event_id,
        active=true,
        updated_by='admin',
        deactivated_at=null,
        updated_at=now()
    where id=v_mapping_id;
  end if;

  update public.event_locations l
  set venue_name=trim(p_venue_name),
      address_raw=coalesce(nullif(trim(coalesce(p_address_text,'')),''),l.address_raw),
      address_normalized=coalesce(nullif(trim(coalesce(p_address_text,'')),''),l.address_normalized),
      venue_point=extensions.st_setsrid(
        extensions.st_makepoint(p_longitude,p_latitude),4326
      )::extensions.geography,
      fallback_point=null,
      alternative_address=null,
      location_precision='venue',
      location_basis='saved admin mapping',
      location_source='admin mapping:'||v_mapping_id::text,
      verified_at=now(),
      location_note='Lokācija apstiprināta ar atkārtoti izmantojamu admin mappingu.',
      location_quality='verified_exact',
      location_review_reason=null,
      geocode_query=null,
      geocode_candidates='[]'::jsonb,
      geocode_suggested_at=null,
      country_code=v_target_country
  where meets_private.normalize_location_alias(
          coalesce(nullif(trim(l.venue_name),''),nullif(trim(l.address_raw),''))
        )=v_alias_normalized
    and coalesce(l.municipality_id,l.source_municipality_id)
          is not distinct from v_municipality_id
    and l.country_code is not distinct from v_country_code;

  get diagnostics v_updated=row_count;

  update meets_private.location_alias_mappings
  set apply_count=apply_count+v_updated,
      last_applied_at=case when v_updated>0 then now() else last_applied_at end,
      updated_at=now()
  where id=v_mapping_id;

  v_published := meets_private.auto_publish_verified_imports();

  return jsonb_build_object(
    'ok',true,'mapping_id',v_mapping_id,'alias_text',v_alias_text,
    'updated_events',v_updated,'published_events',v_published,'active',true
  );
end
$function$;

-- 2. Applying a saved mapping to an event location.
create or replace function meets_private.apply_saved_location_mapping_before_write()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_alias_text text;
  v_alias_normalized text;
  v_base_normalized text;
  v_municipality_id bigint;
  v_mapping meets_private.location_alias_mappings%rowtype;
  v_old_mapping_id uuid;
  v_part_of_hall boolean := false;
  v_country text;
  v_place_country text;
begin
  if tg_op='UPDATE'
     and coalesce(old.location_source,'') like 'admin mapping:%'
     and (
       new.location_source is not distinct from old.location_source
       or new.location_source is null
     )
  then
    begin
      v_old_mapping_id := replace(old.location_source,'admin mapping:','')::uuid;
    exception when others then
      v_old_mapping_id := null;
    end;

    if v_old_mapping_id is not null then
      select m.*
        into v_mapping
        from meets_private.location_alias_mappings m
       where m.id=v_old_mapping_id
         and m.active
       limit 1;
      v_part_of_hall := coalesce(old.location_basis,'')='saved admin mapping (court of saved place)';
    end if;
  end if;

  if v_mapping.id is null then
    v_alias_text := coalesce(
      nullif(trim(new.venue_name),''),
      nullif(trim(new.address_raw),'')
    );

    if v_alias_text is null then
      return new;
    end if;

    v_alias_normalized := meets_private.normalize_location_alias(v_alias_text);
    if length(v_alias_normalized) < 3 then
      return new;
    end if;

    v_municipality_id := coalesce(new.municipality_id,new.source_municipality_id);

    select m.*
      into v_mapping
      from meets_private.location_alias_mappings m
     where m.active
       and m.alias_normalized=v_alias_normalized
       and (m.municipality_id is null or m.municipality_id=v_municipality_id)
       and (m.country_code is null or new.country_code is null or m.country_code=new.country_code)
     order by
       case when m.municipality_id is not null then 1 else 0 end desc,
       case when m.country_code is not null then 1 else 0 end desc,
       m.updated_at desc
     limit 1;

    if v_mapping.id is null then
      v_base_normalized := meets_private.normalize_location_alias(meets_private.location_base_hall_name(v_alias_text));
      if length(v_base_normalized) >= 3 and v_base_normalized<>v_alias_normalized then
        select m.*
          into v_mapping
          from meets_private.location_alias_mappings m
         where m.active
           and m.alias_normalized=v_base_normalized
           and (m.municipality_id is null or m.municipality_id=v_municipality_id)
           and (m.country_code is null or new.country_code is null or m.country_code=new.country_code)
         order by
           case when m.municipality_id is not null then 1 else 0 end desc,
           case when m.country_code is not null then 1 else 0 end desc,
           m.updated_at desc
         limit 1;
        v_part_of_hall := v_mapping.id is not null;
      end if;
    end if;
  end if;

  if v_mapping.id is null then
    return new;
  end if;

  -- The country: the event's, else the mapping's. A place abroad (its address ends in
  -- Igaunija or Lietuva and its point is not in Latvia) is in that country, whatever an
  -- import filed it under.
  v_country := coalesce(new.country_code,v_mapping.country_code);
  v_place_country := meets_private.country_from_address(nullif(v_mapping.canonical_address_text,''));
  if v_place_country in ('EE','LT') and coalesce(v_country,'LV')='LV'
     and meets_private.point_matches_country(v_place_country,v_mapping.latitude,v_mapping.longitude) then
    v_country := v_place_country;
  end if;

  -- The saved point is in another country than the event (round 4.1): not applied, and a
  -- point this mapping put here before is taken off; the event waits for review.
  if not meets_private.point_matches_country(v_country,v_mapping.latitude,v_mapping.longitude) then
    if tg_op='UPDATE'
       and coalesce(old.location_source,'')='admin mapping:'||v_mapping.id::text
       and new.venue_point::text is not distinct from old.venue_point::text then
      new.venue_point := null;
      new.fallback_point := null;
      new.location_precision := 'unresolved';
      new.location_basis := null;
      new.location_source := null;
      new.location_note := null;
      new.verified_at := null;
      new.location_quality := 'missing_point';
    end if;
    new.location_review_reason := 'Saglabātā vieta „'||coalesce(v_mapping.alias_text,'')||'” ir citā valstī nekā pasākums; kartē nav likta, jāpārbauda.';
    return new;
  end if;

  if not v_part_of_hall then
    new.venue_name := v_mapping.canonical_venue_name;
  end if;
  new.address_raw := coalesce(
    nullif(v_mapping.canonical_address_text,''),
    new.address_raw
  );
  new.address_normalized := coalesce(
    nullif(v_mapping.canonical_address_text,''),
    new.address_normalized
  );
  new.venue_point := extensions.st_setsrid(
    extensions.st_makepoint(v_mapping.longitude,v_mapping.latitude),
    4326
  )::extensions.geography;
  new.fallback_point := null;
  new.alternative_address := null;
  new.location_precision := 'venue';
  new.location_basis := case when v_part_of_hall then 'saved admin mapping (court of saved place)' else 'saved admin mapping' end;
  new.location_source := 'admin mapping:'||v_mapping.id::text;
  new.verified_at := now();
  new.location_note := case when v_part_of_hall
    then 'Lokācija automātiski piemērota no saglabātās vietas “'||v_mapping.alias_text||'” (tā pati ēka, cits laukums vai zāle).'
    else 'Lokācija automātiski piemērota no admin adreses mappinga.' end;
  new.location_quality := 'verified_exact';
  new.location_review_reason := null;
  new.geocode_query := null;
  new.geocode_candidates := '[]'::jsonb;
  new.geocode_suggested_at := null;
  new.country_code := v_country;

  update meets_private.location_alias_mappings
     set apply_count=apply_count+1,
         last_applied_at=now()
   where id=v_mapping.id;

  return new;
end
$function$;

-- 3. Publishing.
create or replace function meets_private.event_publishability(p_event_id uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_event public.events%rowtype;
  v_location public.event_locations%rowtype;
begin
  select * into v_event from public.events where id=p_event_id;
  if v_event.id is null then
    return jsonb_build_object('allowed',false,'reason','Pasākums nav atrasts.');
  end if;

  if 'possible_duplicate'=any(coalesce(v_event.quality_flags,'{}'::text[])) then
    return jsonb_build_object('allowed',false,'reason','Iespējams dublikāts ar cita avota pasākumu; jāpārskata adminā.');
  end if;

  if v_event.attendance_mode='online' then
    return jsonb_build_object('allowed',true,'reason','Tiešsaistes pasākumam fiziska lokācija nav obligāta.');
  end if;

  select * into v_location from public.event_locations where event_id=p_event_id;
  if v_location.event_id is null then
    return jsonb_build_object('allowed',false,'reason','Nav norises vietas ieraksta.');
  end if;

  -- The map point and the country agree (round 4.1).
  if v_location.map_point is not null
     and not meets_private.point_matches_country(
       v_location.country_code,
       extensions.st_y(v_location.map_point::extensions.geometry),
       extensions.st_x(v_location.map_point::extensions.geometry)) then
    return jsonb_build_object('allowed',false,
      'reason','Kartes punkts ir citā valstī nekā pasākums ('||coalesce(nullif(upper(v_location.country_code),''),'LV')||'); jāpārbauda vieta vai valsts.',
      'location_quality',v_location.location_quality);
  end if;

  if v_location.location_quality='verified_exact'
     and v_location.venue_point is not null
     and v_location.verified_at is not null then
    return jsonb_build_object('allowed',true,'reason','Precīza lokācija verificēta.');
  end if;

  if v_location.location_quality='source_exact'
     and v_location.venue_point is not null
     and exists (select 1 from meets_private.location_auto_places p
                  where p.id=v_location.location_auto_place_id and p.active
                    and p.method in ('address_register','culture_institution')) then
    return jsonb_build_object('allowed',true,'reason','Precīza adrese no oficiāla reģistra.');
  end if;

  return jsonb_build_object(
    'allowed',false,
    'reason',case coalesce(v_location.location_quality,'missing_point')
      when 'fallback_center' then 'Izmantots centra aizvietojuma punkts.'
      when 'venue_area' then 'Norises vieta ir tikai aptuvena.'
      when 'venue_unverified' then 'Norises vietas punkts nav verificēts.'
      when 'source_exact' then 'Avotā ir precīza vieta, bet nav admin verifikācijas.'
      when 'missing_point' then 'Nav precīza kartes punkta.'
      else 'Lokācija nav precīzi verificēta.'
    end,
    'location_quality',v_location.location_quality
  );
end
$function$;
