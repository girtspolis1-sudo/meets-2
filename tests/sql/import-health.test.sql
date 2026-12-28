-- Tests of the migrations of 25.12.2026 about imports (see tests/sql/import-health-stub.sql).
-- Everything is rolled back at the end. A failed check stops the script with an exception.
\set ON_ERROR_STOP 1
begin;
create function pg_temp.eq(p_what text, p_got anyelement, p_want anyelement) returns void language plpgsql as $$
begin
  if p_got is distinct from p_want then
    raise exception 'FAILED: % — got %, expected %',p_what,coalesce(p_got::text,'null'),coalesce(p_want::text,'null');
  end if;
end $$;
create function pg_temp.run(p_key text,p_commit text,p_age interval,p_status text default 'complete') returns void language sql as $$
 insert into public.import_runs(source_key,source_commit,imported_at,completed_at,status)
 values(p_key||to_char(now()-p_age,'YYYYMMDDHH24MI'),p_commit,now()-p_age,now()-p_age,p_status) $$;
create function pg_temp.sport(p_key text) returns jsonb language sql as $$
 select x from jsonb_array_elements(meets_private.admin_import_health('ok')->'sports') x where x->>'key'=p_key $$;

-- The state of 25.12.2026: LJBL last read three days ago, the weekly LBS run two days ago.
select pg_temp.run('athletics-lv-','a','2 days'),pg_temp.run('lff-youth-','y','1 hour'),pg_temp.run('lff-','l','2 days'),
 pg_temp.run('estlatbl-','e','2 days'),pg_temp.run('lbs-sportradar-','lbs-sportradar-v1-3month','2 days'),
 pg_temp.run('lbs-sportradar-','ljbl-sportradar-v1-3month','3 days'),pg_temp.run('handball-','h','3 hours'),pg_temp.run('hockey-','h','4 hours'),
 pg_temp.run('volleyball-','v','4 hours'),pg_temp.run('floorball-','f','30 days'),pg_temp.run('sigulda-','s','2 days');

-- 1. The call that writes the games may take a minute.
select pg_temp.eq('the LJBL call has its own limit',
 (select array_to_string(proconfig,',') like '%statement_timeout=60s%' from pg_proc where proname='meets_import_sportradar_basketball'),true);
select pg_temp.eq('and keeps its search_path',
 (select array_to_string(proconfig,',') like '%search_path=%' from pg_proc where proname='meets_import_sportradar_basketball'),true);

-- 2. Admin panel.
select pg_temp.eq('LJBL without a good run for three days is late',(pg_temp.sport('ljbl')->>'stale')::boolean,true);
select pg_temp.eq('the weekly LBS run is not',(pg_temp.sport('lbs')->>'stale')::boolean,false);
select pg_temp.eq('LBS shows its own last run, not the one of LJBL',
 (pg_temp.sport('lbs')->>'last_success_at')::timestamptz>now()-interval '49 hours',true);
select pg_temp.eq('LFF youth has its own row',(pg_temp.sport('lff-youth')->>'stale')::boolean,false);
select pg_temp.eq('and does not refresh the row of LFF',(pg_temp.sport('lff')->>'last_success_at')::timestamptz<now()-interval '47 hours',true);
select pg_temp.eq('eleven sports rows',jsonb_array_length(meets_private.admin_import_health('ok')->'sports'),11);
select pg_temp.eq('LJBL has a schedule',pg_temp.sport('ljbl')->>'schedule','40 4 * * *');

-- 3. The list for the daily e-mail: shorter, never longer.
select pg_temp.eq('nothing to report: floorball is off on purpose, LJBL waits for eight days as before',
 meets_private.import_problems(),'{}'::text[]);
update public.import_runs set completed_at=now()-interval '9 days',imported_at=now()-interval '9 days' where source_key like 'estlatbl-%';
select pg_temp.eq('a paused league is not reported either',meets_private.import_problems(),'{}'::text[]);
update public.import_runs set completed_at=now()-interval '9 days',imported_at=now()-interval '9 days' where source_key like 'sigulda-%';
select pg_temp.eq('an import that is on and late still is',cardinality(meets_private.import_problems()),1);

-- 4. The two sources that robots.txt closes to us are off, the others are on.
select pg_temp.eq('Latvian-Estonian league is off',(select active from cron.job where jobname='sync-estlat-basketball-events'),false);
select pg_temp.eq('every other job is as it was',(select count(*) from cron.job where not active),2::bigint);
select pg_temp.eq('Rēzekne feed is off, Saulkrasti is on',(select array_agg(active order by id) from meets_private.calendar_feeds),array[false,true]);

-- 5. Floorball games to come say how old their time is.
select pg_temp.eq('the game to come has the note',(select description from public.events where import_key='floorball.lv:next'),
 'Florbola 1. līga vīriešiem. Spēles laiks nolasīts 25.11.2026. un kopš tā nav atjaunots. Pirms došanās pārbaudi floorball.lv.');
select pg_temp.eq('no other event changed',(select count(*) from public.events where description like '%nav atjaunots%'),1::bigint);
rollback;
\echo import health tests passed
