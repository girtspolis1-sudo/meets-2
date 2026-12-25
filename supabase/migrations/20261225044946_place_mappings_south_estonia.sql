-- Places in south Estonia approved by the owner (25.12.2026.): 64 places of the waiting Fienta events
-- (claude/vietas_dienvidigaunija_2026-12-25.md). Points are from the address register of the Estonian Land
-- and Spatial Development Board (In-ADS), places already approved at the same address, or OpenStreetMap.
-- Each is saved as a reusable place mapping, exactly as the admin button "Apstiprināt" does (same steps as
-- 20261224171410_place_mappings_approved_list_a.sql): every Estonian location with the same normalized name
-- gets the point and is verified, and verified imports are published. The place is found by its name, not by
-- an event id. Left out: a cancelled event, a hike that starts elsewhere, an 18+ event with explicit text, a
-- place without a full address and a club in Valga that our simplified border puts on the Latvian side.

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
      ('Tartu Mänguasjamuuseumi Teatri Kodu','Lutsu tänav 2, 51006 Tartu, Tartu maakond, Igaunija',58.3819870,26.7173210),
      ('MUHK (Maaelu Uudishimukeskus)','Muuseumi tänav 2, 61714 Ülenurme, Tartu maakond, Igaunija',58.3179070,26.7241680),
      ('Hestia Hotel Strand','A. H. Tammsaare puiestee 35, 80010 Pärnu, Pärnu maakond, Igaunija',58.3733140,24.5209320),
      ('Mind & Motion - Sinu Heaolu Stuudio.','Kastani tänav 42, 50410 Tartu, Tartu maakond, Igaunija',58.3708180,26.7160490),
      ('Tõrva Raamatukogu','Puiestee tänav 1, 68606 Tõrva, Valga maakond, Igaunija',58.0077100,25.9276150),
      ('Padelstar Pärnu Keskus','Haapsalu maantee 43, 88317 Pärnu, Pärnu maakond, Igaunija',58.3955880,24.4580720),
      ('Ilmaveere Restoran','Kooli tänav 2, 65301 Obinitsa, Võru maakond, Igaunija',57.8115630,27.4476680),
      ('TEAkadeemia Väestuudio (II korrus), sissepääs sisehoovist','Suur kaar 53, 50107 Tartu, Tartu maakond, Igaunija',58.3624420,26.7051270),
      ('Kilingi-Nõmme Klubi','Pärnu tänav 73, 86305 Kilingi-Nõmme, Pärnu maakond, Igaunija',58.1495720,24.9642940),
      ('Vanemuise kontserdimaja','Vanemuise tänav 6, 51003 Tartu, Tartu maakond, Igaunija',58.3762730,26.7240300),
      ('Lääneranna valla Lihula Keskraamatukogu','Tallinna maantee 25, 90303 Lihula, Pärnu maakond, Igaunija',58.6872890,23.8345620),
      ('Algallika külalistemaja/guesthouse','Mäe, Rooglaiu küla, Lääneranna vald, 90115 Pärnu maakond, Igaunija',58.6851310,23.4998340),
      ('Tartu Ülikooli Pärnu kolledži raamatukogus','Ringi tänav 35, 80012 Pärnu, Pärnu maakond, Igaunija',58.3850058,24.4886470),
      ('Tartu Ülikooli Pärnu kolledž, ruum 113','Ringi tänav 35, 80012 Pärnu, Pärnu maakond, Igaunija',58.3850058,24.4886470),
      ('Tartu Ülikooli Pärnu kolledž, ruum 111','Ringi tänav 35, 80012 Pärnu, Pärnu maakond, Igaunija',58.3850058,24.4886470),
      ('Eesti Rahva Muuseumi teatrisaal (B-sissepääs)','Muuseumi tee 2, 60532 Tartu, Tartu maakond, Igaunija',58.3955408,26.7426912),
      ('Raketibaas R-12','Vilaski kartulihoidla, Tinu küla, Valga vald, 68306 Valga maakond, Igaunija',57.8244320,26.2030100),
      ('Lotes zemes','Linnaku, Reiu küla, Häädemeeste vald, 86508 Pärnu maakond, Igaunija',58.3017480,24.5900280),
      ('Kolga-Jaani Kultuurimaja','Viljandi maantee 2, 70301 Kolga-Jaani, Viljandi maakond, Igaunija',58.5337720,25.9439750),
      ('Pärnu Kuursaal','Mere puiestee 22, 80012 Pärnu, Pärnu maakond, Igaunija',58.3766206,24.4937073),
      ('Katariina kirik Eesti Evangeelse Luteriusu Kirik','Jüri tänav 9, 65608 Võru, Võru maakond, Igaunija',57.8485330,26.9951000),
      ('Viljandi Joogakeskus','Pikk tn 2c, 71003 Viljandi, Viljandi maakond, Igaunija',58.3627300,25.5966330),
      ('St. John Church, Tartu','Jaani tänav 5, 51007 Tartu, Tartu maakond, Igaunija',58.3826563,26.7200493),
      ('Hundistuudio keraamika','Väike-Veski tänav 11, 80013 Pärnu, Pärnu maakond, Igaunija',58.3830900,24.5212140),
      ('Samelin AS','Kastani tänav 48, 50410 Tartu, Tartu maakond, Igaunija',58.3697140,26.7168360),
      ('Antonius Boutique Hotel','Ülikooli tänav 15, 51003 Tartu, Tartu maakond, Igaunija',58.3811160,26.7206930),
      ('Valma külamaja/ infopunkt','Külamaja, Valma küla, Viljandi vald, 70121 Viljandi maakond, Igaunija',58.3706160,25.9572140),
      ('Lihuniku äri','Ülikooli tänav 2a, 51003 Tartu, Tartu maakond, Igaunija',58.3775940,26.7240470),
      ('Tartu Koidu Keskus NGO','Koidu tänav 13, 50108 Tartu, Tartu maakond, Igaunija',58.3712830,26.7237300),
      ('Viiratsi Kogukonnamaja','Sakala tänav 3, 70101 Viiratsi, Viljandi maakond, Igaunija',58.3586740,25.6381780),
      ('Rõuge Raamatukogu','Metsa tänav 1, 66201 Rõuge, Võru maakond, Igaunija',57.7322780,26.9276100),
      ('Raadi Lasteaed Ripsik','Mõisatamme tänav 30, 60534 Raadi, Tartu maakond, Igaunija',58.4027230,26.7393620),
      ('Tartu Oskar Lutsu nimeline Linnaraamatukogu 1. korrus Lutsu tuba','Kompanii tänav 3, 51004 Tartu, Tartu maakond, Igaunija',58.3811580,26.7237750),
      ('Rogosi mõis','Tammiku tee 13, 65102 Ruusmäe, Võru maakond, Igaunija',57.6358719,27.0874304),
      ('FitLife Tartu spordiklubi, Eedeni keskuse II korrus','Kalda tee 1c, 50703 Tartu, Tartu maakond, Igaunija',58.3731282,26.7512250),
      ('Chingly Stuudio | Pilatese- ja joogastuudio Tartus','Turu tänav 34, 51014 Tartu, Tartu maakond, Igaunija',58.3582060,26.7418850),
      ('Loovettevõtluskeskus CAMP','Posti tänav 1, 71004 Viljandi, Viljandi maakond, Igaunija',58.3657522,25.5944880),
      ('Apollo Kino Viljandi','Tallinna tänav 22, 71001 Viljandi, Viljandi maakond, Igaunija',58.3675840,25.5984080),
      ('Tartu Forseliuse Kool koolitusklass','Tähe tänav 103, 50107 Tartu, Tartu maakond, Igaunija',58.3599760,26.7297460),
      ('Laeva Spordihoone','Aeru tee 3, 60608 Laeva, Tartu maakond, Igaunija',58.4864680,26.3785480),
      ('Vasula Mõisatall - Peomaja','Lähte tee 4, 60535 Vasula, Tartu maakond, Igaunija',58.4714380,26.7288210),
      ('5 KEHA koolitusstuudio','Lutsu tänav 5, 51006 Tartu, Tartu maakond, Igaunija',58.3822970,26.7188160),
      ('Pärnumaa Arenduskeskus','Ringi tänav 35, 80012 Pärnu, Pärnu maakond, Igaunija',58.3850058,24.4886470),
      ('YFU Eesti MTÜ','Ülikooli 12, III korrus, 51003 Tartu, Tartu maakond, Igaunija',58.3792630,26.7220550),
      ('Elva Kultuurikeskus','Kesk tänav 30, 61507 Elva, Tartu maakond, Igaunija',58.2236040,26.4165910),
      ('Luunja Kultuuri- ja Vabaajakeskus','Aedniku tänav 2, 62222 Luunja, Tartu maakond, Igaunija',58.3554230,26.8815870),
      ('Kuldne Pintsel OÜ','Kompanii tänav 10, 51007 Tartu, Tartu maakond, Igaunija',58.3819800,26.7227270),
      ('Eesti Maaülikooli Spordiklubi','F. R. Kreutzwaldi tänav 3, 51006 Tartu, Tartu maakond, Igaunija',58.3891100,26.6954370),
      ('Tartu Loomemajanduskeskus','Kalevi tänav 15, 51010 Tartu, Tartu maakond, Igaunija',58.3746050,26.7289470),
      ('Gastro Studio','Spektri 1, 50411 Tartu, Tartu maakond, Igaunija',58.3551840,26.6811830),
      ('Sangaste Kultuurimaja','Sangaste-Tõlliste 72, 67013 Sangaste, Valga maakond, Igaunija',57.9258840,26.3324930),
      ('Tartu Ülikooli Pärnu kolledž, ruum 252 (Karju kajut)','Ringi tänav 35, 80012 Pärnu, Pärnu maakond, Igaunija',58.3850058,24.4886470),
      ('Mustla Rahvamaja','Posti tänav 52, Mustla, 69701 Viljandi maakond, Igaunija',58.2348980,25.8642970),
      ('V SPA','Riia tänav 2, 51004 Tartu, Tartu maakond, Igaunija',58.3769870,26.7289100),
      ('Vändra Kultuurimaja','Pärnu-Paide maantee 2, 87701 Vändra, Pärnu maakond, Igaunija',58.6526150,25.0298220),
      ('Sündmuskeskus ZAAL, Tartu','Aardla 25E, 50110 Tartu, Tartu maakond, Igaunija',58.3568079,26.7167851),
      ('Köögiakadeemia','Kastani tänav 42, 50410 Tartu, Tartu maakond, Igaunija',58.3708180,26.7160490),
      ('Tartu Ülikooli Raamatukogu','Wilhelm Struve 1, 50091 Tartu, Tartu maakond, Igaunija',58.3768194,26.7208922),
      ('Klubi Neli','Vallikraavi tänav 4, 51003 Tartu, Tartu maakond, Igaunija',58.3780050,26.7228990),
      ('Suure-Jaani Kultuurimaja','Ilmatari tänav 9, 71503 Suure-Jaani, Viljandi maakond, Igaunija',58.5351130,25.4725020),
      ('Valga Kultuurikeskus','Kesk tänav 1, 68203 Valga, Valga maakond, Igaunija',57.7768200,26.0349170),
      ('Tartu Descartes''i Kool','Anne tänav 65, 50703 Tartu, Tartu maakond, Igaunija',58.3757540,26.7574150),
      ('Uue-Antsla Rahvamaja','Rahvamaja, Uue-Antsla küla, Antsla vald, 66509 Võru maakond, Igaunija',57.8791760,26.5480950),
      ('Rahvusteater Vanemuine','Vanemuise tänav 6, 51003 Tartu, Tartu maakond, Igaunija',58.3762730,26.7240300)
    ) as t(venue_name, address_text, latitude, longitude)
  loop
    select l.* into v_location
      from public.event_locations l
      join public.events e on e.id = l.event_id
     where l.venue_name = r.venue_name
       and l.country_code = 'EE'
       and coalesce(l.municipality_id, l.source_municipality_id) is null
       and e.status = 'pending_review'
     order by e.date_from, e.id
     limit 1;
    if v_location.event_id is null then
      raise notice 'skipped %: no waiting event', r.venue_name;
      continue;
    end if;
    -- The point must be in the event's country (20261224192155_point_country_guard.sql).
    if not meets_private.point_matches_country('EE', r.latitude, r.longitude) then
      raise exception 'Point of % is not in Estonia', r.venue_name;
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
