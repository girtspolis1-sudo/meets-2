-- 1) kalendars.liepaja.lv lists an evening that ends after midnight on two days in a row with the same
-- event id and hour (31.12. 22.00 and 01.01. 22.00, "22.00–03.00" on its page). The import now leaves the
-- second day out (nightTails, endsAfterMidnight in supabase/functions/_shared/city-events.js); this
-- archives the second days it had already added. Each page was read on 24.12.2026: the hours end after
-- midnight. The ball at "Wiktorija" (51609) is no longer listed on 01.01. at all.
-- 2) Two events that their sources list twice, approved for rejection on 24.12.2026.
-- Imports set the status only of a new event, so these stay archived.
update public.events
set status = 'archived', updated_at = now(),
    last_change_summary = 'Second day of an evening that ends after midnight (kalendars.liepaja.lv)'
where status in ('pending_review','published')
  and import_key in (
    'kalendars.liepaja.lv:/e/51571:2026-12-25', -- Elpub
    'kalendars.liepaja.lv:/e/51572:2026-12-26', -- Elpub
    'kalendars.liepaja.lv:/e/51573:2026-12-27', -- Elpub
    'kalendars.liepaja.lv:/e/51574:2027-01-01', -- Elpub
    'kalendars.liepaja.lv:/e/51575:2027-01-02', -- Elpub
    'kalendars.liepaja.lv:/e/51576:2027-01-03', -- Elpub
    'kalendars.liepaja.lv:/e/51634:2027-01-01', -- Fontaine Palace
    'kalendars.liepaja.lv:/e/51516:2027-01-01', -- Cukurfabrik
    'kalendars.liepaja.lv:/e/51589:2027-01-01', -- Pastnieka māja
    'kalendars.liepaja.lv:/e/51609:2027-01-01', -- Wiktorija
    'kalendars.liepaja.lv:/e/50755:2027-01-24', -- Karostas kamerzāle
    'kalendars.liepaja.lv:/e/50955:2027-01-24', -- Cukurfabrik
    'kalendars.liepaja.lv:/e/50956:2027-01-24', -- Rožu laukums
    'kalendars.liepaja.lv:/e/51200:2027-01-24'  -- SVENTĀJA
  );

update public.events
set status = 'archived', updated_at = now(),
    last_change_summary = 'Duplicate: the source lists the same event twice'
where status in ('pending_review','published')
  and import_key in (
    -- Birzuļu Tautas nams, 30.12.2026 13:00: the other entry has the description
    '8110b209d9f1e92365f4e8e06b3fa6b2d5a13801c25ff531076d028a762126d2',
    -- Livonijas ordeņa pils, 28.01.2027: opening of the exhibition "Cepuri nost!"
    'ventspils.lv:/notikumi/izklaide/izstades-cepuri-nost-galvassegas-kurzeme-atklasana-2:2027-01-28'
  );
