-- Places in Latvia (claude/vietas_gaidosas_2026-12-25.md), after the owner's "jā":
-- 1. approved places that stood in the wrong town (Smiltene cinema in Gaujiena, Bauska culture centre in Uzvara …);
-- 2. 45 places of waiting events, saved as reusable mappings like the admin button "Apstiprināt" does;
-- 3. 52 events whose hall is on their event page while the feed gave only the town or parish.
-- Points: the State Address Register, the culture institutions list (kulturasdati.lv), OpenStreetMap or a place already
-- approved. The trigger zz_apply_saved_location_mapping_before_write puts a mapping on each location that is written.

do $migration$
begin
-- 1.
with v(alias_text,nov,wrong,address,la,lo) as (values
  ('Smiltenes novada Kultūras centra kino zāle','Smiltenes novads','Gaujiena','Gaujas iela 1, Smiltene, Smiltenes nov., LV-4729',57.422793,25.902816),
  ('Smiltenes novada Kultūras centra kino zāle, Gaujas ielā 1','Smiltenes novads','Gaujiena','Gaujas iela 1, Smiltene, Smiltenes nov., LV-4729',57.422793,25.902816),
  ('Smiltenes evaņģēliski luteriskā baznīca','Smiltenes novads','Palsmane','Baznīcas laukums 1, Smiltene, Smiltenes nov., LV-4729',57.423637,25.905065),
  ('Bauskas Kultūras centrs','Bauskas novads','Uzvara','Kalna iela 18, Bauska, Bauskas nov., LV-3901',56.408694,24.185668),
  ('Pildas Kultūras nams','Ludzas novads','Ņukšu','Liepu iela 3, Pilda, Pildas pag., Ludzas nov., LV-5733',56.407328,27.744538),
  ('Rušonas Kultūras nams','Preiļu novads','Gaiļmuiža','Aglonas iela 2, Aglonas stacija, Rušonas pag., Preiļu nov., LV-5329',56.177040,26.892490),
  ('Allažu bibliotēka','Siguldas novads','Birzes iela 4, Sigulda','Birzes iela 4, Allaži, Allažu pag., Siguldas nov., LV-2154',57.064046,24.840352),
  ('Gulbenes novada bibliotēka','Gulbenes novads','Oskara Kalpaka iela, ','O. Kalpaka iela 60A, Gulbene, Gulbenes nov., LV-4401',57.172500,26.763163)
)
  update meets_private.location_alias_mappings m
     set canonical_address_text=v.address,latitude=v.la,longitude=v.lo,updated_at=now(),updated_by='admin'
    from v join public.municipalities mu on mu.name=v.nov
   where m.active and m.alias_text=v.alias_text and m.municipality_id=mu.id and m.canonical_address_text like '%'||v.wrong||'%';
update public.event_locations l set venue_name=l.venue_name
  from meets_private.location_alias_mappings m
 where l.location_source='admin mapping:'||m.id and m.active and m.updated_at=now() and l.address_raw is distinct from m.canonical_address_text;

-- 2.
with v(alias_text,nov,address,la,lo) as (values
  ('Ropažu baznīca','Ropažu novads','Ropaži, Ropažu pag., Ropažu nov., LV-2135',56.973378,24.632433),
  ('Krimuldas Evaņģēliski luteriskā baznīca','Siguldas novads','Krimuldas pag., Siguldas nov.',57.163600,24.768700),
  ('Krodziņš “Elpub”','Liepājas valstspilsēta','Friča Brīvzemnieka iela 32, Liepāja, LV-3401',56.509941,21.009587),
  ('Mūzikas klubs "Fontaine Palace"','Liepājas valstspilsēta','Dzirnavu iela 4, Liepāja, LV-3401',56.512548,21.010246),
  ('Viesnīca "Promenade Hotel"','Liepājas valstspilsēta','Vecā ostmala 40, Liepāja, LV-3401',56.512412,21.011550),
  ('Kungu ielas radošais kvartāls','Liepājas valstspilsēta','Kungu iela, Liepāja, LV-3401',56.505944,21.015168),
  ('Sporta zāle "Daugava"','Liepājas valstspilsēta','Skolas iela 9, Liepāja, LV-3401',56.509412,21.016452),
  ('Liepājas Olimpiskā centra vieglatlētikas manēža','Liepājas valstspilsēta','Brīvības iela 55, Liepāja, LV-3401',56.521301,21.019350),
  ('Veselavas pagasta bibliotēka','Cēsu novads','"Viesturi", Veselava, Veselavas pag., Cēsu nov., LV-4116',57.290110,25.477450),
  ('Beverīnas iela 3','Valkas novads','Beverīnas iela 3, Valka, Valkas nov., LV-4701',57.772742,26.015738),
  ('Valkas-Valgas Dvīņu pilsētas centrs','Valkas novads','Raiņa iela 2B, Valka, Valkas nov., LV-4701',57.776388,26.024524),
  ('Bauska, Bauskas novada Bērnu un jaunatnes sporta skolas halle','Bauskas novads','Pilskalna iela 26, Bauska, Bauskas nov., LV-3901',56.401963,24.186685),
  ('Gailīšu pagasts, Uzvaras pamatskola','Bauskas novads','Kamardes iela 1, Uzvara, Gailīšu pag., Bauskas nov., LV-3931',56.317851,24.258537),
  ('K. Valdemāra ielā 1','Daugavpils valstspilsēta','Krišjāņa Valdemāra iela 1, Daugavpils, LV-5401',55.866704,26.516851),
  ('Sākums Vienības laukumā','Daugavpils valstspilsēta','Vienības laukums, Daugavpils',55.871282,26.516047),
  ('Amatu māja','Ventspils valstspilsēta','Skolas iela 3, Ventspils, LV-3601',57.397556,21.566224),
  ('Kultūras centrs','Ventspils valstspilsēta','Kuldīgas iela 18, Ventspils, LV-3601',57.395012,21.567587),
  ('H.Dorbes memoriālais muzejs','Ventspils valstspilsēta','Ērgļu iela 1, Ventspils, LV-3601',57.373236,21.571904),
  ('Liepnas bibliotēka','Alūksnes novads','Liepna, Liepnas pag., Alūksnes nov., LV-4354',57.344770,27.467560),
  ('Mārkalnes bibliotēka','Alūksnes novads','"Pūcīte", Mārkalne, Mārkalnes pag., Alūksnes nov., LV-4351',57.491130,27.190130),
  ('Bejas bibliotēka','Alūksnes novads','"Bejas skola", Beja, Jaunalūksnes pag., Alūksnes nov., LV-4350',57.397000,27.212380),
  ('Jaunannas tautas nama Mazā zāle','Alūksnes novads','"Zīles", Jaunanna, Jaunannas pag., Alūksnes nov., LV-4340',57.281230,27.071290),
  ('Kaunatas pagasta Dubuļu tautas nams','Rēzeknes novads','Ķiršu iela 9, Dubuļi, Kaunatas pag., Rēzeknes nov., LV-4616',56.259316,27.614273),
  ('Rēzeknes novada pašvaldība','Rēzeknes novads','Rēzeknes novada pašvaldība, Rēzekne, LV-4601',56.507548,27.330170),
  ('Matīšu pamatskolas sporta zālē','Valmieras novads','Skolas iela 22, Matīši, Matīšu pag., Valmieras nov., LV-4210',57.694990,25.151957),
  ('Mazsalacas Romas katoļu draudzē','Valmieras novads','Rīgas iela 14, Mazsalaca, Valmieras nov., LV-4215',57.857328,25.053607),
  ('Rubenes bibliotēkā','Valmieras novads','Nākotnes iela 2, Rubene, Kocēnu pag., Valmieras nov., LV-4227',57.468717,25.256649),
  ('Mūrmuižas bibliotēkā','Valmieras novads','"Stallis", Mūrmuiža, Kauguru pag., Valmieras nov., LV-4224',57.474460,25.489450),
  ('Valmieras 5. vidusskolā','Valmieras novads','Raiņa iela 3, Valmiera, Valmieras nov., LV-4201',57.540835,25.423705),
  ('J. Daliņa stadiona 3. stāva zāle , Daliņa iela 2, Valmiera','Valmieras novads','Jāņa Daliņa iela 2, Valmiera, Valmieras nov., LV-4201',57.540173,25.438914),
  ('Pāvilostas pilsētas bibliotēka, Pāvilosta','Dienvidkurzemes novads','Dzintaru iela 73, Pāvilosta, Dienvidkurzemes nov., LV-3466',56.887049,21.190969),
  ('Latvijas Kara muzeja filiāle „Ziemassvētku kauju muzejs”','Jelgavas novads','"Mangaļi", Valgundes pag., Jelgavas nov., LV-3017',56.830010,23.701890),
  ('Jelgavas novada pašvaldība, Pasta iela 37, Jelgava, LV-3001','Jelgavas novads','Pasta iela 37, Jelgava, LV-3001',56.651191,23.723043),
  ('Daugava Ice Hall','Rīgas valstspilsēta','Augšiela 1, Rīga, LV-1009',56.953304,24.159394),
  ('Hanzas Perons','Rīgas valstspilsēta','Hanzas iela 16A, Rīga, LV-1045',56.963505,24.107594),
  ('WonderWorld Museum, Brīvības iela 109, Centra rajons, Rīga, LV-1001',null,'Brīvības iela 109, Rīga, LV-1001',56.962316,24.134599),
  ('O.Kalpaka Rīgas Tautas daiļamatu pamatskolas sporta komplekss',null,'Skrindu iela 1, Rīga, LV-1003',56.944978,24.131242),
  ('Koprades laboratorijas Siguldas dzelzceļa stacijas laukumā','Siguldas novads','Ausekļa iela 6, Sigulda, Siguldas nov., LV-2150',57.153208,24.854113),
  ('Olaines 1. vidusskola','Olaines novads','Zeiferta iela 4, Olaine, Olaines nov., LV-2114',56.787904,23.941872),
  ('Kuldīga, Kaļķu ielas kvartāls','Kuldīgas novads','Kaļķu iela, Kuldīga, Kuldīgas nov., LV-3301',56.972543,21.969463),
  ('Kuldīgas novada Bērnu un jauniešu centrs','Kuldīgas novads','Kuldīga, Kuldīgas nov., LV-3301',56.969984,21.968606),
  ('Bebrenes muiža','Augšdaugavas novads','"Bebrenes muiža", Bebrene, Bebrenes pag., Augšdaugavas nov., LV-5439',56.068031,26.131293),
  ('Atpūtas māja “Dubezers”','Augšdaugavas novads','Atpūtas bāze "Dubezers", Augšdaugavas nov.',55.980722,26.258811),
  ('O.Kalpaka iela 60','Gulbenes novads','O. Kalpaka iela 60, Gulbene, Gulbenes nov., LV-4401',57.172814,26.762694),
  ('Dzelzavas pagasta bibliotēkas pakalpojumu sniegšanas vietā Aizpurvē','Madonas novads','Bērzu iela 13A, Aizpurve, Dzelzavas pag., Madonas nov., LV-4873',56.978808,26.423380)
)
insert into meets_private.location_alias_mappings(alias_text,original_address_text,alias_normalized,municipality_id,country_code,
  canonical_venue_name,canonical_address_text,latitude,longitude,source_event_id,active,created_by,updated_by)
select distinct on (v.alias_text) v.alias_text,l.address_raw,meets_private.normalize_location_alias(v.alias_text),
  coalesce(l.municipality_id,l.source_municipality_id),l.country_code,v.alias_text,v.address,v.la,v.lo,l.event_id,true,'admin','admin'
  from v left join public.municipalities mu on mu.name=v.nov
  join public.event_locations l on l.venue_name=v.alias_text and coalesce(l.municipality_id,l.source_municipality_id) is not distinct from mu.id
  join public.events e on e.id=l.event_id and e.status='pending_review'
 where not exists (select 1 from meets_private.location_alias_mappings x
   where x.alias_normalized=meets_private.normalize_location_alias(v.alias_text)
     and x.municipality_id is not distinct from mu.id and x.country_code is not distinct from l.country_code)
 order by v.alias_text,e.date_from,e.id;
update public.event_locations l set venue_name=l.venue_name
  from meets_private.location_alias_mappings m
 where m.active and m.created_at=now() and l.verified_at is null
   and meets_private.normalize_location_alias(l.venue_name)=m.alias_normalized
   and coalesce(l.municipality_id,l.source_municipality_id) is not distinct from m.municipality_id;

-- 3. The place of one event, not of the town: no mapping is saved.
with v(event_id,venue,address,la,lo) as (values
  ('7b5a2123-2c8e-4428-b9bf-bcfc2a9a7af8'::uuid,'Skaistkalnes tautas nams','Kurmenes iela 1, Skaistkalne, Skaistkalnes pag., Bauskas nov., LV-3924',56.379540,24.648650),
  ('e89c2f77-722d-43ad-9005-1e3b79feef21'::uuid,'Kurmenes tautas nams','"Pagastmāja", Kurmene, Kurmenes pag., Bauskas nov., LV-5115',56.421360,24.823470),
  ('fe093c57-d256-467e-ab6a-0797b56c846a'::uuid,'Kurmenes tautas nams','"Pagastmāja", Kurmene, Kurmenes pag., Bauskas nov., LV-5115',56.421360,24.823470),
  ('c436b118-6dd5-49ed-926c-284832fc711a'::uuid,'Codes pamatskola','Codes pag., Bauskas nov., LV-3910',56.468379,24.215829),
  ('713cdb2f-4c5b-49d8-afb8-747e45addb0a'::uuid,'Codes pamatskola','Codes pag., Bauskas nov., LV-3910',56.468379,24.215829),
  ('5a187204-c8f9-445f-b65f-dfeb0a5c3930'::uuid,'DFC "Strēlnieki"','Parka iela 1, Strēlnieki, Mežotnes pag., Bauskas nov., LV-3926',56.502053,24.082133),
  ('52069d81-a1f5-4769-8807-df51e69c524f'::uuid,'Vecsaules saieta nams "Klētnieki"','"Klētnieki", Vecsaule, Vecsaules pag., Bauskas nov., LV-3932',56.432460,24.341680),
  ('42e6cde9-5db4-474f-a942-80605189475a'::uuid,'DFC "Strēlnieki"','Parka iela 1, Strēlnieki, Mežotnes pag., Bauskas nov., LV-3926',56.502053,24.082133),
  ('a7850108-8ab2-47ed-bcc8-82c6ab7cf678'::uuid,'Rundāles Multifunkcionālais centrs','Pilsrundāle, Rundāles pag., Bauskas nov., LV-3921',56.427079,23.983712),
  ('b9dec357-7d8e-44f0-9f97-c7a2102306b8'::uuid,'Misas tautas nams','"Tautas nams Misā", Misa, Vecumnieku pag., Bauskas nov., LV-3906',56.588680,24.395950),
  ('3c562c0e-dddf-4607-99fe-63d6e93a64d7'::uuid,'Misas tautas nams','"Tautas nams Misā", Misa, Vecumnieku pag., Bauskas nov., LV-3906',56.588680,24.395950),
  ('f50f1cfe-777b-4f69-9e07-1da56b803d1f'::uuid,'Bārbeles tautas nams','Bauskas iela 2, Bārbele, Bārbeles pag., Bauskas nov., LV-3905',56.452425,24.596362),
  ('a1ce2a04-b869-4445-9a33-aa6096dffc8f'::uuid,'Vecumnieku tautas nams','Rīgas iela 5, Vecumnieki, Vecumnieku pag., Bauskas nov., LV-3933',56.606964,24.521713),
  ('15994652-ee8a-4861-94a3-c9e0c12b3b47'::uuid,'Vecumnieku sporta skola','Rīgas iela 45, Vecumnieki, Vecumnieku pag., Bauskas nov., LV-3933',56.596027,24.532960),
  ('24a443b2-db9e-42ab-a00e-a42e5ec772b0'::uuid,'Vecumnieku sporta skola','Rīgas iela 45, Vecumnieki, Vecumnieku pag., Bauskas nov., LV-3933',56.596027,24.532960),
  ('bd33b89f-6260-4e84-a78c-22c362fbaedd'::uuid,'Vecumnieku sporta skola','Rīgas iela 45, Vecumnieki, Vecumnieku pag., Bauskas nov., LV-3933',56.596027,24.532960),
  ('5cf23346-22ad-4893-bf4c-558ca0368256'::uuid,'Bārbeles tautas nams','Bauskas iela 2, Bārbele, Bārbeles pag., Bauskas nov., LV-3905',56.452425,24.596362),
  ('f2ea0a7c-a485-44af-adec-c1c313352c42'::uuid,'Vecumnieku tautas nams','Rīgas iela 5, Vecumnieki, Vecumnieku pag., Bauskas nov., LV-3933',56.606964,24.521713),
  ('c4f836b1-e4a1-42aa-b521-d3f4a71cf3ba'::uuid,'Valles bibliotēka','Liepu iela 15, Valle, Valles pag., Bauskas nov., LV-5106',56.513800,24.720180),
  ('6a38f46d-7305-4cd9-8a95-c69a170eb52a'::uuid,'Vecumnieku sporta skola','Rīgas iela 45, Vecumnieki, Vecumnieku pag., Bauskas nov., LV-3933',56.596027,24.532960),
  ('1630ae37-0ee2-474f-b18e-53cee7f3dfb4'::uuid,'Iecavas kultūras nams','Rīgas iela 18, Iecava, Bauskas nov., LV-3913',56.597019,24.196584),
  ('3134e0af-283c-414d-b458-6a329696039a'::uuid,'Bauskas rātslaukums','Rātslaukums, Bauska, Bauskas nov., LV-3901',56.410376,24.185797),
  ('966dc1b6-40bc-4666-acbd-49b675ca4997'::uuid,'Lejasciema kultūras nams','Rīgas iela 20B, Lejasciems, Lejasciema pag., Gulbenes nov., LV-4412',57.278107,26.573193),
  ('4f078037-6062-4e88-9e21-ec9ddd8328b5'::uuid,'Lejasciema kultūras nams','Rīgas iela 20B, Lejasciems, Lejasciema pag., Gulbenes nov., LV-4412',57.278107,26.573193),
  ('4d2a2be3-159a-43d6-a168-c5243558f67d'::uuid,'Lizuma kultūras nams','"Klintis", Lizums, Lizuma pag., Gulbenes nov., LV-4425',57.191890,26.369230),
  ('240192b6-05c7-464c-8e9b-07aa50a269d9'::uuid,'Lizuma kultūras nams','"Klintis", Lizums, Lizuma pag., Gulbenes nov., LV-4425',57.191890,26.369230),
  ('943631b3-d3d8-45f0-b0ce-362973b840ec'::uuid,'Gulbenes novada kultūras centrs','O. Kalpaka iela 60, Gulbene, Gulbenes nov., LV-4401',57.172814,26.762694),
  ('ed69f6f3-ca58-4de2-950c-007cb3f29801'::uuid,'Gulbenes novada kultūras centrs','O. Kalpaka iela 60, Gulbene, Gulbenes nov., LV-4401',57.172814,26.762694),
  ('0bbff43f-56ac-4359-bbf1-72431c82348a'::uuid,'Gulbenes ev. lut. baznīca','Brīvības iela 15, Gulbene, Gulbenes nov., LV-4401',57.161832,26.757514),
  ('e7c90412-2a1e-4109-aafa-a6bada9b39aa'::uuid,'Stāmerienas tautas nams','"Stāmerienas klubs", Vecstāmeriena, Stāmerienas pag., Gulbenes nov., LV-4406',57.214990,26.893440),
  ('46472e64-3eb2-4c3f-af59-797d3ad573ad'::uuid,'Jaungulbenes tautas nams','"Kokles", Gulbītis, Jaungulbenes pag., Gulbenes nov., LV-4420',57.077130,26.634880),
  ('199c3b1d-bea8-404a-948d-5e94734901b6'::uuid,'Litenes tautas nams','"Pagastnams 1", Litene, Litenes pag., Gulbenes nov., LV-4405',57.190720,27.027100),
  ('f70ab8eb-2e07-40c6-b9eb-04b658d70e2d'::uuid,'Stāķu pamatskola','"Stāķi 7", Stāķi, Stradu pag., Gulbenes nov., LV-4417',57.133620,26.732110),
  ('ad3e5a3c-f329-4dca-80dd-613a948ecd38'::uuid,'Galgauskas kultūras nams','Veišu iela 2, Galgauska, Galgauskas pag., Gulbenes nov., LV-4428',57.165980,26.554290),
  ('7e24264b-5094-462f-964f-b7affdf4d1d4'::uuid,'Litenes tautas nams','"Pagastnams 1", Litene, Litenes pag., Gulbenes nov., LV-4405',57.190720,27.027100),
  ('08e9637b-77d6-43b1-a5a2-34a11e3d2185'::uuid,'Staru kultūras nams','Dārza iela 17, Stari, Daukstu pag., Gulbenes nov., LV-4417',57.116560,26.729750),
  ('c11b0670-f674-452f-af82-af27e4c333a0'::uuid,'Tirzas kultūras nams','"Biedrības nams", Tirza, Tirzas pag., Gulbenes nov., LV-4424',57.140040,26.413180),
  ('c9877a04-ecce-447c-8f3f-8b4527a8c3ba'::uuid,'Ciemupes tautas nams','Liepu gatve 12, Ciemupe, Ogresgala pag., Ogres nov., LV-5001',56.778720,24.647600),
  ('e07e4d18-fec5-4048-8d30-dd44800fdcb5'::uuid,'Ciemupes bibliotēka','Liepu gatve 12, Ciemupe, Ogresgala pag., Ogres nov., LV-5001',56.778720,24.647600),
  ('397c72ca-259e-4972-853b-1554e30a51fc'::uuid,'Rembates tautas nams','Lielvārdes iela 3, Rembate, Rembates pag., Ogres nov., LV-5016',56.755300,24.783180),
  ('9b4167ac-6f0d-4365-8611-8f054c01cc1d'::uuid,'Krapes tautas nams','"Pagasta padomes ēka", Krape, Krapes pag., Ogres nov., LV-5012',56.742740,25.126040),
  ('ba9d7b85-f0ca-4686-82f7-bee7841f71b3'::uuid,'Krapes tautas nams','"Pagasta padomes ēka", Krape, Krapes pag., Ogres nov., LV-5012',56.742740,25.126040),
  ('2259b4e8-ed17-44f4-8490-1ef1223411fa'::uuid,'Lēdmanes tautas nams','"Aivas", Lēdmane, Lēdmanes pag., Ogres nov., LV-5011',56.769030,24.999800),
  ('8e06238b-f016-49fb-9e1f-0ab9e6d3e60f'::uuid,'Tīnūžu tautas nams','"Kraujas", Tīnūži, Tīnūžu pag., Ogres nov., LV-5015',56.867960,24.570240),
  ('4be2a8b0-c41b-49a9-85ad-8890d1898479'::uuid,'Mērsraga sporta zāle','Skolas iela 8, Mērsrags, Mērsraga pag., Talsu nov., LV-3284',57.344622,23.111034),
  ('a958b9c7-45fe-4853-a256-1cb8550af0bc'::uuid,'Mērsraga sporta zāle','Skolas iela 8, Mērsrags, Mērsraga pag., Talsu nov., LV-3284',57.344622,23.111034),
  ('ad2bd6fc-71df-4102-ac21-003d3b210e91'::uuid,'Mērsraga sporta zāle','Skolas iela 8, Mērsrags, Mērsraga pag., Talsu nov., LV-3284',57.344622,23.111034),
  ('3e67fa51-7602-4e41-98e2-2cb0d73e28cc'::uuid,'Mērsraga sporta zāle','Skolas iela 8, Mērsrags, Mērsraga pag., Talsu nov., LV-3284',57.344622,23.111034),
  ('2334c6a2-d393-4c92-91b2-b9e12a2f28be'::uuid,'Aknīstes daudzfunkcionālais laukums','Skolas iela 2A, Aknīste, Jēkabpils nov., LV-5208',56.162701,25.742416),
  ('095830e1-d9aa-4ef5-8129-7ba8d6e7f1ef'::uuid,'Zemītes tautas nams','"Cerības", Zemīte, Zemītes pag., Tukuma nov., LV-3135',56.926720,22.793750),
  ('84c1c2fb-dd53-46ad-8b0a-9dbba20a81c4'::uuid,'Lapmežciema muzejs','Liepu iela 4, Lapmežciems, Lapmežciema pag., Tukuma nov., LV-3118',57.000740,23.512200),
  ('c766c3d1-6abe-4671-8c58-9415282e4460'::uuid,'Engures pagasta pārvalde','Jūras iela 85, Engure, Engures pag., Tukuma nov., LV-3113',57.162329,23.226540)
)
update public.event_locations l
   set venue_name=v.venue,address_raw=v.address,address_normalized=v.address,
       venue_point=extensions.st_setsrid(extensions.st_makepoint(v.lo,v.la),4326)::extensions.geography,fallback_point=null,
       location_precision='venue',location_basis='event page',
       location_source=coalesce((select min(s.source_url) from public.event_sources s where s.event_id=v.event_id),'event page'),
       location_note='Vieta nolasīta no pasākuma lapas un apstiprināta.',verified_at=now(),location_auto_place_id=null,
       geocode_query=null,geocode_candidates='[]'::jsonb,geocode_suggested_at=null
  from v where l.event_id=v.event_id;

perform meets_private.auto_publish_verified_imports();
end
$migration$;
