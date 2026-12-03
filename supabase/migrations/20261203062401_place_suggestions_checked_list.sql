-- Address suggestions from the checked list of unpublished places
-- (MEETS_nepublicetas_vietas_OSM_2026-12-02.xlsx), for the admin to approve in
-- Admin → Vietas. Nothing here verifies or publishes an event: each place still
-- needs "Apstiprināt" (one by one or in bulk).
--
-- 1. Exact points from the State Address Register: street, number and town of the
--    checked address all match one register address.
-- 2. Points checked by hand in the list (its GPS column) for places without a
--    street address.
-- 3. The OpenStreetMap search runs again for the rest, with the address from the
--    list. A search text kept on the queue row (search_text) now wins over the
--    query built from the venue name, and Estonian and Lithuanian places are
--    searched by their street address (the venue name alone found few of them).
--
-- Places stored in steps 1 and 2 keep their search text on the queue row, so the
-- hourly enqueue does not send them to OpenStreetMap again over the checked point.

alter table meets_private.place_search_queue add column if not exists search_text text;
comment on column meets_private.place_search_queue.search_text is
  'Search text from a checked list or the admin. When set, it is the query, instead of the one built from the venue name.';

create or replace function meets_private.place_search_enqueue()
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_count integer;
begin
  with places as (
    select l.venue_name,mode() within group (order by l.municipality_id) municipality_id,count(*) n,
           max(nullif(btrim(l.address_raw),'')) filter (where l.address_raw is distinct from l.venue_name) address_text,
           max(l.country_code) country_code
      from public.events e
      join public.event_locations l on l.event_id=e.id
     where e.status in ('pending_review','published')
       and coalesce(e.date_to,e.date_from)>=(now() at time zone 'Europe/Riga')::date
       and coalesce(e.attendance_mode,'')<>'online'
       and l.verified_at is null
       and l.location_auto_place_id is null
       and coalesce(l.location_quality,'')<>'verified_exact'
       and length(btrim(coalesce(l.venue_name,'')))>=3
     group by l.venue_name
  )
  insert into meets_private.place_search_queue as q(venue_name,municipality_id,query,event_count,address_text)
  select p.venue_name,p.municipality_id,
         -- Estonian and Lithuanian places: their street address finds them, the name rarely does.
         case when p.country_code in ('EE','LT') and p.address_text ~ '[0-9]'
              then left(p.address_text,250)
              else meets_private.place_search_query(p.venue_name,m.name) end,
         p.n,p.address_text
    from places p left join public.municipalities m on m.id=p.municipality_id
  on conflict(venue_name) do update
     set event_count=excluded.event_count,
         address_text=excluded.address_text,
         municipality_id=excluded.municipality_id,
         -- A checked search text stays; otherwise the query follows the venue name.
         query=coalesce(q.search_text,excluded.query),
         -- A place whose search text changed (e.g. its municipality became known) is searched again.
         state=case when q.query<>coalesce(q.search_text,excluded.query) and q.state in ('done','failed') then 'queued' else q.state end,
         attempts=case when q.query<>coalesce(q.search_text,excluded.query) and q.state in ('done','failed') then 0 else q.attempts end,
         known_checked_at=case when q.query<>coalesce(q.search_text,excluded.query) and q.state in ('done','failed') then null else q.known_checked_at end;
  get diagnostics v_count=row_count;

  -- Events imported after their place was searched get the same suggestions.
  update public.event_locations l
     set geocode_query=left(q.query,300),geocode_candidates=q.candidates,geocode_suggested_at=q.finished_at
    from meets_private.place_search_queue q
   where q.state='done' and l.venue_name=q.venue_name and l.verified_at is null and l.geocode_suggested_at is null
     and l.location_auto_place_id is null;
  return v_count;
end
$function$;

do $migration$
declare
  r record;
  v_cand jsonb;
  v_query text;
  v_municipality bigint;
  v_events integer;
  v_register integer := 0;
  v_checked integer := 0;
  v_search integer := 0;
begin
  -- 1. State Address Register points.
  for r in
    select * from (values
    ('Talsu Kultūras centrs',101237094::bigint,'Lielā iela 19/21, Talsi'),
    ('Umurgas pamatskolas sporta zāle',103941753::bigint,'Skolas iela 3, Umurga, Limbažu novads'),
    ('Jaunmārupes sp.zāle',103665174::bigint,'Mazcenu aleja 4A, Jaunmārupe, Mārupes novads'),
    ('Riga VS SH',104608021::bigint,'Cieceres iela 9, Rīga'),
    ('Valmieras Sv. Sīmaņa baznīcā',101039887::bigint,'Bruņinieku iela 2, Valmiera'),
    ('Balvu sākumskola',101608638::bigint,'Partizānu iela 16, Balvi'),
    ('Bērzgales pamatskolas sporta zāle',104431172::bigint,'Rītupes iela 25, Bērzgale, Rēzeknes novads'),
    ('Mazzalves pagasts, Mazzalves Saieta nams',104762991::bigint,'Liepu iela 3, Ērberģe, Mazzalves pagasts, Aizkraukles novads'),
    ('Rūjienas Kultūras centrā',102060183::bigint,'Upes iela 9, Rūjiena, Valmieras novads'),
    ('Sporta un kultūras centrā "Vidriži"',105701286::bigint,'Skolas iela 6A, Vidriži, Limbažu novads'),
    ('Talsu Sporta halle, Kārļa Mīlenbaha Iela 32a',102088242::bigint,'Kārļa Mīlenbaha iela 32A, Talsi'),
    ('Vaidavas Kultūras un amatniecības centrā',101182967::bigint,'Skolas iela 1A, Vaidava, Valmieras novads'),
    ('Valsts Robežsardzes sporta zāle, Pumpura iela 105b',101794453::bigint,'Andreja Pumpura iela 105B, Daugavpils'),
    ('Viļakas vidusskolas zāle',101613953::bigint,'Pils iela 11, Viļaka, Balvu novads'),
    ('Iecava, Iecavas sporta zāle pie pamatskolas',102317532::bigint,'Skolas iela 19, Iecava, Bauskas novads'),
    ('Kocēnu Kultūras namā',102060632::bigint,'Alejas iela 3, Kocēni, Valmieras novads'),
    ('Mežotnes pagasts, DFC "Strēlnieki"',103443778::bigint,'Parka iela 1, Strēlnieki, Mežotnes pagasts, Bauskas novads'),
    ('Ozolnieku sporta skola',105426607::bigint,'Stadiona iela 5, Ozolnieki, Jelgavas novads'),
    ('Rundēnu pagasta bibliotēka',105774928::bigint,'Latgales iela 10, Rundēni, Ludzas novads'),
    ('Tabores Sabiedriskais centrs',103504630::bigint,'Oktobra iela 2A, Tabore, Augšdaugavas novads'),
    ('Blontu Kultūras nams',105929480::bigint,'Sporta iela 1, Blonti, Ludzas novads'),
    ('Iecava, Iecavas kultūras nams',101602178::bigint,'Rīgas iela 18, Iecava, Bauskas novads'),
    ('Ikšķile, Ikšķiles Sv.Meinarda ev.lut.baznīca',102597698::bigint,'Kalēju iela 1, Ikšķile, Ogres novads'),
    ('Jūrmalas Jaunatnes iniciatīvu centrs',106922576::bigint,'Mazā Nometņu iela 1, Jūrmala'),
    ('Vaidavas pagasta bibliotēkā',101182967::bigint,'Skolas iela 1A, Vaidava, Valmieras novads'),
    ('Vecumnieku pagasts, Misas pamatskolas sporta zāle',105759546::bigint,'Saules iela 6, Misa, Vecumnieku pagasts, Bauskas novads'),
    ('Vecumnieku pagasts, Vecumnieku bibliotēka',101604077::bigint,'Rīgas iela 5, Vecumnieki, Bauskas novads'),
    ('Aiputes sporta centrs "Lejaskurzeme", Aizpute',101453322::bigint,'Ziedu iela 7, Aizpute, Dienvidkurzemes novads'),
    ('Aizputes kutūras nams, Aizpute',102199174::bigint,'Atmodas iela 16, Aizpute, Dienvidkurzemes novads'),
    ('Aizputes pagasta Saieta nams, Aizputes pagasts',101082726::bigint,'Ziedu iela 2, Rokasbirze, Aizputes pagasts, Dienvidkurzemes novads'),
    ('Aizputes pilsētas bibliotēka, Aizpute',101447817::bigint,'Atmodas iela 24, Aizpute, Dienvidkurzemes novads'),
    ('Iecava, pie Iecavas kultūras nama',101602178::bigint,'Rīgas iela 18, Iecava, Bauskas novads'),
    ('Ikšķile, Ikšķiles evaņģēliski luteriskā baznīca',102597698::bigint,'Kalēju iela 1, Ikšķile, Ogres novads'),
    ('Ikšķile, Sv.Meinarda ev.lut.baznīca',102597698::bigint,'Kalēju iela 1, Ikšķile, Ogres novads'),
    ('Jaunbērzes Tautas nams',102273060::bigint,'Ceriņu iela 2, Jaunbērze, Dobeles novads'),
    ('Jāņa Daliņa stadiona manēžā',101040367::bigint,'Jāņa Daliņa iela 6, Valmiera'),
    ('Laukumā pie Valmieras Kultūras centra',101023213::bigint,'Lāčplēša iela 2, Valmiera'),
    ('Pušmucovas Kultūras nams',106164091::bigint,'Skolas iela 4, Pušmucova, Ludzas novads'),
    ('Rīgas domes sēžu zāle, Rātslaukums 1, LV-1050',103877933::bigint,'Rātslaukums 1, Rīga'),
    ('Rūjienas vidusskolas sporta hallē',101182122::bigint,'Rīgas iela 30, Rūjiena, Valmieras novads'),
    ('Salaspils sporta hall',104979907::bigint,'Smilšu iela 1, Salaspils'),
    ('Saulkrastu sporta un ģimeņu centrs',102112002::bigint,'Smilšu iela 3, Saulkrasti'),
    ('Siguldas dzelzceļa stacijas laukums',104690064::bigint,'Ausekļa iela 6, Sigulda'),
    ('Skultes evaņģēliski luteriskā baznīca',106158432::bigint,'Strautu iela 2, Skulte, Limbažu novads'),
    ('Valmieras Pārgaujas sākumskolas sporta zālē',101025450::bigint,'Meža iela 12A, Valmiera, Valmieras novads'),
    ('Vangažu Kultūras centrs',102113744::bigint,'Gaujas iela 12, Vangaži, Ropažu novads'),
    ('Vecrīga Brewery Stargorod | Seafood boil&meat',103355078::bigint,'Republikas laukums 1, Rīga'),
    ('Vecumnieki, Vecumnieku bibliotēka',101604077::bigint,'Rīgas iela 5, Vecumnieki, Bauskas novads'),
    ('Ventspils OC ledus halle',101660004::bigint,'Sporta iela 7/9, Ventspils'),
    ('Zaķumuižas sporta zāle',105935611::bigint,'Skolas iela 3, Zaķumuiža, Ropažu novads'),
    ('Zemgales Olimpiskā centra halle',106160822::bigint,'Kronvalda iela 24, Jelgava')
    ) as t(venue_name, kods, list_address)
  loop
    select count(*),mode() within group (order by l.municipality_id) into v_events,v_municipality
      from public.event_locations l where l.venue_name=r.venue_name and l.verified_at is null;
    if v_events=0 then raise notice 'skipped %: no unverified location', r.venue_name; continue; end if;
    select jsonb_build_array(jsonb_build_object(
             'id','var:'||a.kods,'label',split_part(a.std,', ',1),'displayName',a.std,
             'latitude',a.latitude,'longitude',a.longitude,'type','address','category','building',
             'source','Valsts adrešu reģistrs','score',10,'unique',true))
      into v_cand from meets_private.address_register a where a.kods=r.kods;
    if v_cand is null then raise notice 'skipped %: address % not in the register', r.venue_name, r.kods; continue; end if;
    v_query := 'Pārbaudītais saraksts: '||r.list_address;
    insert into meets_private.place_search_queue as q(venue_name,municipality_id,query,search_text,event_count,state,known_checked_at,finished_at,candidates,result_count,source)
    values (r.venue_name,v_municipality,v_query,v_query,v_events,'done',now(),now(),v_cand,1,'Valsts adrešu reģistrs')
    on conflict (venue_name) do update
       set query=excluded.query,search_text=excluded.search_text,state='done',known_checked_at=now(),finished_at=now(),
           candidates=excluded.candidates,result_count=1,source=excluded.source,error=null;
    update public.event_locations l
       set geocode_query=left(v_query,300),geocode_candidates=v_cand,geocode_suggested_at=now()
     where l.venue_name=r.venue_name and l.verified_at is null;
    v_register := v_register+1;
  end loop;

  -- 2. Points checked by hand in the list.
  for r in
    select * from (values
    ('Rundāles pagasts, Kultūrtelpa "Mežotnes baznīca"',56.44311::float8,24.04308::float8,'Mežotnes luterāņu baznīca','Mežotnes luterāņu baznīca, Rundāles pagasts, Bauskas novads'),
    ('Vangažu Evaņģēliski luteriskā draudze',57.11889::float8,24.57769::float8,'Vangažu evaņģēliski luteriskā baznīca','Vangažu evaņģēliski luteriskā baznīca, Inčukalna pagasts, Siguldas novads'),
    ('Āraišu ezerpils Arheoloģiskais parks',57.2517::float8,25.2824::float8,'Āraišu ezerpils Arheoloģiskais parks','Āraišu ezerpils Arheoloģiskais parks, Āraiši, Drabešu pagasts, Cēsu novads'),
    ('Rundāles pagasts, Rundāles pils',56.41332::float8,24.02477::float8,'Rundāles pils','Rundāles pils, Pilsrundāle, Rundāles pagasts, Bauskas novads'),
    ('Tartu Uus Teater / suur saal',58.383824::float8,26.721777::float8,'Tartu Uus Teater','Lai tänav 37, 51005 Tartu, Estonia'),
    ('Tartu Uus Teater / väike saal',58.383824::float8,26.721777::float8,'Tartu Uus Teater','Lai tänav 37, 51005 Tartu, Estonia'),
    ('Tartu New Theater / large hall',58.383824::float8,26.721777::float8,'Tartu Uus Teater','Lai tänav 37, 51005 Tartu, Estonia'),
    ('Electric Theatre',58.38103::float8,26.71911::float8,'Electric Theatre','Jakobi tänav 1, 51005 Tartu, Estonia')
    ) as t(venue_name, latitude, longitude, label, display_name)
  loop
    select count(*),mode() within group (order by l.municipality_id) into v_events,v_municipality
      from public.event_locations l where l.venue_name=r.venue_name and l.verified_at is null;
    if v_events=0 then raise notice 'skipped %: no unverified location', r.venue_name; continue; end if;
    v_cand := jsonb_build_array(jsonb_build_object(
      'id','list:'||md5(r.venue_name),'label',r.label,'displayName',r.display_name,
      'latitude',r.latitude,'longitude',r.longitude,'type','building','category','building',
      'source','Pārbaudītais saraksts 02.12.2026','score',5,
      'sourceUrl','https://www.openstreetmap.org/?mlat='||r.latitude||'&mlon='||r.longitude||'#map=18/'||r.latitude||'/'||r.longitude));
    v_query := 'Pārbaudītais saraksts: '||r.display_name;
    insert into meets_private.place_search_queue as q(venue_name,municipality_id,query,search_text,event_count,state,known_checked_at,finished_at,candidates,result_count,source)
    values (r.venue_name,v_municipality,v_query,v_query,v_events,'done',now(),now(),v_cand,1,'Pārbaudītais saraksts')
    on conflict (venue_name) do update
       set query=excluded.query,search_text=excluded.search_text,state='done',known_checked_at=now(),finished_at=now(),
           candidates=excluded.candidates,result_count=1,source=excluded.source,error=null;
    update public.event_locations l
       set geocode_query=left(v_query,300),geocode_candidates=v_cand,geocode_suggested_at=now()
     where l.venue_name=r.venue_name and l.verified_at is null;
    v_checked := v_checked+1;
  end loop;

  -- 3. A new OpenStreetMap search with the address from the list (one every 30 s).
  for r in
    select * from (values
    ('Rucavas Tūrisma informācijas centrs, Rucava','Centra dzirnavas, Rucava, Dienvidkurzemes novads'),
    ('Drabešu muižas Amatu māja','Drabešu muiža, Drabeši, Drabešu pagasts, Cēsu novads'),
    ('Svitenes pagasts, pie Svitenes tautas nama','Gaismas, Svitene, Svitenes pagasts, Bauskas novads'),
    ('Užavas saietu nams','Atpūtas, Užava, Užavas pagasts, Ventspils novads'),
    ('Briģu Kultūras nams','Tautas nams, Briģi, Briģu pagasts, Ludzas novads'),
    ('Bunkas kultūras namā, Bunka','Bunkas kultūras nams, Bunka, Bunkas pagasts, Dienvidkurzemes novads'),
    ('Codes pagasts, Virsaiši 1','Virsaiši 1, Codes pagasts, Bauskas novads'),
    ('Naukšēnu pagasta kultūras namā','Putniņi, Naukšēni, Naukšēnu pagasts, Valmieras novads'),
    ('Nirzas Kultūras nams','Nirzas kultūras nams, Nirza, Nirzas pagasts, Ludzas novads'),
    ('Pie Bārtas kultūras nama, Bārta','Tautas nams, Bārta, Bārtas pagasts, Dienvidkurzemes novads'),
    ('Rundāles pagasts, Svitenes tautas namā','Gaismas, Svitene, Svitenes pagasts, Bauskas novads'),
    ('Rīgas bāriņtiesa, Tērbatas iela 9','Tērbatas iela 9, Rīga'),
    ('Svitenes pagasts, Svitenes tautas namā','Gaismas, Svitene, Svitenes pagasts, Bauskas novads'),
    ('Tapa Valla Spordikeskus','Pargi tn 12, 45106 Tapa, Estonia'),
    ('Ugāles pagasta pārvalde','Ugāles pagasta nams, Ugāle, Ventspils novads'),
    ('Vecumnieku pagasts, Misas kultūras nams','Tautas nams Misā, Misa, Vecumnieku pagasts, Bauskas novads'),
    ('Zosēnu Kultūras nams','Annas iela 4, Zosēnu pagasts, Cēsu novads'),
    ('Sündmuskeskus ZAAL','Aardla 25E, 50110 Tartu, Tartu maakond, Estonia'),
    ('Tartu Mänguasjamuuseumi Teatri Kodu','Lutsu tänav 2, 51006 Tartu, Tartu maakond, Estonia'),
    ('Ilmaveere Restoran','Kooli tänav 2, 65301 Obinitsa, Võru maakond, Estonia'),
    ('Ilvese Ehted OÜ - stuudio-pood','Tallinna tänav 2a, 71020 Viljandi, Viljandi maakond, Estonia'),
    ('Kuku Mängumaa','Aardla 25e, 50110 Tartu, Tartu maakond, Estonia'),
    ('Mind & Motion - Sinu Heaolu Stuudio.','Kastani tänav 42, 50410 Tartu, Tartu maakond, Estonia'),
    ('Võru Kannel SA','Liiva tänav 13, 65609 Võru, Võru maakond, Estonia'),
    ('Hestia Hotel Strand','A. H. Tammsaare puiestee 35, 80010 Pärnu, Pärnu maakond, Estonia'),
    ('Loomelava Atlantise Majas','Narva maantee 2, 51009 Tartu, Tartu maakond, Estonia'),
    ('Mikitamäe Raamatukogu','Mäe tänav 27, 64301 Mikitamäe, Võru maakond, Estonia'),
    ('MTÜ Nuti-Võlur','Vabaduse tänav 14, 65609 Võru, Võru maakond, Estonia'),
    ('MUHK (Maaelu Uudishimukeskus)','Muuseumi tänav 2, 61714 Ülenurme, Tartu maakond, Estonia'),
    ('Budismikeskus','Akadeemia tänav 5, 80011 Pärnu, Pärnu maakond, Estonia'),
    ('Lohkva Raamatukogu - Luunja valla keskraamatukogu','Kollu tee 7, 62207 Lohkva, Tartu maakond, Estonia'),
    ('Loovettevõtluskeskus CAMP','Posti tänav 1, 71004 Viljandi, Viljandi maakond, Estonia'),
    ('Luunja Kultuuri- ja Vabaajakeskus','Aedniku tänav 2, 62222 Luunja, Tartu maakond, Estonia'),
    ('Lääneranna valla Lihula Keskraamatukogu','Tallinna maantee 25, 90303 Lihula, Pärnu maakond, Estonia'),
    ('Padelstar Pärnu Keskus','Haapsalu maantee 43, 88317 Pärnu, Pärnu maakond, Estonia'),
    ('Padelstar Tähe Keskus','Tähe põik 12, 61709 Soinaste, Tartu maakond, Estonia'),
    ('Socialoftas','kraziu 25, 01108 Vilnius, Vilnius County, Lithuania'),
    ('Tartu Ülikooli Pärnu kolledž, ruum 111','Ringi tänav 35, 80012 Pärnu, Pärnu maakond, Estonia'),
    ('Tartu Ülikooli Pärnu kolledž, ruum 113','Ringi tänav 35, 80012 Pärnu, Pärnu maakond, Estonia'),
    ('Tartu Ülikooli Pärnu kolledži raamatukogus','Ringi tänav 35, 80012 Pärnu, Pärnu maakond, Estonia'),
    ('Teadliku Ettevõtluse Akadeemia','Suur kaar 53, 50403 Tartu, Tartu maakond, Estonia'),
    ('5 KEHA koolitusstuudio','Lutsu tänav 5, 51006 Tartu, Tartu maakond, Estonia'),
    ('A. Le Coq AS','Laulupeo puiestee 15, 50050 Tartu, Tartu maakond, Estonia'),
    ('Baras Rasãlas','Tiltų gatvė 5, 91247 Klaipėda, Klaipėdos apskritis, Lithuania'),
    ('Chingly Stuudio','Turu tänav 34, 51014 Tartu, Tartu maakond, Estonia'),
    ('Chingly Stuudio | Pilatese- ja joogastuudio Tartus','Turu tänav 34, 51014 Tartu, Tartu maakond, Estonia'),
    ('Cloud9 Stuudio','Aardla 23/2, 3. korrus, 50110 Tartu, Tartu maakond, Estonia'),
    ('Como Food & Wine Bar','Rüütli 41, 80011 Pärnu, Pärnu maakond, Estonia'),
    ('Convivia','Kražių g. 25, 01108 Vilnius, Vilniaus, Lithuania'),
    ('Eesti Maaülikooli Spordiklubi','F. R. Kreutzwaldi tänav 3, 51006 Tartu, Tartu maakond, Estonia'),
    ('Eesti Rahva Muuseumi teatrisaal (B-sissepääs)','Muuseumi tee 2, 60532 Tartu, Tartu maakond, Estonia'),
    ('Eesti Vabariigi iseseisvuse väljakuulutamise monument','Aia tänav 2, 80010 Pärnu, Pärnu maakond, Estonia'),
    ('Emajõe-Suursoo Keskus','Emajõe-Suursoo Keskus, 62204 Kavastu, Tartu maakond, Estonia'),
    ('Films and Coffee','Šv. Mikalojaus gatvė 7, 01133 Vilnius, Vilniaus apskritis, Lithuania'),
    ('FitLife Tartu Eedeni spordiklubi','Kalda tee 1c, 50703 Tartu, Tartu maakond, Estonia'),
    ('Flow Bar','Aušros Vartų gatvė 19, 01304 Vilnius, Vilniaus apskritis, Lithuania'),
    ('Gastro Studio','Spektri 1, 50411 Tartu, Tartu maakond, Estonia'),
    ('Gastrobaras Rūsio Aidai','Savičiaus 10, Vilnius, Lithuania'),
    ('Heino Elleri Muusikakool, Tubina saal','Lossi 15, 51003 Tartu, Tartu maakond, Estonia'),
    ('Ilvese Ehted OÜ','Tallinna tänav 2a, 71020 Viljandi, Viljandi maakond, Estonia'),
    ('Kaika Seltsimaja','Kaika Seltsimaja, 66421 Antsla, Võru maakond, Estonia'),
    ('Katariina kirik Eesti Evangeelse Luteriusu Kirik','Jüri tänav 9, 65608 Võru, Võru maakond, Estonia'),
    ('KETT galerii ja pood','Kastani tänav 42, 50410 Tartu, Tartu maakond, Estonia'),
    ('Kitas Kampas. Kavinė > Baras','Malūnų gatvė 4, 01200 Vilnius, Vilniaus apskritis, Lithuania'),
    ('Kolga-Jaani Kultuurimaja','Viljandi maantee 2, 70301 Kolga-Jaani, Viljandi maakond, Estonia'),
    ('Krabi joogid','Kastani tänav 42, 50410 Tartu, Tartu maakond, Estonia'),
    ('Kuldne Pintsel OÜ','Kompanii tänav 10, 51007 Tartu, Tartu maakond, Estonia'),
    ('Kõver Kõrts','Kõver Kõrts, Valga maantee, 61001 Rõngu, Tartu maakond, Estonia'),
    ('Köögiakadeemia','Kastani tänav 42, 50410 Tartu, Tartu maakond, Estonia'),
    ('Laeva Spordihoone','Aeru tee 3, 60608 Laeva, Tartu maakond, Estonia'),
    ('Laisva scena','Laisvės prospektas 28, 04318 Vilnius, Vilniaus apskritis, Lithuania'),
    ('Lihuniku äri','Ülikooli tänav 2a, 51003 Tartu, Tartu maakond, Estonia'),
    ('Lotes zemes','Lotes zemes, Reiu küla, Häädemeeste vald, Pärnumaa 86508, 86508 Reiu, Pärnu maakond, Estonia'),
    ('Melliste spordisaal','Aabitsa tee 1a, 62318 Melliste, Tartu maakond, Estonia'),
    ('Menų fabrikas Loftas','Švitrigailos gatvė 29, 03229 Vilnius, Vilniaus apskritis, Lithuania'),
    ('Mustla Rahvamaja','Posti tänav 52, 69701 Tarvastu, Viljandi maakond, Estonia'),
    ('Otepää Aianduse ja Mesinduse Selts','J. Hurda tänav 5, 67405 Otepää, Valga maakond, Estonia'),
    ('Panevėžio teatras "Menas"','Vasario 16-Osios gatvė 19, 35185 Panevėžys, Panevėžio apskritis, Lithuania'),
    ('Polish Theater in Vilnius','Naugarduko gatvė 76, 03202 Vilnius, Vilniaus apskritis, Lithuania'),
    ('PROMO Cash&Carry','Arukase 2, 80047 Pärnu, Pärnu maakond, Estonia'),
    ('Pärnu Central Library','Akadeemia tänav 3, 80010 Pärnu, Pärnu maakond, Estonia'),
    ('Pärnu Eliisabeti kirik – St. Elizabeth''s Church, Pärnu','Nikolai tänav 22, 80010 Pärnu, Pärnu maakond, Estonia'),
    ('Pärnu Sotsiaalkeskus - eakate ja puuetega inimeste vabaajakeskus','Metsa tänav 10, 80024 Pärnu, Pärnu maakond, Estonia'),
    ('Raketibaas R-12','68306 Tinu, Valga maakond'),
    ('Salon Culture Club','Vanemuise tänav 19, 51003 Tartu, Tartu maakond, Estonia'),
    ('Sauga Avatud Noortekeskus/ Sauga Must Maja','Põõsalinnu tänav 2, 85008 Sauga, Pärnu maakond, Estonia'),
    ('Socialofas','Kražių g. 25, 01108 Vilnius, Vilnius County, Lithuania'),
    ('socialoftas','Kražių g. 25, 01108 Vilnius, Vilniaus, Lithuania'),
    ('St. Elizabeth''s Church','Nikolai tänav 22, 80010 Pärnu, Pärnu maakond, Estonia'),
    ('St. John Church, Tartu','Jaani tänav 5, 51007 Tartu, Tartu maakond, Estonia'),
    ('StarHub','Leola tänav 49, 71018 Viljandi, Viljandi maakond, Estonia'),
    ('Sündmuskeskus ZAAL, Tartu','Aardla 25E, 50110 Tartu, Tartu maakond, Estonia'),
    ('Tammistu Raamatukogu-Külakeskus','Tammistu keskus 10, 60531 Tammistu, Tartu maakond, Estonia'),
    ('Tampere Maja SA','Jaani tänav 4, 51007 Tartu, Tartu maakond, Estonia'),
    ('Tartu Koidu Keskus NGO','Koidu tänav 13, 50108 Tartu, Tartu maakond, Estonia'),
    ('Tartu Loomemajanduskeskus','Kalevi tänav 15, 51010 Tartu, Tartu maakond, Estonia'),
    ('Tartu Ülikooli Pärnu kolledž, ruum 252 (Karju kajut)','Ringi tänav 35, 80012 Pärnu, Pärnu maakond, Estonia'),
    ('Tartu Üliõpilasmaja MTÜ','Kalevi tänav 24, 51010 Tartu, Tartu maakond, Estonia'),
    ('The.Bookest.World','Užupio gatvė 13, 01202 Vilnius, Vilniaus apskritis, Lithuania'),
    ('TYPA','Kastani tänav 48f, 50410 Tartu, Tartu maakond, Estonia'),
    ('University of Tartu assembly hall','Ülikooli tänav 18, 50090 Tartu, Tartu maakond, Estonia'),
    ('Uus Vint','Lossi tänav 31, 71004 Viljandi, Viljandi maakond, Estonia'),
    ('Vara Kogukonnakeskus','Vara Kogukonnakeskus, 60426 Vara, Tartu maakond, Estonia'),
    ('Vara spordisaal','Vara spordisaal, Vara koolimaja, 60432 Peipsiääre vald, Tartu maakond, Estonia'),
    ('Vasula Mõisatall - Peomaja','Lähte tee 4, 60535 Vasula, Tartu maakond, Estonia'),
    ('Viiratsi Kogukonnamaja','Sakala tänav 3, 70101 Viiratsi, Viljandi maakond, Estonia'),
    ('Viljandi Joogakeskus','Pikk tn 2c, 71003 Viljandi, Viljandi maakond, Estonia'),
    ('Vilniaus oro uosto Konferencijų centras','Rodūnios kelias 2B, 02189 Vilnius, Vilniaus apskritis, Lithuania'),
    ('Vinoso vinoteek','Tartu tänav 4, 71004 Viljandi, Viljandi maakond, Estonia'),
    ('YES ÖÖKLUBI','Tolli tänav 1, 68205 Valga, Valga maakond, Estonia'),
    ('YomaBar','Minijos gatvė 2, 91234 Klaipėda, Klaipėdos apskritis, Lithuania'),
    ('Здание Еврейской Общины','Pylimo g. 4, 01116 Vilnius, Vilniaus apskritis, Lithuania')
    ) as t(venue_name, search_text)
  loop
    select count(*),mode() within group (order by l.municipality_id) into v_events,v_municipality
      from public.event_locations l where l.venue_name=r.venue_name and l.verified_at is null;
    if v_events=0 then raise notice 'skipped %: no unverified location', r.venue_name; continue; end if;
    insert into meets_private.place_search_queue as q(venue_name,municipality_id,query,search_text,event_count,state,attempts,known_checked_at)
    values (r.venue_name,v_municipality,r.search_text,r.search_text,v_events,'queued',0,now())
    on conflict (venue_name) do update
       set query=excluded.query,search_text=excluded.search_text,state='queued',attempts=0,known_checked_at=now(),error=null;
    v_search := v_search+1;
  end loop;

  raise notice 'register points: %, checked points: %, searches queued: %', v_register, v_checked, v_search;
end
$migration$;

-- Queue the Estonian and Lithuanian places by address now, not at the next hourly run.
select meets_private.place_search_enqueue();
