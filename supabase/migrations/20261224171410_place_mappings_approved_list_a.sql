-- Places approved by the owner (24.12.2026.), list A of
-- claude/vietas_apstiprinasanai_2026-12-24.md: 66 places (one more spelling, Brenguļu Sporta centrā
-- “Kaimiņi”, has the same normalized name). Points are from the State Address Register, the culture
-- institutions list (kulturasdati.lv) or OpenStreetMap; two are places already approved under another name.
-- Each is saved as a reusable place mapping, exactly as the admin button "Apstiprināt" does (same steps
-- as 20261127183031_place_mappings_from_suggestions.sql): every location with the same normalized name,
-- municipality and country gets the point and is verified, and verified imports are published.
-- The place is found by its name and municipality, not by an event id.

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
      ('Madonas novada kultūras centrs','Madonas novads','LV','Raiņa iela 12, Madona, Madonas nov., LV-4801',56.8536410,26.2171950),
      ('KNSS halle','Kuldīgas novads','LV','Kuldīgas sporta halle, Gravas iela, Kuldīga, Kuldīgas nov., LV-3301',56.9742402,21.9573834),
      ('Vangažu pilsētas bibliotēka','Ropažu novads','LV','Meža iela 1, Vangaži, Ropažu nov., LV-2136',57.0908410,24.5485640),
      ('Sv. Trīsvienības katedrāle','Liepājas valstspilsēta','LV','Lielā iela 9, Liepāja, LV-3401',56.5098260,21.0134010),
      ('Māriņkalna bibliotēka','Alūksnes novads','LV','Māriņkalns, Ziemera pag., Alūksnes nov., LV-4332',57.4911573,26.9765657),
      ('Alūksnes Sporta centrs','Alūksnes novads','LV','Jāņkalna iela 17A, Alūksne, Alūksnes nov., LV-4301',57.4229380,27.0417830),
      ('Ķekavas vidusskolas sporta komplekss','Ķekavas novads',null::text,'Gaismas iela 9, Ķekava, Ķekavas nov., LV-2123',56.8267180,24.2303190),
      ('Olaines Jauniešu centrā “Popkorns”','Olaines novads','LV','Veselības iela 7, Olaine, Olaines nov., LV-2114',56.7852650,23.9331700),
      ('Olaines Jauniešu centrs "Popkorns"','Olaines novads','LV','Veselības iela 7, Olaine, Olaines nov., LV-2114',56.7852650,23.9331700),
      ('Kultūras nams "Wiktorija"','Liepājas valstspilsēta','LV','Graudu iela 36/38, Liepāja, LV-3401',56.5098870,21.0066220),
      ('Alsviķu bibliotēka','Alūksnes novads','LV','Alsviķi, Alsviķu pag., Alūksnes nov., LV-4333',57.4438405,26.9380130),
      ('Valmieras Olimpiskā centra KIA ledus hallē','Valmieras novads','LV','Čempionu iela 2, Valmiera, Valmieras nov., LV-4201',57.5280410,25.3879900),
      ('Restorāns "Pastnieka māja"','Liepājas valstspilsēta','LV','Friča Brīvzemnieka iela 53, Liepāja, LV-3401',56.5075300,21.0083610),
      ('Variešu Tautas nams','Jēkabpils novads','LV','"Variešu kultūras nams", Varieši, Variešu pag., Jēkabpils nov., LV-5236',56.5662800,25.9685100),
      ('Zosēnu Kultūras nams','Cēsu novads','LV','Annas iela 4, Melnbārži, Zosēnu pag., Cēsu nov., LV-4133',57.1652750,25.8449700),
      ('Birzuļu Tautas nams','Smiltenes novads','LV','"Birzuļu tautas nams", Mēri, Bilskas pag., Smiltenes nov., LV-4706',57.4441549,26.0897480),
      ('Rencēnu pagasta 2. bibliotēkā (Lizdēnos)','Valmieras novads','LV','"Kantoris", Lizdēni, Rencēnu pag., Valmieras nov., LV-4232',57.6901300,25.4219900),
      ('DUNA koncertzāle','Kuldīgas novads','LV','Kaļķu iela 16, Kuldīga, Kuldīgas nov., LV-3301',56.9720240,21.9698350),
      ('Valmieras katoļu baznīcā','Valmieras novads','LV','Stacijas iela 20, Valmiera, Valmieras nov., LV-4201',57.5293060,25.4309040),
      ('Lazdonas baznīca','Madonas novads','LV','Oskara Kalpaka iela 21, Madona, Madonas nov., LV-4801',56.8392650,26.2438870),
      ('Bērzaunes evaņģēliski luteriskā baznīca','Madonas novads','LV','Bērzaune, Bērzaunes pag., Madonas nov., LV-4853',56.8055765,26.0305091),
      ('Mārcienas kultūras nams','Madonas novads','LV','Meža iela 20, Mārciena, Mārcienas pag., Madonas nov., LV-4852',56.7645760,26.0970320),
      ('Kolberģa tautas nams','Alūksnes novads','LV','"Dālderi", Kolberģis, Jaunalūksnes pag., Alūksnes nov., LV-4350',57.4389200,27.1150100),
      ('Kolberģa tautas nama foajē','Alūksnes novads','LV','"Dālderi", Kolberģis, Jaunalūksnes pag., Alūksnes nov., LV-4350',57.4389200,27.1150100),
      ('Livonijas ordeņa pils','Ventspils valstspilsēta','LV','Jāņa iela 17, Ventspils, LV-3601',57.3961580,21.5586970),
      ('Piksāru baznīcā','Valmieras novads','LV','"Piksāru baznīca", Naukšēnu pag., Valmieras nov., LV-4244',57.8936465,25.5933831),
      ('Raunas bibliotēka','Smiltenes novads','LV','Rīgas iela 2, Rauna, Raunas pag., Smiltenes nov., LV-4131',57.3310930,25.6091480),
      ('Apes bibliotēka','Smiltenes novads','LV','Skolas iela 4, Ape, Smiltenes nov., LV-4337',57.5381900,26.6941500),
      ('Palsmanes bibliotēka','Smiltenes novads','LV','"Kultūras nams", Palsmane, Palsmanes pag., Smiltenes nov., LV-4724',57.3900500,26.1831000),
      ('Vidagas bibliotēka','Smiltenes novads','LV','"Sikšņu skola", Vidaga, Virešu pag., Smiltenes nov., LV-4355',57.4221500,26.3616500),
      ('Vīpes amatniecības centrs "Māzers"','Jēkabpils novads','LV','"Vālodzīte", Vīpe, Vīpes pag., Jēkabpils nov., LV-5238',56.4670500,26.0929500),
      ('Kuldīgas Sv. Annas evaņģēliski luteriskā baznīca','Kuldīgas novads','LV','Dzirnavu iela 14, Kuldīga, Kuldīgas nov., LV-3301',56.9659360,21.9671790),
      ('Kaķenieku Tautas nams','Dobeles novads','LV','Skolas iela 2, Kaķenieki, Annenieku pag., Dobeles nov., LV-3718',56.6678480,23.0370360),
      ('KNSS manēža','Kuldīgas novads','LV','Dzirnavu iela 13, Kuldīga, Kuldīgas nov., LV-3301',56.9655850,21.9648630),
      ('Valkas Lugažu evanģēliski luteriskā baznīca','Valkas novads','LV','Rīgas iela 17, Valka, Valkas nov., LV-4701',57.7738720,26.0195490),
      ('Piena muiža Berghof','Kuldīgas novads','LV','Piena muiža, Rudbāržu pag., Kuldīgas nov., LV-3325',56.6903522,21.8905283),
      ('Folkloras centrs "Namīns"','Liepājas valstspilsēta','LV','Bāriņu iela 32, Liepāja, LV-3401',56.5059300,21.0153640),
      ('Māriņkalna tautas nams','Alūksnes novads','LV','"Līksmes", Māriņkalns, Ziemera pag., Alūksnes nov., LV-4332',57.4880079,26.9781086),
      ('Briģu Kultūras nams','Ludzas novads','LV','"Tautas nams", Brigi, Briģu pag., Ludzas nov., LV-5707',56.4222669,28.0566050),
      ('Bunkas kultūras namā, Bunka','Dienvidkurzemes novads','LV','"Bunkas kultūras nams", Bunka, Bunkas pag., Dienvidkurzemes nov., LV-3446',56.4990389,21.5014430),
      ('Alūksnes Jaunā pils','Alūksnes novads','LV','Pils iela 74, Alūksne, Alūksnes nov., LV-4301',57.4228220,27.0545580),
      ('Tautas nams "Kalnagravas"','Madonas novads','LV','"Kalnagravas 1", Biksēre, Sarkaņu pag., Madonas nov., LV-4870',56.9250277,26.2922943),
      ('Laukums pie Maltas pagasta kultūras nama','Rēzeknes novads','LV','1. maija iela 80, Malta, Maltas pag., Rēzeknes nov., LV-4630',56.3478620,27.1669660),
      ('Kuldīgas Rātslaukums','Kuldīgas novads','LV','Rātslaukums, Kuldīga, Kuldīgas nov., LV-3301',56.9678997,21.9707593),
      ('Saieta laukums','Madonas novads','LV','Saieta laukums, Madona, Madonas nov., LV-4801',56.8541951,26.2203782),
      ('Vecpilsētas laukums','Jēkabpils novads','LV','Vecpilsētas laukums, Jēkabpils, Jēkabpils nov., LV-5201',56.4974486,25.8667640),
      ('LOC Stadions "Daugava"','Liepājas valstspilsēta','LV','Stadions "Daugava", Liepāja',56.5029520,20.9954240),
      ('Trikātas pagasta bibliotēkā','Valmieras novads','LV','Nākotnes iela 3, Trikāta, Trikātas pag., Valmieras nov., LV-4731',57.5442340,25.7097360),
      ('pie Mazsalacas Kultūras centra','Valmieras novads','LV','Rūjienas iela 1, Mazsalaca, Valmieras nov., LV-4215',57.8606640,25.0557590),
      ('Kocēnu pagasta bibliotēkā','Valmieras novads','LV','Alejas iela 4, Kocēni, Kocēnu pag., Valmieras nov., LV-4220',57.5219990,25.3350620),
      ('Viktora Ķirpa Ates muzejs “Vidzemes lauku sēta”','Alūksnes novads','LV','"Atte", Annas pag., Alūksnes nov., LV-4341',57.3183200,26.9275100),
      ('Līgatnes pilsētas bibliotēka','Cēsu novads','LV','Spriņģu iela 4, Līgatne, Cēsu nov., LV-4110',57.2325560,25.0428960),
      ('Jaunjelgava, Jaunjelgavas Svētā Krusta Romas katoļu baznīca','Aizkraukles novads','LV','Lāčplēša iela 4, Jaunjelgava, Aizkraukles nov., LV-5134',56.6175850,25.0802490),
      ('Jaunlaicenes bibliotēka','Alūksnes novads','LV','"Lazdiņas", Jaunlaicene, Jaunlaicenes pag., Alūksnes nov., LV-4336',57.5264400,26.8705600),
      ('SKIIM centra “Dailes” izstāžu telpa','Alūksnes novads','LV','"Dailes", Jaunzemi, Ilzenes pag., Alūksnes nov., LV-4344',57.3718400,26.6784800),
      ('Murmastienes bibliotēka','Madonas novads','LV','Jaunatnes iela 14, Murmastiene, Murmastienes pag., Madonas nov., LV-4835',56.6676990,26.5559300),
      ('Varakļānu kultūras centrs','Madonas novads','LV','1. maija laukums 4, Varakļāni, Madonas nov., LV-4838',56.6099070,26.7493360),
      ('Nirzas Kultūras nams','Ludzas novads','LV','"Pašvaldība", Nirza, Nirzas pag., Ludzas nov., LV-5729',56.4064700,27.9307000),
      ('Murmastienes kultūras nams','Madonas novads','LV','Jaunatnes iela 14, Murmastiene, Murmastienes pag., Madonas nov., LV-4835',56.6676990,26.5559300),
      ('Kalna Tautas nams','Jēkabpils novads','LV','"Zītari", Dubulti, Kalna pag., Jēkabpils nov., LV-5220',56.3064400,25.7705800),
      ('Antūžu Tautas nams','Jēkabpils novads','LV','"Antūžu kultūras nams", Antūži, Variešu pag., Jēkabpils nov., LV-5209',56.6175600,25.9512400),
      ('Brenguļu Sporta centrā "Kaimiņi"','Valmieras novads','LV','"Kaimiņi", Brenguļi, Brenguļu pag., Valmieras nov., LV-4245',57.5461700,25.5462100),
      ('Gārsenes Tautas nams','Jēkabpils novads','LV','"Akācijas", Gārsene, Gārsenes pag., Jēkabpils nov., LV-5218',56.1025300,25.8090200),
      ('SKIIM centrs “Dailes”','Alūksnes novads','LV','"Dailes", Jaunzemi, Ilzenes pag., Alūksnes nov., LV-4344',57.3718400,26.6784800),
      ('Jaunlaicenes pagasta kultūrtelpa “Lazdiņas”','Alūksnes novads','LV','"Lazdiņas", Jaunlaicene, Jaunlaicenes pag., Alūksnes nov., LV-4336',57.5264400,26.8705600),
      ('Ilzenes bibliotēka','Alūksnes novads','LV','"Dailes", Jaunzemi, Ilzenes pag., Alūksnes nov., LV-4344',57.3718400,26.6784800)
    ) as t(venue_name, municipality, country_code, address_text, latitude, longitude)
  loop
    select l.* into v_location
      from public.event_locations l
      join public.events e on e.id = l.event_id
      join public.municipalities m on m.id = coalesce(l.municipality_id, l.source_municipality_id)
     where l.venue_name = r.venue_name
       and m.name = r.municipality
       and l.country_code is not distinct from r.country_code
       and e.status = 'pending_review'
     order by e.date_from, e.id
     limit 1;
    if v_location.event_id is null then
      raise notice 'skipped %: no waiting event', r.venue_name;
      continue;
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
