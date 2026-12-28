-- Floorball games were last read on 25.11.2026 (the import is paused, floorball.lv closes /ajax/ to
-- robots), so a moved game still shows its old time. Until the union gives permission, upcoming
-- games say so. The importer writes the description anew, so the note goes away by itself
-- when it runs again.
update public.events
   set description=description||'. Spēles laiks nolasīts 25.11.2026. un kopš tā nav atjaunots. Pirms došanās pārbaudi floorball.lv.'
 where import_key like 'floorball.lv:%'
   and date_from>=(now() at time zone 'Europe/Riga')::date
   and status in ('published','pending_review')
   and description not like '%nav atjaunots%';
