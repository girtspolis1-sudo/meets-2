-- Ten places in Lithuania and Estonia approved by the owner: the waiting events of Fienta, handball.lv and the
-- women's Baltic basketball league (claude/vietas_lt_ee_2026-12-25.md). Points: the Estonian address register
-- (In-ADS), a place already approved at the same address, or OpenStreetMap. Same steps as
-- 20261225044946_place_mappings_south_estonia.sql: each is saved as a reusable place mapping, as the admin button
-- "Apstiprināt" does, and verified imports are published. A place is found by its name in the source; the name
-- shown may differ. Left out: a club in Valga that our simplified border puts on the Latvian side, an 18+ event,
-- a hike that starts elsewhere, a hall in Trakai with two possible addresses, the conference centre of Vilnius airport.

do $migration$
declare
  r record;
  v_location public.event_locations%rowtype;
  v_alias_text text;
  v_original_address text;
  v_alias_normalized text;
  v_municipality_id bigint;
  v_country_code text;
  v_mapping_id uuid;
  v_updated integer;
  v_places integer := 0;
  v_total integer := 0;
  v_published integer;
begin
  for r in
    select * from (values
      ('Socialofas','Socialofas','Kražių g. 25, 01108 Vilnius, Lietuva','LT',54.6912423,25.2694701),
      ('Convivia','Convivia','Kražių g. 25, 01108 Vilnius, Lietuva','LT',54.6912423,25.2694701),
      ('Solo Society Hybrid Hotel Vilnius','Solo Society Hybrid Hotel Vilnius','Šv. Stepono g. 33, 01312 Vilnius, Lietuva','LT',54.6702542,25.2782667),
      ('Radisson Hotel Kaunas','Radisson Hotel Kaunas','K. Donelaičio g. 27, 44240 Kaunas, Lietuva','LT',54.8984714,23.9197076),
      ('The.Bookest.World','The.Bookest.World','Užupio g. 13, 01202 Vilnius, Lietuva','LT',54.6804547,25.2964590),
      ('Kitas Kampas. Kavinė > Baras','Kitas Kampas. Kavinė > Baras','Malūnų g. 4, 01200 Vilnius, Lietuva','LT',54.6806607,25.2949655),
      ('Vilniaus rotušė','Vilniaus rotušė','Didžioji g. 31, 01128 Vilnius, Lietuva','LT',54.6780946,25.2868959),
      ('Mykolas Romeris University','Mykolo Romerio universitetas','Ateities g. 20, 08303 Vilnius, Lietuva','LT',54.7342021,25.2588288),
      ('Tapa Valla Spordikeskus','Tapa Valla Spordikeskus','Pargi tn 12, 45106 Tapa, Lääne-Viru maakond, Igaunija','EE',59.2631840,25.9565220),
      ('Taltech gym','TalTech Spordihoone','Männiliiva 7, 11614 Tallinn, Igaunija','EE',59.3935980,24.6782260)
    ) as t(source_name, venue_name, address_text, country_code, latitude, longitude)
  loop
    select l.* into v_location
      from public.event_locations l
      join public.events e on e.id = l.event_id
     where l.venue_name = r.source_name
       and l.country_code = r.country_code
       and coalesce(l.municipality_id, l.source_municipality_id) is null
       and e.status = 'pending_review'
     order by e.date_from, e.id
     limit 1;
    if v_location.event_id is null then
      raise notice 'skipped %: no waiting event', r.source_name;
      continue;
    end if;
    -- The point must be in the event's country (20261224192155_point_country_guard.sql).
    if not meets_private.point_matches_country(r.country_code, r.latitude, r.longitude) then
      raise exception 'Point of % is not in its country', r.source_name;
    end if;
    v_places := v_places + 1;

    v_alias_text := trim(v_location.venue_name);
    v_original_address := nullif(trim(v_location.address_raw),'');
    v_alias_normalized := meets_private.normalize_location_alias(v_alias_text);
    v_municipality_id := coalesce(v_location.municipality_id, v_location.source_municipality_id);
    v_country_code := v_location.country_code;
    v_mapping_id := null;

    select id into v_mapping_id
    from meets_private.location_alias_mappings
    where alias_normalized = v_alias_normalized
      and municipality_id is not distinct from v_municipality_id
      and country_code is not distinct from v_country_code
    limit 1;

    if v_mapping_id is null then
      insert into meets_private.location_alias_mappings(
        alias_text, original_address_text, alias_normalized,
        municipality_id, country_code,
        canonical_venue_name, canonical_address_text,
        latitude, longitude, source_event_id,
        active, created_by, updated_by, deactivated_at
      )
      values (
        v_alias_text, v_original_address, v_alias_normalized,
        v_municipality_id, v_country_code,
        r.venue_name, r.address_text,
        r.latitude, r.longitude, v_location.event_id,
        true, 'admin', 'admin', null
      )
      returning id into v_mapping_id;
    else
      update meets_private.location_alias_mappings
      set alias_text = v_alias_text,
          original_address_text = coalesce(original_address_text, v_original_address),
          canonical_venue_name = r.venue_name,
          canonical_address_text = r.address_text,
          latitude = r.latitude,
          longitude = r.longitude,
          source_event_id = v_location.event_id,
          active = true,
          updated_by = 'admin',
          deactivated_at = null,
          updated_at = now()
      where id = v_mapping_id;
    end if;

    update public.event_locations l
    set venue_name = r.venue_name,
        address_raw = r.address_text,
        address_normalized = r.address_text,
        venue_point = extensions.st_setsrid(extensions.st_makepoint(r.longitude, r.latitude), 4326)::extensions.geography,
        fallback_point = null,
        alternative_address = null,
        location_precision = 'venue',
        location_basis = 'saved admin mapping',
        location_source = 'admin mapping:' || v_mapping_id::text,
        verified_at = now(),
        location_note = 'Lokācija apstiprināta ar atkārtoti izmantojamu admin mappingu.',
        location_quality = 'verified_exact',
        location_review_reason = null,
        geocode_query = null,
        geocode_candidates = '[]'::jsonb,
        geocode_suggested_at = null
    where meets_private.normalize_location_alias(coalesce(nullif(trim(l.venue_name),''), nullif(trim(l.address_raw),''))) = v_alias_normalized
      and coalesce(l.municipality_id, l.source_municipality_id) is not distinct from v_municipality_id
      and l.country_code is not distinct from v_country_code;
    get diagnostics v_updated = row_count;
    v_total := v_total + v_updated;

    update meets_private.location_alias_mappings
    set apply_count = apply_count + v_updated,
        last_applied_at = case when v_updated > 0 then now() else last_applied_at end,
        updated_at = now()
    where id = v_mapping_id;
  end loop;

  v_published := meets_private.auto_publish_verified_imports();
  raise notice 'places: %, locations updated: %, events published: %', v_places, v_total, v_published;
end
$migration$;
