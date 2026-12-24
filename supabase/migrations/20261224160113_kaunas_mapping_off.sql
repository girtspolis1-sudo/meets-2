-- UX audits 24.12., 0. kārta: koncerts Kauņā (7471c186, 25.12.) kartē bija Augšdaugavas novadā.
--
-- Admin kartējums 66ebf536-… (02.12.) piesaistīja vispārīgu nosaukumu «Evangelical Lutheran
-- Church» ar valsti LT baznīcas drupām Latvijā (55.7475, 26.3117), un trigeris
-- zz_apply_saved_location_mapping_before_write to piemēro katram tāda paša nosaukuma
-- pasākumam Lietuvā. Kartējumu izslēdz; pasākumiem, kas to izmanto (publicētais koncerts un
-- tā arhivētais dublikāts), atjauno avota adresi (tā pati, kas Fienta lapā:
-- «Muitinės gatvė 8, 44280 Kaunas, Kauno apskritis») un noņem punktu: kartē tie vairs nav,
-- pasākuma lapā adrese ir. Koordinātas netiek izdomātas. Pasākumi netiek dzēsti.
update meets_private.location_alias_mappings
   set active = false,
       deactivated_at = now(),
       updated_at = now(),
       updated_by = 'migration: LT adrese ar punktu Latvijā'
 where id = '66ebf536-54a0-4ba1-867b-5a68f68e786f'
   and active;

-- location_source mainās (vairs nav «admin mapping:…»), tāpēc kartējuma trigeris to atpakaļ
-- nepiemēro; automātiskās vietas trigeris ārpus Latvijas neko nedara.
update public.event_locations l
   set address_raw = m.original_address_text,
       address_normalized = m.original_address_text,
       venue_point = null,
       fallback_point = null,
       location_precision = 'unresolved',
       location_basis = null,
       location_source = 'migration:kaunas-mapping-off',
       location_note = null,
       verified_at = null,
       country_code = 'LT',
       municipality_id = null
  from meets_private.location_alias_mappings m
 where m.id = '66ebf536-54a0-4ba1-867b-5a68f68e786f'
   and l.location_source = 'admin mapping:' || m.id::text
   and nullif(btrim(m.original_address_text), '') is not null;
