-- Latvian national volleyball team games from volejbols.lv (checked 24.12.2026).
-- The game pages name the hall with its country code: three games of 15.–17.01.2027 are
-- in "d'Coque "Gymnase" LUXEMBOURG (LUX)", but were stored as Latvian locations and
-- waited for review; three games of 22.–24.01.2027 are in Riga, "Olympic Sport Centre
-- Sport Hall RIGA (LAT)", and waited only for a place on the map.
-- From now on the importer leaves halls with another country code out
-- (isAbroadVenue in supabase/functions/_shared/volleyball.js), as it does with Baltic
-- towns abroad.

-- 1. Upcoming volleyball games in a hall abroad are taken off the review list (archived,
--    not deleted).
update public.events e
   set status='archived',
       last_change_summary='LVF: spēle ārzemēs (zāle ar citas valsts kodu)',
       updated_at=now()
 where e.import_key like 'volejbols.lv:%'
   and e.status in ('pending_review','published')
   and e.date_from>=(now() at time zone 'Europe/Riga')::date
   and exists(
     select 1 from public.event_locations l
      where l.event_id=e.id
        and coalesce(nullif(trim(l.venue_name),''),l.address_raw) ~ '\(([A-Z]{3})\)\s*$'
        and substring(coalesce(nullif(trim(l.venue_name),''),l.address_raw) from '\(([A-Z]{3})\)\s*$') not in ('LAT','LVA'));

-- 2. The Riga hall is the Olympic Sports Centre (Rimi Olimpiskais centrs, Grostonas iela 6B),
--    already a saved place. A saved mapping for the name volejbols.lv uses, without a local
--    government (new imports have none yet), so the next games there get the point on import.
do $migration$
declare
  v_alias_text constant text := 'Olympic Sport Centre Sport Hall RIGA (LAT)';
  v_alias_normalized text := meets_private.normalize_location_alias(v_alias_text);
  v_mapping_id uuid;
  v_sample uuid;
  v_event uuid;
  v_result jsonb;
begin
  select e.id into v_sample from public.events e
   join public.event_locations l on l.event_id=e.id
   where e.import_key like 'volejbols.lv:%'
     and meets_private.normalize_location_alias(coalesce(nullif(trim(l.venue_name),''),l.address_raw))=v_alias_normalized
   order by e.date_from limit 1;

  select id into v_mapping_id from meets_private.location_alias_mappings
   where alias_normalized=v_alias_normalized and municipality_id is null and country_code='LV' limit 1;

  if v_mapping_id is null then
    insert into meets_private.location_alias_mappings(
      alias_text, original_address_text, alias_normalized, municipality_id, country_code,
      canonical_venue_name, canonical_address_text, latitude, longitude, source_event_id,
      active, created_by, updated_by, deactivated_at)
    values (
      v_alias_text, v_alias_text, v_alias_normalized, null, 'LV',
      'Rimi Olimpiskais centrs',
      'Rimi Olimpiskais centrs, 6B, Grostonas iela, Skanste, Centra apkaime, Rīga, LV-1013, Latvija',
      56.9676635, 24.1246383, v_sample,
      true, 'admin', 'admin', null)
    returning id into v_mapping_id;
  end if;

  -- 3. The stored games get the point: writing the local government (Rīga) runs the
  --    saved-mapping trigger on each location; then each is published if it is ready.
  for v_event in
    select e.id from public.events e
      join public.event_locations l on l.event_id=e.id
     where e.import_key like 'volejbols.lv:%'
       and e.status='pending_review'
       and e.date_from>=(now() at time zone 'Europe/Riga')::date
       and l.verified_at is null
       and meets_private.normalize_location_alias(coalesce(nullif(trim(l.venue_name),''),l.address_raw))=v_alias_normalized
  loop
    update public.event_locations
       set municipality_id=(select m.id from public.municipalities m where m.name='Rīgas valstspilsēta')
     where event_id=v_event;
    v_result := meets_private.import_publish_if_ready(v_event);
    raise notice 'event %: %', v_event, v_result;
  end loop;
end
$migration$;
