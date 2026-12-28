-- Tests of 20261225071500_stage_event_sources.sql (see tests/sql/stage-sources-stub.sql).
-- Everything is rolled back at the end. A failed check stops the script with an exception.
\set ON_ERROR_STOP 1
begin;
create function pg_temp.eq(p_what text, p_got anyelement, p_want anyelement) returns void language plpgsql as $$
begin
  if p_got is distinct from p_want then
    raise exception 'FAILED: % — got %, expected %',p_what,coalesce(p_got::text,'null'),coalesce(p_want::text,'null');
  end if;
end $$;
create function pg_temp.family(p_key text) returns jsonb language sql as $$
 select x from jsonb_array_elements(meets_private.admin_import_health('ok')->'sports') x where x->>'key'=p_key $$;

-- 1. Sources: shown on the map, not calendars of the city.
select pg_temp.eq('sixteen new sources and riga.lv',(select count(*) from public.sources),17::bigint);
select pg_temp.eq('a source that was there gets the address of its list',(select calendar_url from public.sources where domain='opera.lv'),'https://opera.lv/lv/kalendars/');
select pg_temp.eq('only riga.lv belongs to the city',(select array_agg(domain) from public.sources where municipality_id=19),array['riga.lv']);
select pg_temp.eq('an admin can hide each of them',(select count(*) from public.sources where map_visible),17::bigint);

-- 2. The theatre whose address changed.
select pg_temp.eq('Jaunais Rīgas teātris is at Lāčplēša iela 25',
 (select row(place_key,municipality_id,method,source_ref,label,active)::text from meets_private.location_auto_places),
 row('jaunais rigas teātris',19,'address_register','var:101111745','Lāčplēša iela 25',true)::text);

-- 3. Jobs: one a site, each at its own minute, for the function that exists.
select pg_temp.eq('sixteen jobs',(select count(*) from cron.job where jobname like 'sync-stage-events-%' and active),16::bigint);
select pg_temp.eq('no two at once',(select count(distinct schedule) from cron.job),16::bigint);
select pg_temp.eq('Dailes before Valmiera, whose tours it lists too',
 (select array_agg(jobname order by split_part(schedule,' ',2)::int,split_part(schedule,' ',1)::int) from cron.job where jobname in ('sync-stage-events-dailes','sync-stage-events-valmiera')),
 array['sync-stage-events-dailes','sync-stage-events-valmiera']);
select pg_temp.eq('three nights a week, not on the busy Wednesday',(select bool_and(schedule like '% * * 2,4,6') from cron.job),true);
select pg_temp.eq('each asks for its own site',
 (select bool_and(command like '%/functions/v1/sync-stage-events''%' and command like '%jsonb_build_object(''site'','''||replace(jobname,'sync-stage-events-','')||''')%') from cron.job),true);

select pg_temp.eq('GORS after the theatres that visit it',
 (select array_agg(jobname order by split_part(schedule,' ',2)::int,split_part(schedule,' ',1)::int) from cron.job where jobname in ('sync-stage-events-jrt','sync-stage-events-valmiera','sync-stage-events-gors')),
 array['sync-stage-events-jrt','sync-stage-events-valmiera','sync-stage-events-gors']);

-- 4. Admin panel: a run belongs to its own site; without a good run for four days a site is late.
insert into public.import_runs(source_key,source_commit,imported_at,completed_at,status,added_count) values
 ('stage-opera-2026-12-26T00-55-00','stage-events-v1-3month',now()-interval '3 hours',now()-interval '3 hours','complete',51),
 ('stage-dailes-2026-12-21T00-50-00','stage-events-v1-3month',now()-interval '5 days',now()-interval '5 days','complete',74),
 ('stage-dailes-2026-12-26T00-50-00','stage-events-v1-3month',now()-interval '3 hours',now()-interval '3 hours','failed',null),
 ('sigulda-2026-12-23','sigulda',now()-interval '3 days',now()-interval '3 days','complete',4);
select pg_temp.eq('the opera is fresh',(pg_temp.family('stage-opera')->>'stale')::boolean,false);
select pg_temp.eq('and shows what it added',(pg_temp.family('stage-opera')->>'added_count')::integer,51);
select pg_temp.eq('Dailes failed last night',pg_temp.family('stage-dailes')->>'last_status','failed');
select pg_temp.eq('and is late',(pg_temp.family('stage-dailes')->>'stale')::boolean,true);
insert into public.import_runs(source_key,source_commit,imported_at,completed_at,status,added_count) values
 ('stage-jrt-2026-12-23T00-54-00','stage-events-v1-3month',now()-interval '3 days',now()-interval '3 days','complete',3);
select pg_temp.eq('from Saturday to Tuesday a site is not late',(pg_temp.family('stage-jrt')->>'stale')::boolean,false);
select pg_temp.eq('a site that has not run yet is late',(pg_temp.family('stage-koncerti')->>'stale')::boolean,true);
select pg_temp.eq('its job is on',(pg_temp.family('stage-koncerti')->>'cron_active')::boolean,true);
select pg_temp.eq('a weekly import is not late after three days',(pg_temp.family('sigulda')->>'stale')::boolean,false);
select pg_temp.eq('eleven rows of before and sixteen new',jsonb_array_length(meets_private.admin_import_health('ok')->'sports'),27);
rollback;
\echo stage source tests passed
