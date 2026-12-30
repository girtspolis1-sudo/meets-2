-- Tests of 20261230060500_municipality_repeated_request_ids.sql (see tests/sql/municipality-answers-stub.sql).
-- Everything is rolled back at the end. A failed check stops the script with an exception.
\set ON_ERROR_STOP 1
begin;
create function pg_temp.eq(p_what text, p_got anyelement, p_want anyelement) returns void language plpgsql as $$
begin
  if p_got is distinct from p_want then
    raise exception 'FAILED: % — got %, expected %',p_what,coalesce(p_got::text,'null'),coalesce(p_want::text,'null');
  end if;
end $$;
-- A TVP calendar page with one event tomorrow.
create function pg_temp.html(p_title text) returns text language sql as $$
 select '<a href="/lv/notikumu-kalendars">Notikumi</a><div class="event"><span class="date-date">'||extract(day from d)||'. '||
  (array['janvāris','februāris','marts','aprīlis','maijs','jūnijs','jūlijs','augusts','septembris','oktobris','novembris','decembris'])[extract(month from d)::integer]
  ||', '||extract(year from d)||'</span><h2 class="event-title"><a href="/lv/notikums/x">'||p_title||'</a></h2></div>'
 from (select (now() at time zone 'Europe/Riga')::date+1 d) t $$;
create function pg_temp.page(p_source bigint,p_page integer) returns meets_private.municipality_refresh_pages language sql as $$
 select j from meets_private.municipality_refresh_pages j join meets_private.municipality_sync_runs r on r.id=j.batch_id
  where r.state='running' and j.source_id=p_source and j.page=p_page $$;
create function pg_temp.answer(p_id bigint,p_content text,p_created timestamptz default now(),p_status integer default 200) returns void language sql as $$
 insert into net._http_response(id,status_code,content,created) values(p_id,p_status,p_content,p_created) $$;

-- The state of 30.12.2026: a read of 11.11 kept its numbers from 4711 on, and pg_net has started again and
-- reached 4711. Its page 0 had failed, the others were read.
insert into meets_private.municipality_sync_runs(id,state,started_at,finished_at,source_count)
 values('00000000-0000-0000-0000-000000001111','completed',now()-interval '49 days',now()-interval '49 days'+interval '100 minutes',2);
insert into meets_private.municipality_refresh_pages(batch_id,source_id,page,request_id,status,queued_at,processed_at)
 select '00000000-0000-0000-0000-000000001111',1,p,4711+p,case p when 0 then 'failed' else 'completed' end,
  now()-interval '49 days',now()-interval '49 days' from generate_series(0,11) p;
insert into public.import_runs(id,source_key,status) values('00000000-0000-0000-0000-000000001111','municipalities:00000000-0000-0000-0000-000000001111','completed');
select setval('net.http_request_queue_id_seq',4710);

-- 1. The read starts although the numbers repeat.
select pg_temp.eq('the weekly read starts',meets_private.municipality_sync_start()->>'state','started');
select pg_temp.eq('its first page has the number of an old page',(pg_temp.page(1,0)).request_id,4711::bigint);
select pg_temp.eq('all pages are asked for',(select count(*) from meets_private.municipality_refresh_pages where status='queued'),24::bigint);
do $$ begin
 insert into meets_private.municipality_refresh_pages(batch_id,source_id,page,request_id) select batch_id,source_id,page,999999 from meets_private.municipality_refresh_pages where status='queued' limit 1;
 raise exception 'FAILED: a page can be asked for twice in one read';
exception when unique_violation then null; end $$;
select pg_temp.eq('the number still has an index',(select count(*) from pg_indexes where tablename='municipality_refresh_pages'
 and indexdef ~ '\(request_id' and indexdef !~* 'unique'),1::bigint);

-- 2. An old answer with the same number is not taken by the new page.
select pg_temp.answer(4711,pg_temp.html('Veca atbilde'),now()-interval '5 hours');
select pg_temp.eq('the new page waits for its own answer',meets_private.municipality_sync_collect_page((pg_temp.page(1,0)).id)->>'state','waiting');
select pg_temp.eq('the worker leaves it too',meets_private.municipality_sync_tick(30)->>'processed_pages','0');
select pg_temp.eq('and does not ask again before half an hour',(pg_temp.page(1,0)).attempts,1);

-- 3. The new answer goes to the new page and never to the old one.
select pg_temp.answer(4711,pg_temp.html('Jaunā gada sagaidīšana'));
select pg_temp.eq('the old failed page does not take the new answer',
 (select meets_private.process_municipality_refresh_page(id)->>'status' from meets_private.municipality_refresh_pages
   where batch_id='00000000-0000-0000-0000-000000001111' and page=0),'waiting');
select pg_temp.eq('nor through its safe form',
 (select meets_private.process_municipality_refresh_page_safe(id)->>'status' from meets_private.municipality_refresh_pages
   where batch_id='00000000-0000-0000-0000-000000001111' and page=0),'waiting');
select pg_temp.eq('nor through the weekly worker',
 (select meets_private.municipality_sync_collect_page(id)->>'state' from meets_private.municipality_refresh_pages
   where batch_id='00000000-0000-0000-0000-000000001111' and page=0),'already_processed');
select pg_temp.eq('the old page is as it was',(select array[status,error] from meets_private.municipality_refresh_pages
   where batch_id='00000000-0000-0000-0000-000000001111' and page=0),array['failed',null]);
select pg_temp.eq('the worker reads the new page',meets_private.municipality_sync_tick(30)->>'processed_pages','1');
select pg_temp.eq('with the new answer',(select array_agg(title) from meets_private.municipality_sync_candidates),array['Jaunā gada sagaidīšana']);

-- 4. The numbers start again in the middle of a read: the page asked for last owns the number.
update meets_private.municipality_refresh_pages set queued_at=now()-interval '20 minutes' where id=(pg_temp.page(1,1)).id;
update meets_private.municipality_refresh_pages set request_id=(pg_temp.page(1,1)).request_id where id=(pg_temp.page(2,1)).id;
select pg_temp.answer((pg_temp.page(2,1)).request_id,pg_temp.html('Ludzas pasākums'));
select pg_temp.eq('the page asked for earlier waits',meets_private.municipality_sync_collect_page((pg_temp.page(1,1)).id)->>'state','waiting');
select pg_temp.eq('the page asked for last is read',meets_private.municipality_sync_collect_page((pg_temp.page(2,1)).id)->>'state','completed');
select pg_temp.eq('Balvi did not get an event of Ludza',(select array_agg(source_id) from meets_private.municipality_sync_candidates where title='Ludzas pasākums'),array[2::bigint]);

-- 5. A page without its own answer for half an hour is asked for again; a failed answer too, at once.
update meets_private.municipality_refresh_pages set queued_at=now()-interval '31 minutes' where id=(pg_temp.page(1,1)).id;
select pg_temp.answer((pg_temp.page(1,2)).request_id,'Service unavailable',now(),503);
select pg_temp.eq('two pages are asked for again',meets_private.municipality_sync_tick(30)->>'retried_pages','2');
select pg_temp.eq('with a new number',(pg_temp.page(1,1)).request_id,(select last_value-1 from net.http_request_queue_id_seq));

-- 6. An answer slightly older than the page (pg_net begins its transaction first) still counts.
select pg_temp.answer(request_id,pg_temp.html('Pasākums '||source_id||'-'||page),now()-interval '1 second')
  from meets_private.municipality_refresh_pages where status='queued';
select pg_temp.eq('the read is finished',meets_private.municipality_sync_tick(60)->>'state','completed');
select pg_temp.eq('no page is left',(select count(*) from meets_private.municipality_refresh_pages where status='queued'),0::bigint);

-- 7. The daily list of problems.
create function pg_temp.full_read(p_age interval,p_sources integer,p_state text default 'completed') returns void language sql as $$
 insert into meets_private.municipality_sync_runs(state,started_at,finished_at,source_count)
 values(p_state,now()-p_age-interval '100 minutes',case when p_state<>'running' then now()-p_age end,p_sources) $$;
create function pg_temp.cron(p_age interval,p_status text,p_message text default '1 row') returns void language sql as $$
 insert into cron.job_run_details(jobid,status,return_message,start_time,end_time)
 select jobid,p_status,p_message,now()-p_age,now()-p_age from cron.job where jobname='meets-municipalities-weekly' $$;
select pg_temp.eq('nothing to report after a full read',meets_private.import_problems(),'{}'::text[]);

delete from meets_private.municipality_sync_runs;
select pg_temp.eq('never read',meets_private.import_problems(),array['Pašvaldību iknedēļas ielāde: nav pilnas ielādes kopš sākuma']);
select pg_temp.full_read('9 days',25,'partial'),pg_temp.full_read('2 days',1);
select pg_temp.eq('one municipality read by hand does not hide a missing full read',meets_private.import_problems(),
 array['Pašvaldību iknedēļas ielāde: nav pilnas ielādes kopš '||to_char((now()-interval '9 days') at time zone 'Europe/Riga','DD.MM.')]);
update cron.job set active=false where jobname='meets-municipalities-weekly';
select pg_temp.eq('nothing is reported when the job is switched off',meets_private.import_problems(),'{}'::text[]);
update cron.job set active=true where jobname='meets-municipalities-weekly';
select pg_temp.full_read('7 days 2 hours',25,'failed');
select pg_temp.eq('a read that every source refused is not a full read',cardinality(meets_private.import_problems()),1);
select pg_temp.full_read('7 days 1 hour',25);
select pg_temp.eq('a full read a week ago is in time',meets_private.import_problems(),'{}'::text[]);

select pg_temp.cron('7 days 3 hours','succeeded'),pg_temp.cron('3 hours','failed',
 E'ERROR:  duplicate key value violates unique constraint "x"\nDETAIL:  Key (request_id)=(4711) already exists.');
select pg_temp.eq('a failed start is reported the same day, with its reason',meets_private.import_problems(),
 array['Pašvaldību iknedēļas ielāde: palaišana '||to_char((now()-interval '3 hours') at time zone 'Europe/Riga','DD.MM. HH24:MI')
  ||' neizdevās (pēdējā pilnā ielāde '||to_char((now()-interval '7 days 1 hour') at time zone 'Europe/Riga','DD.MM.')
  ||') — duplicate key value violates unique constraint "x"']);
select pg_temp.full_read('-90 minutes',1);
select pg_temp.eq('one municipality read afterwards does not settle it',cardinality(meets_private.import_problems()),1);
select pg_temp.full_read('-99 minutes',25,'running');
select pg_temp.eq('a full read started afterwards does',meets_private.import_problems(),'{}'::text[]);
rollback;
\echo municipality answers tests passed
