-- Every event with an hour from rezekne.lv (calendar feed 1) stands an hour too early: the time zone of the site
-- is off in winter. The hours it shows itself are in the UID, "93025-1798394400-1798394400@rezekne.lv" is 18:00;
-- checked against the texts of six events and the site of GORS for four (25.12.2026). The feed is paused since
-- 20261225055920, so its nightly run no longer corrects them; the parser is corrected with this change.
with hours as (
  select e.id,
         (to_timestamp(u.k[1]::bigint) at time zone 'UTC') as starts,
         (to_timestamp(u.k[2]::bigint) at time zone 'UTC') as ends
    from public.events e
    cross join lateral (select regexp_match(e.import_key,'^ics:1:\d+-(\d{10})-(\d{10})@rezekne\.lv$') k) u
   where u.k is not null and e.time_from is not null and e.date_to>=current_date
), late as (
  select h.* from hours h join public.events e on e.id=h.id
   where h.starts::date=e.date_from and h.starts::time-e.time_from=interval '1 hour'
), occurrences as (
  update public.event_occurrences o
     set time_from=l.starts::time,time_to=case when o.time_to is null then null else l.ends::time end
    from late l
   where o.event_id=l.id and o.occurrence_key='source'
)
update public.events e
   set time_from=l.starts::time,time_to=case when e.time_to is null then null else l.ends::time end,
       updated_at=now(),last_change_summary='rezekne.lv: sākuma laiks labots par stundu'
  from late l
 where e.id=l.id;
