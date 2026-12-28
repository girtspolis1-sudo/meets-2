-- Places of waiting events (claude/vietas_gaidosas_2026-12-28.md). The owner asked on 2026-12-28 to publish the events
-- whose place is more than 70 % sure; the others stay in review.
-- 1. games filed under the home team's town while the hall is in another: the hall's town, so the saved place applies;
-- 2. places saved as reusable mappings, like the admin button "Apstiprināt" does;
-- 3. the place of one event, where the name alone ("Kino", "Mazsalacā") must not become a mapping.
-- Points: the State Address Register, kulturasdati.lv, OpenStreetMap, the venue's own page or a place already approved.

do $migration$
declare
  v_ids uuid[] := array[
    '8c22f80e-6d6f-4177-a75e-ca4ab0feb4a2','3f85612f-e27d-43cb-82e7-38cc976f1b57','baa62191-96fd-4eb7-9f6d-7db047c53ddc',
    'd2801bd7-0132-4dab-9f0d-5a6b640fcef9','56b6d919-e10e-4e3c-9f19-b4a5eecbf4dd','cef3336d-badf-44cd-b6c2-aa41ac1d1c2d',
    'b028ae17-3cb5-4536-8022-16dde54dbc1a','d33662b6-2d88-47d2-954f-80bf5ec31cd3','521c8910-646d-4902-9862-fa9cd9dbb696',
    '714392f1-6463-42e2-9f8d-0dbc12d9475e','5615212e-3796-4377-bae8-d49a69487c18','c30b3f0f-1ac8-4ef5-b583-47e0972ee184',
    '1f09883b-3a30-4d06-9cb8-241372ae9a86','9f7192fe-c099-486a-b524-759429e643fb','45403b15-4a26-4dce-b7c3-ddad010d968e',
    '4feb27e6-a0dd-42a4-8ac2-a97197029dd8','4d885cae-06e5-4757-bd1f-19f106ebbfe2','6815b914-af87-41f8-9ff3-d28c18251995',
    'a473a607-3065-4583-8493-6e693e7071cb','a710beb9-9537-4209-b88a-ed9a14e0c69b','a4270ee9-3e97-4ce3-aaa2-e248885defe3',
    'ae89d1c8-f3e1-4fe8-878b-d34b07120aca','8492a802-dbea-4b57-bb6e-fc6f1c9a5091','9afe6bb6-3c43-4a29-a935-547d77f96edc',
    '3fc88733-ed89-457a-ae3d-ff641da8cbfc','988d97dc-306e-4d08-b803-5ff1648654c6','376c6cef-a67e-495d-bc12-424bd7955714',
    '25b6b98f-4cd3-4b8b-9aca-d9ad2fc4b02d','f6945c7f-3459-4e5e-b7b3-bd25fc8945a3','2308ffee-2104-4cea-bcac-e17a4701533e',
    'b1f2816c-e094-45ea-be93-baed97ba939a','24845e73-0511-4544-b634-cb3677dfcae3','f374d92a-658d-43c9-85fc-f2ddd4cef236',
    '6b07c418-b75e-4065-a089-04f753cb9aea','ae76a81d-6a0c-40ad-b9b6-57bcc4cc28b6','a133b146-8282-4d8f-bc83-5a50026467ae',
    '31ef2723-a7b8-4981-87bc-d49527b76787','3cb1b5bd-b3c4-4c9c-8dc3-e0ba26d74877','f54f342b-58b3-41ec-9fbf-097735a6f1a0',
    '1391b82d-637d-4045-8faf-97a7244c1e20','86138d6a-ca6d-455c-9c0a-122b5afd9efc','eaa2f61f-f8e1-436d-bb82-146d9b60f9af',
    '6b9bf681-673e-4a34-9f63-6b8df3c3d0ab','2d1e344e-cdae-4af7-92dc-086454d38e52','3eeb09db-7ec7-4609-8e61-0b080074617e',
    '516b6aa3-db2a-440f-b658-273e0fe846de','841f0f21-110e-4e88-a64e-4c6a79cf9d97','b48e9799-4343-4a4b-9c9a-b0895859a934',
    'b7c26025-100b-47a0-825c-bf0bd010c852','81dc9224-09ea-4f7b-b93a-ca86f9685254','461dc178-93d3-4ed9-b34f-06ae6b3d5904',
    'db30df73-d17e-4a5b-9682-2bdb9d2dda5d','e612bdd5-a84f-46c5-8fa5-9eb3f6a47130','e2cd6c2a-4bf9-4580-aa21-2940c78b7682',
    'a2925e0f-8fa7-4a46-a069-948944087235','8f6388ff-ffe3-4e6c-8965-de14fe33cf01','1ad46785-cf0f-42d3-849c-5d33443ec75f',
    '8f0ae002-bef2-4d3f-882a-10446b8bb7c9','2a30612c-1eee-4fef-87e6-2bbb4c1a7492','dc8f96ef-c5ce-4ec4-a0e4-48f1f8cabdb1',
    '6f1d54d6-b020-4acc-ac48-915123898cee','df364a09-2fa2-4852-8020-5fe7f09f29a4','8b78be42-2068-4328-b7b5-2262d26465a9',
    '3af38c4c-3228-47a9-98ad-a1eb9708c0fd','e90f970e-86e5-406e-8b84-65aa5c7faf7c','46c43587-adbb-481a-8cbe-63b4f4359fa3',
    '6c3c221a-6a99-4e76-9544-be352d9e1cd7','3320f053-0f32-4495-a53e-e14618387c41','311b8c32-c87d-4b21-881c-ab392fd78724',
    '0041f9da-8c8f-43e6-aee5-5e7bf2640cb9','b1538594-f6cd-4008-8534-855700bdb1de','f3fa1398-1162-4174-942b-876ed02d5852',
    'd79036fa-0348-4103-947d-3167b1a61823','62876009-2936-4758-ac0a-3382af38c65b','3d58b1f5-9944-4af4-844f-6158b3c08e68',
    '50c4e4b4-4be9-469f-9c53-4adf69067bb3','c2d32873-da86-4e74-aec6-384b1eaf1038','0f8a19a8-737c-43f8-921d-05407459c076',
    '98d338b6-541f-4659-9208-d2691502451e','a5de4518-b0fe-4a17-aef6-a2a2bf1e808e','2195d5a8-01f6-4f25-8b21-4a58774df3b7',
    'fc1e6906-9ae0-4aff-9259-cade781dd219','bf0df760-eb62-4c28-994f-48de52b5a5ec','ee081214-f2c6-4540-90a5-89f9dbb07255',
    'eea260d3-578c-4eeb-af05-c254b5783442','3b107b82-f229-4e25-aef6-aec03d933c0a','b9278bfa-7ca4-48aa-923c-511e1342e167',
    '1b0da3fe-9f01-4488-bb29-74079c5a1df2','2ee62584-d8a2-4568-ac7b-c8d9f4c20092','2ff19006-74ae-4e15-bf49-8d178894c26c',
    '09b4f422-d43a-4f57-906b-a4379b7e3bce','9261a426-ec47-4c24-bd7d-74a59bd3f674','00e3ea43-0a12-4187-97f3-825103be069e',
    'fde9aeca-6622-46a9-81cb-a8ff2ef356af','5e74c959-b261-46be-bba0-694f537409f5','e50a8fd2-429f-4fe0-8b28-8755ecd99bd0',
    '664d2235-95b7-49d8-8430-b4a993c194e4'
  ]::uuid[];
  v_waiting uuid[];
  v_left integer;
begin
select coalesce(array_agg(e.id),'{}') into v_waiting from public.events e
 where e.id=any(v_ids) and e.status='pending_review'
   and coalesce(e.date_to,e.date_from)>=(now() at time zone 'Europe/Riga')::date;

-- 1.
with v(event_id,nov) as (values
  ('516b6aa3-db2a-440f-b658-273e0fe846de'::uuid,'Balvu novads'),
  ('841f0f21-110e-4e88-a64e-4c6a79cf9d97'::uuid,'Balvu novads'),
  ('b48e9799-4343-4a4b-9c9a-b0895859a934'::uuid,'Balvu novads'),
  ('b7c26025-100b-47a0-825c-bf0bd010c852'::uuid,'Gulbenes novads'),
  ('81dc9224-09ea-4f7b-b93a-ca86f9685254'::uuid,'Liepājas valstspilsēta'),
  ('461dc178-93d3-4ed9-b34f-06ae6b3d5904'::uuid,'Liepājas valstspilsēta'),
  ('db30df73-d17e-4a5b-9682-2bdb9d2dda5d'::uuid,'Madonas novads'),
  ('e612bdd5-a84f-46c5-8fa5-9eb3f6a47130'::uuid,'Madonas novads'),
  ('e2cd6c2a-4bf9-4580-aa21-2940c78b7682'::uuid,'Madonas novads'),
  ('a2925e0f-8fa7-4a46-a069-948944087235'::uuid,'Rīgas valstspilsēta'),
  ('8f6388ff-ffe3-4e6c-8965-de14fe33cf01'::uuid,'Rīgas valstspilsēta'),
  ('1ad46785-cf0f-42d3-849c-5d33443ec75f'::uuid,'Rīgas valstspilsēta'),
  ('6f1d54d6-b020-4acc-ac48-915123898cee'::uuid,'Saldus novads'),
  ('df364a09-2fa2-4852-8020-5fe7f09f29a4'::uuid,'Saldus novads'),
  ('8b78be42-2068-4328-b7b5-2262d26465a9'::uuid,'Saldus novads'),
  ('3af38c4c-3228-47a9-98ad-a1eb9708c0fd'::uuid,'Smiltenes novads'),
  ('e90f970e-86e5-406e-8b84-65aa5c7faf7c'::uuid,'Smiltenes novads'),
  ('46c43587-adbb-481a-8cbe-63b4f4359fa3'::uuid,'Ogres novads'),
  ('6c3c221a-6a99-4e76-9544-be352d9e1cd7'::uuid,'Talsu novads'),
  ('3320f053-0f32-4495-a53e-e14618387c41'::uuid,'Talsu novads'),
  ('311b8c32-c87d-4b21-881c-ab392fd78724'::uuid,'Talsu novads'),
  ('0041f9da-8c8f-43e6-aee5-5e7bf2640cb9'::uuid,'Tukuma novads'),
  ('b1538594-f6cd-4008-8534-855700bdb1de'::uuid,'Tukuma novads'),
  ('cef3336d-badf-44cd-b6c2-aa41ac1d1c2d'::uuid,'Gulbenes novads')
)
update public.event_locations l set municipality_id=mu.id,municipality_basis='Halles novads'
  from v join public.municipalities mu on mu.name=v.nov
 where l.event_id=v.event_id and l.municipality_id is distinct from mu.id;

-- 2.
with v(alias_text,nov,venue,address,la,lo) as (values
  ('Ilzes ciema nams','Augšdaugavas novads','Ilzes ciema nams','Ilze, Bebrenes pag., Augšdaugavas nov., LV-5439',56.026660,26.075175),
  ('Kalupes pagasta pārvalde','Augšdaugavas novads','Kalupes pagasta pārvalde','Ezeru iela 6, Kalupe, Kalupes pag., Augšdaugavas nov., LV-5450',56.099362,26.545032),
  ('Laivu stacija Luknas ezerā','Augšdaugavas novads','Laivu stacija Luknas ezerā','Laivu stacija "Višķi uz viļņa", Višķu tehnikums, Višķu pag., Augšdaugavas nov.',56.064032,26.771286),
  ('Gailīšu pagasts, SPA&Hotel Mūsa Paradise','Bauskas novads','SPA&Hotel Mūsa Paradise','"Mūsas krasti", Pamūša, Gailīšu pag., Bauskas nov., LV-3931',56.384550,24.247380),
  ('Vecpils kultūras nams, Vecpils','Dienvidkurzemes novads','Vecpils kultūras nams','"Vecpils pamatskola", Vecpils, Vecpils pag., Dienvidkurzemes nov., LV-3441',56.624020,21.493700),
  ('Dobeles PIUAC','Dobeles novads','Dobeles PIUAC','Brīvības iela 7, Dobele, Dobeles nov., LV-3701',56.625197,23.276252),
  ('Gaujmale','Ādažu novads','Gaujmale','Gaujmale, Ādažu nov.',57.108649,24.501598),
  ('GURU Club Rīga','Rīgas valstspilsēta','GURU Club Rīga','Zirgu iela 13, Rīga, LV-1050',56.949940,24.109239),
  ('Stāķu sporta zāle','Gulbenes novads','Stāķu sporta zāle','"Stāķi 7", Stāķi, Stradu pag., Gulbenes nov., LV-4417',57.133620,26.732110),
  ('Alsungas Amatu māja','Kuldīgas novads','Alsungas Amatu māja','Skolas iela 11A, Alsunga, Alsungas pag., Kuldīgas nov., LV-3306',56.978038,21.564359),
  ('Laidu muižas pasākumu zāle','Kuldīgas novads','Laidu muižas pasākumu zāle','Laidu muiža, Laidi, Laidu pag., Kuldīgas nov.',56.746580,21.878720),
  ('Laidu pagasta bibliotēkas pakalpojumu sniegšanas vietā Sermītē','Kuldīgas novads','Laidu pagasta bibliotēkas pakalpojumu sniegšanas vietā Sermītē','Sermīte, Laidu pag., Kuldīgas nov.',56.732630,21.780660),
  ('Annas tirgus laukums','Liepājas valstspilsēta','Annas tirgus laukums','Tirgus iela 22, Liepāja, LV-3401',56.519065,21.013057),
  ('Bankhaus','Liepājas valstspilsēta','Bankhaus','Baznīcas iela 4/6, Liepāja, LV-3401',56.509345,21.012842),
  ('Galerija "Romas dārzs"','Liepājas valstspilsēta','Galerija "Romas dārzs"','Zivju iela 3, Liepāja, LV-3401',56.507297,21.012243),
  ('Kultūrvieta SVENTĀJA','Liepājas valstspilsēta','Kultūrvieta SVENTĀJA','Pļavu iela 14A, Liepāja, LV-3401',56.501827,21.011838),
  ('Pneimatiskā šautuve "Lodīte"','Liepājas valstspilsēta','Pneimatiskā šautuve "Lodīte"','Graudu iela 43, Liepāja, LV-3401',56.508981,21.008732),
  ('Restorāns "Chef Nauris Hauka"','Liepājas valstspilsēta','Restorāns "Chef Nauris Hauka"','Kuršu iela 32, Liepāja, LV-3401',56.501495,21.007346),
  ('RTU Liepājas akadēmija','Liepājas valstspilsēta','RTU Liepājas akadēmija','Lielā iela 14, Liepāja, LV-3401',56.508798,21.010280),
  ('Vēsturiskā Latvijas Bankas ēka','Liepājas valstspilsēta','Vēsturiskā Latvijas Bankas ēka','Teātra iela 3, Liepāja, LV-3401',56.510423,21.015013),
  ('Ozolmuiža','Limbažu novads','Ozolmuiža','Ozolmuižas pils, Ozolmuiža, Brīvzemnieku pag., Limbažu nov.',57.636740,25.051110),
  ('Ludzas novada Bērnu un jauniešu centrs','Ludzas novads','Ludzas novada Bērnu un jauniešu centrs','Tirgus iela 22, Ludza, Ludzas nov., LV-5701',56.545442,27.725775),
  ('Sporta un aktīvās atpūtas centrs “Mežinieki”','Alūksnes novads','Sporta un aktīvās atpūtas centrs “Mežinieki”','"Mežinieki", Jaunalūksnes pag., Alūksnes nov.',57.414245,27.083977),
  ('Bērzaunes pagasta bibliotēka Sauleskalnā','Madonas novads','Bērzaunes pagasta bibliotēka Sauleskalnā','Aronas iela 6, Sauleskalns, Bērzaunes pag., Madonas nov., LV-4853',56.809470,26.072006),
  ('"Notekas", Piņķi, Babītes pagasts','Mārupes novads','"Notekas", Piņķi, Babītes pagasts','"Notekas", Piņķi, Babītes pag., Mārupes nov., LV-2107',56.945861,23.901011),
  ('Mārupes kapi (Meldriņu iela, Mārupe)','Mārupes novads','Mārupes kapi (Meldriņu iela, Mārupe)','Meldriņu iela, Mārupe, Mārupes nov., LV-2167',56.915490,24.013150),
  ('Ķeguma Dienas centrs','Ogres novads','Ķeguma Dienas centrs','Liepu aleja 1B, Ķegums, Ogres nov., LV-5020',56.743046,24.719214),
  ('Olaines peldbaseins','Olaines novads','Olaines peldbaseins','Stadiona iela 2, Olaine, Olaines nov., LV-2114',56.781664,23.934818),
  ('Jaunpiebalgas apvienības pārvaldes zāle','Cēsu novads','Jaunpiebalgas apvienības pārvaldes zāle','Gaujas iela 4, Jaunpiebalga, Jaunpiebalgas pag., Cēsu nov., LV-4125',57.180706,26.054023),
  ('Kopienu centrs "Saurieši"','Ropažu novads','Kopienu centrs "Saurieši"','Burtnieku iela 7, Saurieši, Stopiņu pag., Ropažu nov., LV-2118',56.917918,24.358875),
  ('Mujānu biedrības namā','Valmieras novads','Mujānu biedrības nams','"Mujāni", Kocēnu pag., Valmieras nov., LV-4220',57.523158,25.279816),
  ('pie Saieta nama Depo','Valmieras novads','Saieta nams "Depo"','"Depo", Trikāta, Trikātas pag., Valmieras nov., LV-4731',57.543118,25.709703),
  ('Valmiermuižas PII „Burtiņš” Svētku zālē','Valmieras novads','Valmiermuižas PII „Burtiņš” Svētku zālē','Ozolu iela 2A, Valmiermuiža, Valmieras pag., Valmieras nov., LV-4219',57.553982,25.425648),
  ('Vika pasaku parkā','Valmieras novads','Vika pasaku parks','Dikļi, Dikļu pag., Valmieras nov.',57.597646,25.098204),
  ('Ventspils bibliotēkas Reģionālais mācību centrs','Ventspils valstspilsēta','Ventspils bibliotēkas Reģionālais mācību centrs','Akmeņu iela 2, Ventspils, LV-3601',57.396201,21.567189),
  ('Biedrību un saietu centrs "Tīne"','Ventspils novads','Biedrību un saietu centrs "Tīne"','"Zūras 7", Zūras, Vārves pag., Ventspils nov., LV-3623',57.256079,21.603494)
)
insert into meets_private.location_alias_mappings(alias_text,original_address_text,alias_normalized,municipality_id,country_code,
  canonical_venue_name,canonical_address_text,latitude,longitude,source_event_id,active,created_by,updated_by)
select distinct on (v.alias_text) v.alias_text,l.address_raw,meets_private.normalize_location_alias(v.alias_text),
  mu.id,l.country_code,v.venue,v.address,v.la,v.lo,l.event_id,true,'admin','admin'
  from v join public.municipalities mu on mu.name=v.nov
  join public.event_locations l on l.venue_name=v.alias_text and coalesce(l.municipality_id,l.source_municipality_id)=mu.id
  join public.events e on e.id=l.event_id and e.id=any(v_waiting)
 where not exists (select 1 from meets_private.location_alias_mappings x
   where x.alias_normalized=meets_private.normalize_location_alias(v.alias_text)
     and x.municipality_id=mu.id and x.country_code is not distinct from l.country_code)
 order by v.alias_text,e.date_from,e.id;
update public.event_locations l set venue_name=l.venue_name
  from meets_private.location_alias_mappings m
 where m.active and m.created_at=now() and l.verified_at is null
   and meets_private.normalize_location_alias(l.venue_name)=m.alias_normalized
   and coalesce(l.municipality_id,l.source_municipality_id)=m.municipality_id;

-- 3.
with v(event_id,venue,address,la,lo) as (values
  ('8c22f80e-6d6f-4177-a75e-ca4ab0feb4a2'::uuid,'Odzienas skolas sporta halle','"Odzienas pamatskola", Vietalvas pag., Aizkraukles nov., LV-5109',56.713300,25.727900),
  ('3f85612f-e27d-43cb-82e7-38cc976f1b57'::uuid,'Liepājas Olimpiskā centra vieglatlētikas manēža','Brīvības iela 55, Liepāja, LV-3401',56.521301,21.019350),
  ('cef3336d-badf-44cd-b6c2-aa41ac1d1c2d'::uuid,'Gulbenes novada Sporta centrs','Skolas iela 12A, Gulbene, Gulbenes nov., LV-4401',57.172252,26.766979),
  ('b028ae17-3cb5-4536-8022-16dde54dbc1a'::uuid,'Rēzeknes Olimpiskais centrs','Stacijas iela 30, Rēzekne, LV-4601',56.514330,27.352000),
  ('521c8910-646d-4902-9862-fa9cd9dbb696'::uuid,'Rīgas ielas posms no Cietokšņa ielas līdz Stacijas ielai','Rīgas iela (Cietokšņa–Stacijas), Daugavpils',55.870690,26.516800),
  ('714392f1-6463-42e2-9f8d-0dbc12d9475e'::uuid,'Rīgas ielas posms no Cietokšņa ielas līdz Stacijas ielai','Rīgas iela (Cietokšņa–Stacijas), Daugavpils',55.870690,26.516800),
  ('5615212e-3796-4377-bae8-d49a69487c18'::uuid,'Rīgas ielas posms no Cietokšņa ielas līdz Stacijas ielai','Rīgas iela (Cietokšņa–Stacijas), Daugavpils',55.870690,26.516800),
  ('45403b15-4a26-4dce-b7c3-ddad010d968e'::uuid,'Dobeles PIUAC un tiešsaistē','Brīvības iela 7, Dobele, Dobeles nov., LV-3701',56.625197,23.276252),
  ('4feb27e6-a0dd-42a4-8ac2-a97197029dd8'::uuid,'C. R. Jakobsoni Talumuuseum','Kurgja, Põhja-Pärnumaa vald, 87612 Pärnu maakond, Igaunija',58.663565,25.256065),
  ('a473a607-3065-4583-8493-6e693e7071cb'::uuid,'Kultuuriklubi Salong','Vanemuise tänav 19, 51003 Tartu, Tartu maakond, Igaunija',58.376138,26.721546),
  ('a710beb9-9537-4209-b88a-ed9a14e0c69b'::uuid,'Sakala Keskus','Tallinna tänav 5, 71020 Viljandi, Viljandi maakond, Igaunija',58.365500,25.596419),
  ('a4270ee9-3e97-4ce3-aaa2-e248885defe3'::uuid,'Tartu Ülikooli sporditeaduste ja füsioteraapia instituut','Ujula tänav 4, 51008 Tartu, Tartu maakond, Igaunija',58.387980,26.721430),
  ('ae89d1c8-f3e1-4fe8-878b-d34b07120aca'::uuid,'Vilniaus oro uosto Konferencijų centras','Rodūnios kelias 2B, 02189 Vilnius, Lietuva',54.643079,25.279605),
  ('8f0ae002-bef2-4d3f-882a-10446b8bb7c9'::uuid,'Rugāji','Kurmenes iela, Rugāji, Rugāju pag., Balvu nov., LV-4570',57.001688,27.130458),
  ('2a30612c-1eee-4fef-87e6-2bbb4c1a7492'::uuid,'Rugāji','Kurmenes iela, Rugāji, Rugāju pag., Balvu nov., LV-4570',57.001688,27.130458),
  ('dc8f96ef-c5ce-4ec4-a0e4-48f1f8cabdb1'::uuid,'Rugāji','Kurmenes iela, Rugāji, Rugāju pag., Balvu nov., LV-4570',57.001688,27.130458),
  ('50c4e4b4-4be9-469f-9c53-4adf69067bb3'::uuid,'Mācītājmuiža','"Mācītājmuiža", Praulienas pag., Madonas nov., LV-4825',56.833497,26.280862),
  ('c2d32873-da86-4e74-aec6-384b1eaf1038'::uuid,'Varakļānu pilsētas skvērs','1. maija laukums, Varakļāni, Madonas nov., LV-4838',56.609900,26.749330),
  ('ee081214-f2c6-4540-90a5-89f9dbb07255'::uuid,'Olaines peldbaseins','Stadiona iela 2, Olaine, Olaines nov., LV-2114',56.781664,23.934818),
  ('3b107b82-f229-4e25-aef6-aec03d933c0a'::uuid,'Pušas ciema teritorija','Puša, Pušas pag., Rēzeknes nov.',56.241784,27.212680),
  ('1b0da3fe-9f01-4488-bb29-74079c5a1df2'::uuid,'Laukums pie Ledus halles','Stadiona iela 3, Tukums, Tukuma nov.',56.966351,23.157721),
  ('2ee62584-d8a2-4568-ac7b-c8d9f4c20092'::uuid,'Valkas pilsētas kultūras nams (kino)','Emīla Dārziņa iela 8, Valka, Valkas nov., LV-4701',57.773988,26.018137),
  ('2ff19006-74ae-4e15-bf49-8d178894c26c'::uuid,'Brenguļu centrā','Pie halles "Kaimiņi", Brenguļi, Brenguļu pag., Valmieras nov.',57.546170,25.546210),
  ('09b4f422-d43a-4f57-906b-a4379b7e3bce'::uuid,'Mazsalacas pilsētas centrs','Mazsalaca, Valmieras nov., LV-4215',57.860670,25.055760)
)
update public.event_locations l
   set venue_name=v.venue,address_raw=v.address,address_normalized=v.address,
       venue_point=extensions.st_setsrid(extensions.st_makepoint(v.lo,v.la),4326)::extensions.geography,fallback_point=null,
       location_precision='venue',location_basis='event page',
       location_source=coalesce((select min(s.source_url) from public.event_sources s where s.event_id=v.event_id),'event page'),
       location_note='Vieta noteikta pēc pasākuma lapas un apstiprināta.',verified_at=now(),location_auto_place_id=null,
       geocode_query=null,geocode_candidates='[]'::jsonb,geocode_suggested_at=null
  from v where l.event_id=v.event_id and l.event_id=any(v_waiting);

-- The source's copy mark is not part of the name.
update public.events set title='Mobilais mamogrāfs Tukumā' where id='1b0da3fe-9f01-4488-bb29-74079c5a1df2' and title='Mobilais mamogrāfs Tukumā - Cloned';

perform meets_private.auto_publish_verified_imports();

select count(*) into v_left from public.events e where e.id=any(v_waiting) and e.status<>'published';
if v_left>0 then
  raise exception 'Not published: % of % (%)',v_left,cardinality(v_waiting),
    (select string_agg(e.title||' / '||coalesce(l.venue_name,'-')||' / '||coalesce(l.location_quality,'-'),'; ')
       from public.events e left join public.event_locations l on l.event_id=e.id
      where e.id=any(v_waiting) and e.status<>'published');
end if;
end
$migration$;