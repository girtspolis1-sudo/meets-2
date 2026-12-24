-- The first Ventspils import (08.12.2026) added the LJBL girls' game Ventspils "Spars" – Mārupes NSS
-- (U-19) on 20.12.2026 at 12:30, which the basketball import already has at 11:00. The sports-twin
-- check now allows hours up to three apart (nearTime), so later runs skip such games; this archives
-- the one already added. Its import key stays, so the weekly run keeps updating it as archived.
update public.events
set status = 'archived', updated_at = now(),
    last_change_summary = 'Duplicate of the basketball league import (same game, other hour)'
where import_key = 'ventspils.lv:/notikumi/sports/latvijas-jaunatnes-basketbola-ligas-spele-meitenem-ventspils-spars-marupes-nss-u-19-vec-gr:2026-12-20'
  and status <> 'archived';
