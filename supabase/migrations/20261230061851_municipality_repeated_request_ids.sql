-- The weekly read of the municipality calendars (meets-municipalities-weekly) did not start on
-- 30.12.2026: duplicate key in municipality_refresh_pages_request_id_key, request_id=4711.
-- The numbers of pg_net come from an unlogged sequence that starts again after a crash of the
-- database, while our pages keep their old numbers for up to 90 days. So a number is not unique
-- over time. Now:
--  1. request_id has an ordinary index; one page is still asked for once in a read
--     (batch_id, source_id, page);
--  2. every function that reads an answer takes it from municipality_page_answer(), which gives
--     a page only its own answer, never the answer of a later or earlier request with the same number;
--  3. the daily admin digest says when the weekly read did not start and when the last full read
--     is older than eight days. Until now neither was reported.
-- No event is changed.

alter table meets_private.municipality_refresh_pages
  drop constraint if exists municipality_refresh_pages_request_id_key;
create index if not exists municipality_refresh_pages_request_id_idx
  on meets_private.municipality_refresh_pages(request_id);

-- The answer to one page, or no row while there is none. The answer must have come within the
-- three hours a page waits for it (a minute earlier is allowed: created is the time pg_net began
-- its transaction), and when several pages have the same number, it belongs to the one asked for last.
create or replace function meets_private.municipality_page_answer(p_page bigint)
returns table(answered_at timestamptz,status_code integer,content text,error_msg text)
language sql
stable
set search_path to ''
as $$
 select a.created,a.status_code,a.content,a.error_msg
   from meets_private.municipality_refresh_pages j
   join net._http_response a on a.id=j.request_id
    and a.created between j.queued_at-interval '1 minute' and j.queued_at+interval '3 hours'
  where j.id=p_page
    and not exists(select 1 from meets_private.municipality_refresh_pages n
                    where n.request_id=j.request_id and n.queued_at>j.queued_at)
  order by a.created desc
  limit 1
$$;
revoke all on function meets_private.municipality_page_answer(bigint) from public;

-- The functions below are as before, except where they read the answer.
CREATE OR REPLACE FUNCTION meets_private.municipality_sync_tick(p_max_pages integer DEFAULT 24)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_run uuid; v_job record; v_source record; n_pages integer:=0; n_retried integer:=0;
 v_accept integer;v_fallback integer;v_added integer;v_running integer;v_sources integer;
begin
 if not pg_try_advisory_xact_lock(201026,1126) then return jsonb_build_object('state','busy');end if;
 select id into v_run from meets_private.municipality_sync_runs
 where state='running' order by started_at limit 1 for update;
 if v_run is null then return jsonb_build_object('state','idle');end if;
 -- Pages that failed or got no answer in 30 minutes are asked for again.
 for v_job in
  select j.id,j.page,s.domain from meets_private.municipality_refresh_pages j
  join public.sources s on s.id=j.source_id
  left join lateral meets_private.municipality_page_answer(j.id) r on true
  where j.batch_id=v_run and j.status='queued' and j.attempts<3 and (
   (r.answered_at is not null and (r.status_code is distinct from 200 or r.content is null
     or position('notikumu-kalendars' in r.content)=0))
   or (r.answered_at is null and j.queued_at<now()-interval '30 minutes'))
 loop
   update meets_private.municipality_refresh_pages
      set request_id=net.http_get(url:='https://www.'||v_job.domain||'/lv/notikumu-kalendars?page='||v_job.page::text,
                                  timeout_milliseconds:=30000),
          attempts=attempts+1,queued_at=now()
    where id=v_job.id;
   n_retried:=n_retried+1;
 end loop;
 for v_job in
 select j.id from meets_private.municipality_refresh_pages j
 left join lateral meets_private.municipality_page_answer(j.id) r on true
 where j.batch_id=v_run and j.status='queued' and
 (r.answered_at is not null or j.queued_at < now()-interval '3 hours')
 order by j.id limit greatest(1,least(coalesce(p_max_pages,24),60))
 loop
   perform meets_private.municipality_sync_collect_page(v_job.id);
   n_pages:=n_pages+1;
 end loop;
 for v_source in
  select sr.source_id from meets_private.municipality_sync_source_runs sr
  where sr.run_id=v_run and sr.state='running' and not exists
   (select 1 from meets_private.municipality_refresh_pages j
    where j.batch_id=v_run and j.source_id=sr.source_id and j.status='queued')
  order by sr.source_id
 loop
   begin
    perform meets_private.municipality_sync_finalize_source(v_run,v_source.source_id);
   exception when others then
    update meets_private.municipality_sync_source_runs set state='fallback',finished_at=now(),
     detail=left('Importa kļūda: '||sqlerrm,500)
    where run_id=v_run and source_id=v_source.source_id;
    update meets_private.source_registry set last_attempt_at=now(),last_status='partial',
     last_error=left('Importa kļūda: '||sqlerrm,500)
    where source_id=v_source.source_id;
   end;
 end loop;
 select count(*) filter(where state='accepted'),count(*) filter(where state='fallback'),
 sum(added_count),count(*) filter(where state='running'),count(*)
 into v_accept,v_fallback,v_added,v_running,v_sources
 from meets_private.municipality_sync_source_runs where run_id=v_run;
 if v_running=0 then
  update meets_private.municipality_sync_runs set
   state=case when v_accept=0 then 'failed' when v_fallback>0 then 'partial' else 'completed' end,
   finished_at=now(),accepted_count=v_accept,fallback_count=v_fallback,added_count=coalesce(v_added,0),
   message=case when v_fallback>0 then v_fallback||' avotos saglabāta iepriekšējā kopija' else 'Visi avoti validēti' end
  where id=v_run;
  update public.import_runs set status=case when v_accept=0 then 'failed' else 'completed' end,
   expected_count=v_sources,imported_count=coalesce(v_added,0),added_count=coalesce(v_added,0),
   completed_at=now() where id=v_run;
 end if;
 return jsonb_build_object('run_id',v_run,'processed_pages',n_pages,'retried_pages',n_retried,
 'accepted',v_accept,'fallback',v_fallback,'running',v_running,'added',coalesce(v_added,0),
 'state',case when v_running>0 then 'running' when v_accept=0 then 'failed'
   when v_fallback>0 then 'partial' else 'completed' end);
end $function$;

CREATE OR REPLACE FUNCTION meets_private.municipality_sync_collect_page(p_id bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 job meets_private.municipality_refresh_pages%rowtype;
 src public.sources%rowtype;
 response record;
 piece text; raw_date text; event_day date;
 title_text text; title_norm text; place_text text; relative_url text;
 event_url text; time_text text; time_start time; time_end time;
 category_text text; v_found_count integer:=0; added_count integer:=0; dupe_count integer:=0;
begin
 select * into job from meets_private.municipality_refresh_pages where id=p_id for update;
 if not found then raise exception 'Unknown page'; end if;
 if job.status<>'queued' then return jsonb_build_object('state','already_processed');end if;
 if not exists(select 1 from meets_private.municipality_sync_source_runs sr
   where sr.run_id=job.batch_id and sr.source_id=job.source_id and sr.state='running') then
   return jsonb_build_object('state','inactive_run');end if;
 select * into src from public.sources where id=job.source_id;
 select a.status_code,a.content,a.error_msg into response from meets_private.municipality_page_answer(p_id) a;
 if not found then
   if job.queued_at<now()-interval '3 hours' then
    update meets_private.municipality_refresh_pages set status='failed',processed_at=now(),error='HTTP result expired or not returned' where id=p_id;
    return jsonb_build_object('state','timeout');
   end if;
   return jsonb_build_object('state','waiting');
 end if;
 if response.status_code is distinct from 200 or response.content is null then
   update meets_private.municipality_refresh_pages set status='failed',processed_at=now(),error=left(coalesce(response.error_msg,'HTTP response '||coalesce(response.status_code::text,'unknown')),500) where id=p_id;
   return jsonb_build_object('state','failed','reason','http');
 end if;
 if position('notikumu-kalendars' in response.content)=0 then
   update meets_private.municipality_refresh_pages set status='failed',processed_at=now(),error='Unexpected calendar page layout' where id=p_id;
   return jsonb_build_object('state','failed','reason','unknown_html');
 end if;
 for piece in
  select part from regexp_split_to_table(response.content,'<div class="event">') as part
  where position('class="event-title"' in part)>0 and position('/lv/notikums/' in part)>0
 loop
   v_found_count:=v_found_count+1;
   raw_date:=substring(piece from '<span class="date-date">[[:space:]]*([^<]+)');
   event_day:=meets_private.parse_lv_calendar_date(raw_date);
   if event_day is null or event_day < (now() at time zone 'Europe/Riga')::date
      or event_day > ((now() at time zone 'Europe/Riga')::date+interval '3 months')::date then
     continue;
   end if;
   title_text:=meets_private.decode_tvp_text(substring(piece from '<h2 class="event-title">[[:space:]]*<a href="[^"]+">([^<]+)'));
   title_norm:=lower(btrim(regexp_replace(title_text,'[[:space:]]+',' ','g')));
   relative_url:=substring(piece from '<h2 class="event-title">[[:space:]]*<a href="([^"]+)"');
   if length(title_text) not between 3 and 500 or length(title_norm)>500 or relative_url !~ '^/lv/notikums/[a-zA-Z0-9_/?.=&%-]+$' then continue;end if;
   event_url:='https://www.'||src.domain||replace(relative_url,'&amp;','&');
   place_text:=meets_private.decode_tvp_text(substring(piece from '<span class="describing-field-value">([^<]+)'));
   time_text:=meets_private.decode_tvp_text(substring(piece from '<span class="date-time">([^<]+)'));
   category_text:=meets_private.decode_tvp_text(substring(piece from 'class="badge">([^<]+)'));
   time_start:=null;time_end:=null;
   if time_text ~ '[0-9]{1,2}[.][0-9]{2}' then
    begin
     time_start:=replace((regexp_match(time_text,'([0-9]{1,2}[.][0-9]{2})'))[1],'.',':')::time;
     if time_text ~ '[–-][[:space:]]*[0-9]{1,2}[.][0-9]{2}' then
      time_end:=replace((regexp_match(time_text,'[–-][[:space:]]*([0-9]{1,2}[.][0-9]{2})'))[1],'.',':')::time;
     end if;
    exception when others then time_start:=null;time_end:=null;
    end;
   end if;
   insert into meets_private.municipality_sync_candidates
    (run_id,source_id,event_date,title_key,title,source_url,venue,category,time_from,time_to)
   values(job.batch_id,job.source_id,event_day,title_norm,title_text,event_url,nullif(left(place_text,250),''),
    nullif(left(category_text,200),''),time_start,time_end)
   on conflict(run_id,source_id,event_date,title_key) do nothing;
   if found then added_count:=added_count+1;else dupe_count:=dupe_count+1;end if;
 end loop;
 update meets_private.municipality_refresh_pages set status='completed',processed_at=now(),found_count=v_found_count,
 new_count=added_count,existing_count=dupe_count,skipped_count=greatest(0,v_found_count-added_count-dupe_count),error=null
 where id=p_id;
 return jsonb_build_object('state','completed','found',v_found_count,'staged',added_count,'duplicates',dupe_count);
exception when others then
 update meets_private.municipality_refresh_pages set status='failed',processed_at=now(),error=left(sqlerrm,500)
 where id=p_id and status='queued';
 return jsonb_build_object('state','failed','reason',left(sqlerrm,150));
end $function$;

CREATE OR REPLACE FUNCTION meets_private.process_municipality_refresh_page(p_page_id bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 job meets_private.municipality_refresh_pages%rowtype;
 src public.sources%rowtype;
 reply record;
 chunk text;
 row_date date;
 raw_date text;
 row_title text;
 row_venue text;
 row_href text;
 row_url text;
 row_time text;
 start_time time;
 end_time time;
 row_tag text;
 row_event uuid;
 run_id uuid;
 v_new_count integer:=0;
 v_existing_count integer:=0;
 v_skipped_count integer:=0;
 v_found_count integer:=0;
 today date:=(now() at time zone 'Europe/Riga')::date;
begin
 select * into job from meets_private.municipality_refresh_pages where id=p_page_id for update;
 if not found then raise exception 'Unknown refresh page'; end if;
 if job.status='completed' then return jsonb_build_object('status','already_completed'); end if;
 select * into src from public.sources where id=job.source_id;
 select a.status_code,a.content,a.error_msg into reply from meets_private.municipality_page_answer(p_page_id) a;
 if not found then return jsonb_build_object('status','waiting','request_id',job.request_id); end if;
 if reply.status_code is distinct from 200 or reply.content is null then
   update meets_private.municipality_refresh_pages set status='failed',processed_at=now(),error=left(coalesce(reply.error_msg,'HTTP '||reply.status_code::text),500)
   where id=p_page_id;
   return jsonb_build_object('status','failed','http_status',reply.status_code);
 end if;
 if position('<div class="event">' in reply.content)=0 then
   update meets_private.municipality_refresh_pages set status='failed',processed_at=now(),error='Neatpazīts notikumu kalendāra HTML'
   where id=p_page_id;
   return jsonb_build_object('status','failed','reason','html_shape_unknown');
 end if;
 select id into run_id from public.import_runs where source_key='municipalities:'||job.batch_id::text;
 if run_id is null then raise exception 'Refresh batch missing'; end if;
 for chunk in
   select piece from regexp_split_to_table(reply.content,'<div class="event">') as piece
   where position('class="event-title"' in piece)>0 and position('/lv/notikums/' in piece)>0
 loop
   v_found_count:=v_found_count+1;
   raw_date:=substring(chunk from '<span class="date-date">[[:space:]]*([^<]+)');
   row_date:=meets_private.parse_lv_calendar_date(raw_date);
   row_title:=meets_private.decode_tvp_text(substring(chunk from '<h2 class="event-title">[[:space:]]*<a href="[^"]+">([^<]+)'));
   row_venue:=meets_private.decode_tvp_text(substring(chunk from '<span class="describing-field-value">([^<]+)'));
   row_href:=substring(chunk from '<h2 class="event-title">[[:space:]]*<a href="([^"]+)"');
   row_time:=meets_private.decode_tvp_text(substring(chunk from '<span class="date-time">([^<]+)'));
   row_tag:=meets_private.decode_tvp_text(substring(chunk from 'class="badge">([^<]+)'));
   if row_date is null or row_date < today or row_date > today + interval '3 months'
      or length(row_title) not between 3 and 500 or row_href !~ '^/lv/notikums/[a-zA-Z0-9_/?.=&%-]+$' then
      v_skipped_count:=v_skipped_count+1; continue;
   end if;
   row_url:='https://www.'||src.domain||replace(row_href,'&amp;','&');
   if exists(select 1 from public.event_sources es where es.source_id=src.id and es.source_url=row_url) then
     update public.event_sources set retrieved_on=today
     where source_id=src.id and source_url=row_url;
     v_existing_count:=v_existing_count+1;continue;
   end if;
   start_time:=null;end_time:=null;
   if row_time~'[0-9]{1,2}[.][0-9]{2}' then
     begin
       start_time:=replace((regexp_match(row_time,'([0-9]{1,2}[.][0-9]{2})'))[1],'.',':')::time;
       if row_time~'[–-][[:space:]]*[0-9]{1,2}[.][0-9]{2}' then
        end_time:=replace((regexp_match(row_time,'[–-][[:space:]]*([0-9]{1,2}[.][0-9]{2})'))[1],'.',':')::time;
       end if;
     exception when others then start_time:=null;end_time:=null;
     end;
   end if;
   row_event:=null;
   select id into row_event from public.events
     where import_key=encode(extensions.digest(src.id::text||'|'||row_url,'sha256'),'hex');
   if row_event is not null then
      insert into public.event_sources(event_id,source_id,source_url,retrieved_on,details_checked)
       values(row_event,src.id,row_url,today,false)
       on conflict(event_id,source_url) do update set retrieved_on=excluded.retrieved_on;
      v_existing_count:=v_existing_count+1;continue;
   end if;
   insert into public.events(import_key,title,description,date_from,date_to,time_from,time_to,time_type,schedule_type,
    attendance_mode,record_type,status,price_status,review_status,quality_flags,import_run_id,primary_category)
   values(encode(extensions.digest(src.id::text||'|'||row_url,'sha256'),'hex'),row_title,
    '',row_date,row_date,start_time,end_time,
    case when start_time is null then 'unspecified' when end_time is null then 'start_only' else 'fixed_interval' end,
    'single_day','in_person','event','pending_review','unknown','needs_review',
    array['municipality_refresh','location_unverified'],run_id,nullif(left(row_tag,200),''))
   returning id into row_event;
   insert into public.event_locations(event_id,venue_name,address_raw,municipality_id,source_municipality_id,
    location_precision,location_quality,location_note,municipality_basis,country_code)
   values(row_event,nullif(left(row_venue,250),''),nullif(left(row_venue,250),''),
    src.municipality_id,src.municipality_id,'unresolved','missing_point',
    'Jauns pašvaldības notikums; jāverificē norises vieta pirms publicēšanas.',
    'Avota pašvaldība; pasākuma teritorija jāverificē.','LV');
   insert into public.event_sources(event_id,source_id,source_url,retrieved_on,details_checked)
   values(row_event,src.id,row_url,today,false);
   insert into public.event_occurrences(event_id,occurrence_key,occurrence_kind,date_from,date_to,time_from,time_to,time_type,starts_at,ends_at)
   values(row_event,'source','confirmed_date',row_date,row_date,start_time,end_time,
    case when start_time is null then 'unspecified' when end_time is null then 'start_only' else 'fixed_interval' end,
    case when start_time is not null then (row_date+start_time) at time zone 'Europe/Riga' end,
    case when end_time is not null then (row_date+end_time) at time zone 'Europe/Riga' end);
   if row_tag is not null and length(row_tag) between 1 and 200 then
    insert into public.categories(name) values(row_tag) on conflict(name) do nothing;
    insert into public.event_categories(event_id,category_id) select row_event,id from public.categories where name=row_tag on conflict do nothing;
   end if;
   v_new_count:=v_new_count+1;
 end loop;
 update meets_private.municipality_refresh_pages set status='completed',processed_at=now(),
   found_count=v_found_count,new_count=v_new_count,existing_count=v_existing_count,skipped_count=v_skipped_count,error=null
 where id=p_page_id;
 return jsonb_build_object('status','completed','found',v_found_count,'added',v_new_count,'existing',v_existing_count,'skipped',v_skipped_count);
end $function$;

-- The daily list of problems: the weekly municipality read is new, the rest is unchanged.
CREATE OR REPLACE FUNCTION meets_private.import_problems()
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with runs as (
    select case
             when source_commit like 'ljbl-%' then 'Basketbols (LJBL)'
             when source_key like 'athletics-lv-%' then 'Vieglatlētika'
             when source_key like 'lff-youth-%' then 'Futbols (LFF jaunatne)'
             when source_key like 'lff%' then 'Futbols (LFF)'
             when source_key like 'estlatbl-%' then 'Latvijas–Igaunijas basketbola līga'
             when source_key like 'lbs-sportradar-%' then 'Basketbols (LBS)'
             when source_key like 'handball-%' then 'Handbols'
             when source_key like 'hockey-%' then 'Hokejs (LHF)'
             when source_key like 'volleyball-%' then 'Volejbols (LVF)'
             when source_key like 'floorball-%' then 'Florbols (LFS)'
             when source_key like 'sigulda-%' then 'Siguldas novads'
           end family,*
      from public.import_runs
  ), families as (
    select f.family,
           max(r.completed_at) filter (where r.status in ('complete','completed')) last_success,
           (array_agg(r.status order by r.imported_at desc))[1] last_status,
           (array_agg(r.error_text order by r.imported_at desc))[1] last_error,
           max(r.imported_at) last_attempt
      from (values ('Vieglatlētika','sync-athletics-events-weekly'),('Futbols (LFF)','sync-lff-events-weekly'),
                   ('Futbols (LFF jaunatne)','sync-lff-youth-events'),('Latvijas–Igaunijas basketbola līga','sync-estlat-basketball-events'),
                   ('Basketbols (LBS)','sync-lbs-basketball-events'),('Basketbols (LJBL)','sync-ljbl-basketball-daily'),
                   ('Handbols','sync-handball-events'),('Hokejs (LHF)','sync-hockey-events'),('Volejbols (LVF)','sync-volleyball-events'),
                   ('Florbols (LFS)','sync-floorball-events'),('Siguldas novads','sync-sigulda-events')) f(family,job)
      left join runs r on r.family=f.family
     -- An import that was switched off on purpose is not a problem to report every day.
     where not exists (select 1 from cron.job j where j.jobname=f.job and not j.active)
     group by f.family
  ), feeds as (
    select f.*,case f.feed_format when 'rss' then 'RSS plūsma “' when 'fienta' then 'Fienta “' else 'Kalendāra saite “' end as kind
      from meets_private.calendar_feeds f
  ), weekly as (
    -- The weekly read of all municipality calendars, while its job is on. A start that fails is
    -- rolled back and leaves no row in our tables, only in the history of pg_cron (kept 7 days).
    select full_read.finished_at last_full,failed.start_time failed_at,failed.return_message failed_text
      from cron.job j
      -- A read of one municipality, started by hand, has one source.
      left join lateral (select max(r.finished_at) finished_at from meets_private.municipality_sync_runs r
                          where r.source_count>1 and r.state in ('completed','partial')) full_read on true
      left join lateral (select d.* from (select status,return_message,start_time from cron.job_run_details
                                           where jobid=j.jobid order by start_time desc limit 1) d
                          where d.status='failed'
                            and not exists (select 1 from meets_private.municipality_sync_runs r
                                             where r.source_count>1 and r.started_at>=d.start_time)) failed on true
     where j.jobname='meets-municipalities-weekly' and j.active
  )
  select coalesce(array_agg(line order by line),'{}') from (
    select family||': '||case
             when last_status='failed' and last_attempt>now()-interval '1 day'
               then 'ielāde neizdevās'||coalesce(' — '||left(last_error,160),'')
             else 'nav veiksmīgas ielādes kopš '||coalesce(to_char(last_success at time zone 'Europe/Riga','DD.MM.'),'sākuma')
           end line
      from families
     where (last_status='failed' and last_attempt>now()-interval '1 day')
        or last_success is null or last_success<now()-interval '8 days'
    union all
    select coalesce(r.display_name,s.domain)||': '||coalesce(sr.detail,'ielāde neizdevās')||' — rāda iepriekšējo kopiju'
      from meets_private.municipality_sync_source_runs sr
      join public.sources s on s.id=sr.source_id
      left join meets_private.source_registry r on r.source_id=sr.source_id
     where sr.state='fallback' and sr.finished_at>now()-interval '1 day'
    union all
    select 'Pašvaldību iknedēļas ielāde: '||case
             when w.failed_at is not null
               then 'palaišana '||to_char(w.failed_at at time zone 'Europe/Riga','DD.MM. HH24:MI')||' neizdevās (pēdējā pilnā ielāde '
                    ||coalesce(to_char(w.last_full at time zone 'Europe/Riga','DD.MM.'),'nav bijusi')||')'
                    ||coalesce(' — '||left(regexp_replace(split_part(w.failed_text,E'\n',1),'^ERROR: *',''),160),'')
             else 'nav pilnas ielādes kopš '||coalesce(to_char(w.last_full at time zone 'Europe/Riga','DD.MM.'),'sākuma')
           end
      from weekly w
     where w.failed_at is not null or w.last_full is null or w.last_full<now()-interval '8 days'
    union all
    select f.kind||f.label||'”: '||coalesce(f.last_error,'ielāde neizdevās')
      from feeds f
     where f.active and f.last_status='failed' and f.last_run_at>now()-interval '1 day'
    union all
    select f.kind||f.label||'”: '||f.zero_runs||' ielādes pēc kārtas bez neviena ieraksta'
      from feeds f
     where f.active and f.feed_format in ('rss','fienta') and f.zero_runs>=3
    union all
    select 'RSS plūsma “'||f.label||'”: starp ielādēm varēja pazust ieraksti (vecākais ieraksts jaunāks par iepriekšējo ielādi) — jāielādē biežāk'
      from feeds f
     where f.active and f.feed_format='rss' and f.gap_detected_at>now()-interval '1 day'
    union all
    select f.kind||f.label||'”: nav veiksmīgas ielādes kopš '
           ||coalesce(to_char(f.last_success_at at time zone 'Europe/Riga','DD.MM.'),'pievienošanas')
      from feeds f
     where f.active and f.created_at<now()-interval '2 days'
       and (f.last_success_at is null or f.last_success_at<now()-interval '2 days')
       and not (f.last_status='failed' and f.last_run_at>now()-interval '1 day')
  ) lines
$function$;
