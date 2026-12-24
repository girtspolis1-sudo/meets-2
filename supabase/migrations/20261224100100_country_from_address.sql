-- UX audit 24.12., round 4.2: events abroad carry their country.
--
-- 24.12.: 55 published games (the coming ones) had an address ending in «Igaunija» or
-- «Lietuva» but country LV (30) or none (25), so they counted as Latvian events. The country
-- now follows the end of the address when the point is clearly outside Latvia, or there is
-- none. Within 500 m of the stored border (Valka/Valga) a Latvian event stays Latvian:
-- FK Valka's games are Latvian games (decided 24.12.2026), though the geocoder ends their
-- address with «Valga … Igaunija» (meets_private.point_matches_country,
-- 20261224100000_point_country_guard.sql).
-- The same rule runs on every later write (trigger a_country_from_address_before_write, the
-- first BEFORE trigger), so the next import does not file them under LV again.
-- No event is deleted; only country_code changes.

create or replace function meets_private.country_from_address_before_write()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_country text;
  v_point extensions.geography;
begin
  v_country := meets_private.country_from_address(new.address_raw);
  if v_country is null or v_country = 'LV' or coalesce(nullif(upper(btrim(new.country_code)), ''), 'LV') <> 'LV' then
    return new;
  end if;
  v_point := coalesce(new.venue_point, new.fallback_point);
  -- A point in Latvia or within 500 m of its border, with a foreign address: left as it is
  -- (in Latvia: for review; at the border: FK Valka in Valka/Valga stays Latvian).
  if v_point is not null and meets_private.point_matches_country(
       'LV',
       extensions.st_y(v_point::extensions.geometry),
       extensions.st_x(v_point::extensions.geometry)) then
    return new;
  end if;
  new.country_code := v_country;
  return new;
end
$$;

comment on function meets_private.country_from_address_before_write() is
  'BEFORE INSERT/UPDATE on public.event_locations: an address ending in Igaunija/Lietuva sets EE/LT when there is no point or it is clearly outside Latvia (not within 500 m of its border).';

drop trigger if exists a_country_from_address_before_write on public.event_locations;
create trigger a_country_from_address_before_write
  before insert or update of address_raw, country_code, venue_point, fallback_point on public.event_locations
  for each row execute function meets_private.country_from_address_before_write();

-- The rows of today: every location (published or not, past ones too) by the same rule.
update public.event_locations l
   set country_code = meets_private.country_from_address(l.address_raw)
 where coalesce(nullif(upper(btrim(l.country_code)), ''), 'LV') = 'LV'
   and meets_private.country_from_address(l.address_raw) in ('EE', 'LT')
   and (l.map_point is null or not meets_private.point_matches_country(
         'LV',
         extensions.st_y(l.map_point::extensions.geometry),
         extensions.st_x(l.map_point::extensions.geometry)));

-- The other way, one game: «Audentes U13S – RBS Pārdaugava/Kolibri U13S» is played in Rīga
-- (Rīdzene, address «… Rīga, LV-1012, Latvija», point 12,7 km inside Latvia) but was filed
-- under EE. Only this event: a foreign country with a Latvian point is otherwise left for
-- review (the guard catches wrong mappings, as the Kaunas concert's).
update public.event_locations
   set country_code = 'LV'
 where event_id = '06540b6e-705e-4e4c-8c4d-aa91d6b0534c'
   and country_code = 'EE'
   and meets_private.country_from_address(address_raw) = 'LV';
