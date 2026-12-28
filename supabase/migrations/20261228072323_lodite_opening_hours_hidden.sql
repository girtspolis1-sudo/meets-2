-- kalendars.liepaja.lv lists the opening hours of the shooting range "Lodīte" as events named after the range, next to its
-- amateur tournaments on the same days. The owner asked on 2026-12-28 to hide the hours and keep only the tournaments.
-- Imports set the status only of a new event, so these stay archived.
update public.events
set status = 'archived', updated_at = now(),
    last_change_summary = 'Opening hours of a venue, not an event (kalendars.liepaja.lv)'
where status in ('pending_review','published')
  and import_key in (
    'kalendars.liepaja.lv:/e/51696:2026-12-30',
    'kalendars.liepaja.lv:/e/51698:2026-12-31',
    'kalendars.liepaja.lv:/e/51700:2027-01-02',
    'kalendars.liepaja.lv:/e/51703:2027-01-03'
  );