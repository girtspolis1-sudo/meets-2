-- An event page on a server that holds no catalogue copy reads only what the page shows,
-- instead of the whole light catalogue (about 3.5 MB).
--
-- Why: in the 24 hours to 15 Dec 06:40 UTC the servers read meets_public_catalog_light()
-- 231 times; 193 of those reads fell in the same 5 seconds as an event page's own reads
-- (control windows 60 s and 300 s later: 35 and 43), so about 80% come from event pages
-- rendered on new server instances (crawlers).
--
-- 1. meets_public_event_page(key, today): the event as the site would find it in its
--    catalogue (full id or the first 8 characters of the id; the first shown event in
--    catalogue order between today and three months ahead) with its full record (or,
--    when it is not current, the ended event from meets_public_ended_event), and
--    the light rows (meets_private.light_catalog_rows) its page picks from:
--    - day: events in the same municipality on the event's day (today when it has
--      started), for "Citi pasākumi tajā pašā dienā";
--    - teams: games of either team, up to the eighth earliest start date (with every
--      game on that date), for "Citas … spēles" (the page shows five, nearest first).
--    The page applies the same pure functions (lib/event-listings.js) to these rows as to
--    the whole catalogue, so it shows the same events.
-- 2. meets_public_event_neighbours(municipality, limit): the first events of a
--    municipality in catalogue order, for the page of an ended event. "more" tells when
--    there are more; the page then reads the catalogue if the first ones are not enough.
--
-- Both read the stored catalogue (meets_private.public_catalog_snapshot), so they show the
-- same version as the light catalogue.

create or replace function public.meets_public_event_page(p_key text, p_today date)
 returns json
 language plpgsql
 stable
 security definer
 set search_path to ''
as $function$
declare
  v_key text := lower(btrim(coalesce(p_key, '')));
  v_data jsonb;
  v_event jsonb;
  v_day date;
  v_town text;
  v_teams text[];
  v_day_rows jsonb;
  v_team_rows jsonb;
begin
  if p_today is null or not (v_key ~ '^[0-9a-f]{8}$'
     or v_key ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then
    return null;
  end if;
  select s.data into v_data from meets_private.public_catalog_snapshot s where s.id = 1;
  if v_data is null then
    return null;
  end if;

  -- As lib/events-server.js finds it: shown (published, on the map, with a start date)
  -- and in the window from today to three months ahead, the first in catalogue order.
  select x.e into v_event
  from jsonb_array_elements(v_data->'events') with ordinality x(e, n)
  where (x.e->>'id' = v_key or (length(v_key) = 8 and left(x.e->>'id', 8) = v_key))
    and x.e->>'status' = 'published'
    and coalesce(x.e->'map_visible', 'true'::jsonb) <> 'false'::jsonb
    and x.e->>'date_from' is not null
    and (x.e->>'date_from')::date <= (p_today + interval '3 months')::date
    and coalesce(x.e->>'date_to', x.e->>'date_from')::date >= p_today
  order by x.n
  limit 1;

  -- Not a current event: a recently ended one, as meets_public_ended_event finds it (the
  -- page then needs no second read).
  if v_event is null then
    return json_build_object('v', 1, 'fetchedAt', v_data->'fetchedAt', 'event', null,
      'ended', public.meets_public_ended_event(v_key));
  end if;

  -- One more pass over the catalogue for the rows the page picks from. Only shown events
  -- that have not ended; the page applies the rest of its window itself.
  v_day := greatest((v_event->>'date_from')::date, p_today);
  v_town := v_event->>'municipality';
  v_teams := array_remove(array[v_event->>'home_team', v_event->>'away_team'], null);
  with c as materialized (
    select y.* from (
      select x.e, x.n, x.e->>'date_from' as df,
        coalesce((x.e->>'municipality') is not distinct from v_town
          and (x.e->>'date_from')::date <= v_day
          and coalesce(x.e->>'date_to', x.e->>'date_from')::date >= v_day, false) as on_day,
        coalesce(x.e->>'home_team' = any(v_teams) or x.e->>'away_team' = any(v_teams), false) as team
      from jsonb_array_elements(v_data->'events') with ordinality x(e, n)
      where x.e->>'status' = 'published'
        and coalesce(x.e->'map_visible', 'true'::jsonb) <> 'false'::jsonb
        and x.e->>'date_from' is not null
        and coalesce(x.e->>'date_to', x.e->>'date_from')::date >= p_today
    ) y
    where y.on_day or y.team
  ),
  -- Games of either team up to the eighth earliest start date, with every game on that
  -- date: the page shows the five nearest besides the event itself.
  cut as (
    select coalesce((select c.df from c where c.team order by c.df offset 7 limit 1), '9999-12-31') as df
  )
  select coalesce(jsonb_agg(c.e order by c.n) filter (where c.on_day), '[]'::jsonb),
         coalesce(jsonb_agg(c.e order by c.n) filter (where c.team and c.df <= cut.df), '[]'::jsonb)
    into v_day_rows, v_team_rows
  from c cross join cut;

  return ('{"v":1,"fetchedAt":' || coalesce((v_data->'fetchedAt')::text, 'null')
    || ',"event":' || v_event::text
    || ',"fields":' || to_json(meets_private.light_catalog_fields())::text
    || ',"day":' || meets_private.light_catalog_rows(v_day_rows)
    || ',"teams":' || meets_private.light_catalog_rows(v_team_rows)
    || '}')::json;
end
$function$;

create or replace function public.meets_public_event_neighbours(p_municipality text, p_limit integer)
 returns json
 language plpgsql
 stable
 security definer
 set search_path to ''
as $function$
declare
  v_data jsonb;
  v_rows jsonb;
  v_total integer;
  v_limit integer := least(greatest(coalesce(p_limit, 0), 0), 500);
begin
  select s.data into v_data from meets_private.public_catalog_snapshot s where s.id = 1;
  if v_data is null then
    return null;
  end if;
  select coalesce(jsonb_agg(z.e order by z.n) filter (where z.k <= v_limit), '[]'::jsonb), count(*)
    into v_rows, v_total
  from (
    select x.e, x.n, row_number() over (order by x.n) as k
    from jsonb_array_elements(v_data->'events') with ordinality x(e, n)
    where (x.e->>'municipality') is not distinct from p_municipality
      and x.e->>'status' = 'published'
      and coalesce(x.e->'map_visible', 'true'::jsonb) <> 'false'::jsonb
      and x.e->>'date_from' is not null
  ) z;
  return ('{"v":1,"fetchedAt":' || coalesce((v_data->'fetchedAt')::text, 'null')
    || ',"fields":' || to_json(meets_private.light_catalog_fields())::text
    || ',"town":' || meets_private.light_catalog_rows(v_rows)
    || ',"more":' || case when v_total > v_limit then 'true' else 'false' end
    || '}')::json;
end
$function$;

revoke all on function public.meets_public_event_page(text, date) from public, anon, authenticated;
revoke all on function public.meets_public_event_neighbours(text, integer) from public, anon, authenticated;
grant execute on function public.meets_public_event_page(text, date) to anon, service_role;
grant execute on function public.meets_public_event_neighbours(text, integer) to anon, service_role;
comment on function public.meets_public_event_page(text, date) is
  'MEETS 2: one current event (full record) and the light rows its page lists (same day, team games). Server only.';
comment on function public.meets_public_event_neighbours(text, integer) is
  'MEETS 2: the first light rows of a municipality in catalogue order, for an ended event''s page. Server only.';

notify pgrst, 'reload schema';
