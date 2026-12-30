-- A minimal copy of the production objects the weekly municipality read uses, as they were on
-- 30.12.2026, so that repeated pg_net request numbers can be tested in an empty Postgres:
--   psql -d scratch -f tests/sql/municipality-answers-stub.sql
--   psql -d scratch -f supabase/migrations/20261230061851_municipality_repeated_request_ids.sql
--   psql -d scratch -f tests/sql/municipality-answers.test.sql
create schema if not exists meets_private;
create schema if not exists cron;
create schema if not exists net;

-- pg_net: the numbers come from a sequence that starts again after a crash of the database.
create sequence net.http_request_queue_id_seq;
create table net._http_response(id bigint,status_code integer,content_type text,headers jsonb,content text,
 timed_out boolean,error_msg text,created timestamptz not null default now());
create function net.http_get(url text,params jsonb default '{}',headers jsonb default '{}',timeout_milliseconds integer default 5000)
 returns bigint language sql as $$ select nextval('net.http_request_queue_id_seq') $$;

create table cron.job(jobid bigserial primary key,jobname text unique,schedule text,active boolean not null default true);
create table cron.job_run_details(jobid bigint,runid bigserial primary key,status text,return_message text,
 start_time timestamptz,end_time timestamptz);

create table public.sources(id bigint primary key,domain text,calendar_url text,municipality_id bigint,retrieved_on date);
create table public.import_runs(id uuid primary key default gen_random_uuid(),source_key text,source_commit text,
 snapshot_date date,imported_at timestamptz not null default now(),status text,expected_count integer,imported_count integer,
 completed_at timestamptz,added_count integer,updated_count integer,skipped_count integer,error_text text);
create table meets_private.source_registry(source_id bigint,display_name text,source_format text,last_read_at timestamptz,
 last_attempt_at timestamptz,last_status text,last_error text,last_result jsonb);
create table meets_private.calendar_feeds(id bigint primary key,url text,label text,feed_format text,active boolean not null default true,
 last_status text,last_error text,last_run_at timestamptz,last_success_at timestamptz,zero_runs integer not null default 0,
 gap_detected_at timestamptz,created_at timestamptz not null default now()-interval '60 days');

create table meets_private.municipality_sync_runs(id uuid primary key default gen_random_uuid(),
 state text not null default 'running' check(state in ('running','completed','partial','failed')),
 started_at timestamptz not null default now(),finished_at timestamptz,source_count integer not null default 0,
 accepted_count integer not null default 0,fallback_count integer not null default 0,added_count integer not null default 0,
 message text not null default '');
create unique index idx_municipality_single_running on meets_private.municipality_sync_runs(state) where state='running';
create table meets_private.municipality_sync_source_runs(
 run_id uuid not null references meets_private.municipality_sync_runs(id) on delete cascade,source_id bigint not null references public.sources(id),
 state text not null default 'running' check(state in ('running','accepted','fallback')),expected_pages integer not null default 12,
 finished_at timestamptz,previous_count integer,seen_count integer not null default 0,unique_count integer not null default 0,
 added_count integer not null default 0,matched_count integer not null default 0,detail text,primary key(run_id,source_id));
create table meets_private.municipality_sync_candidates(
 run_id uuid not null references meets_private.municipality_sync_runs(id) on delete cascade,source_id bigint not null references public.sources(id),
 event_date date not null,title_key text not null,title text not null,source_url text not null,venue text,category text,
 time_from time,time_to time,added_at timestamptz not null default now(),primary key(run_id,source_id,event_date,title_key));
create table meets_private.municipality_refresh_pages(id bigint generated always as identity primary key,batch_id uuid not null,
 source_id bigint not null references public.sources(id),page integer not null check(page between 0 and 15),
 request_id bigint not null unique,status text not null default 'queued' check(status in ('queued','completed','failed')),
 queued_at timestamptz not null default now(),processed_at timestamptz,attempts integer not null default 1,
 found_count integer not null default 0,new_count integer not null default 0,existing_count integer not null default 0,
 skipped_count integer not null default 0,error text,unique(batch_id,source_id,page));

-- The real one writes the events; here it only closes the source.
create function meets_private.municipality_sync_finalize_source(p_run uuid,p_source bigint) returns jsonb language plpgsql as $$
begin
 update meets_private.municipality_sync_source_runs set state='accepted',finished_at=now(),
  unique_count=(select count(*) from meets_private.municipality_sync_candidates where run_id=p_run and source_id=p_source)
 where run_id=p_run and source_id=p_source;
 return '{}'::jsonb;
end $$;

CREATE OR REPLACE FUNCTION meets_private.decode_tvp_text(p_raw text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 select btrim(regexp_replace(replace(replace(replace(replace(replace(replace(replace(
 coalesce(p_raw,''),'&quot;','"'),'&#039;',chr(39)),'&#39;',chr(39)),
 '&amp;','&'),'&nbsp;',' '),'&lt;','<'),'&gt;','>'),'[[:space:]]+',' ','g'));
$function$;
CREATE OR REPLACE FUNCTION meets_private.parse_lv_calendar_date(p_raw text)
 RETURNS date
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare m text[]; y integer;mon integer; d integer;
begin
 m:=regexp_match(btrim(regexp_replace(coalesce(p_raw,''),'[[:space:]]+',' ','g')),
 '^([0-9]{1,2})[.]?[[:space:]]+([[:alpha:]āčēģīķļņšūž]+),?[[:space:]]+([0-9]{4})$','i');
 if m is null then return null; end if;
 mon:=array_position(array['janvāris','februāris','marts','aprīlis','maijs','jūnijs',
 'jūlijs','augusts','septembris','oktobris','novembris','decembris'],lower(m[2]));
 if mon is null then return null; end if;
 d:=m[1]::integer;y:=m[3]::integer;
 return make_date(y,mon,d);
exception when others then return null;
end $function$;

-- The start of the weekly read as it is in production (the migration does not change it).
CREATE OR REPLACE FUNCTION meets_private.municipality_sync_start(p_domain text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_run uuid; v_active uuid; v_sources integer; v_pages integer; v_key text;
begin
 if not pg_try_advisory_xact_lock(201026,1125) then return jsonb_build_object('state','busy');end if;
 select id into v_active from meets_private.municipality_sync_runs where state='running' order by started_at desc limit 1;
 if v_active is not null then return jsonb_build_object('state','already_running','run_id',v_active);end if;
 if p_domain is not null and not exists(select 1 from public.sources s where s.domain=p_domain and s.municipality_id is not null) then
   raise exception 'Unknown municipality source';
 end if;
 delete from meets_private.municipality_refresh_pages
 where processed_at<now()-interval '90 days' and status<>'queued';
 delete from meets_private.municipality_sync_runs
 where finished_at<now()-interval '90 days';
 insert into meets_private.municipality_sync_runs(state) values('running') returning id into v_run;
 v_key:='municipality-weekly:'||v_run::text;
 insert into public.import_runs(id,source_key,source_commit,snapshot_date,status,expected_count,imported_count)
 values(v_run,v_key,'tvp-stage-validation-v2',(now() at time zone 'Europe/Riga')::date,'loading',0,0);
 insert into meets_private.municipality_sync_source_runs(run_id,source_id,expected_pages)
 select v_run,s.id,12 from public.sources s
 join meets_private.source_registry r on r.source_id=s.id
 where s.municipality_id is not null and r.source_format='tvp'
   and (p_domain is null or s.domain=p_domain);
 get diagnostics v_sources=row_count;
 if v_sources=0 then raise exception 'No active municipality sources';end if;
 insert into meets_private.municipality_refresh_pages(batch_id,source_id,page,request_id)
 select v_run,s.id,p.page,
  net.http_get(url:='https://www.'||s.domain||'/lv/notikumu-kalendars?page='||p.page::text,
    timeout_milliseconds:=15000)
 from meets_private.municipality_sync_source_runs sr
 join public.sources s on s.id=sr.source_id
 cross join lateral generate_series(0,11) p(page)
 where sr.run_id=v_run;
 get diagnostics v_pages=row_count;
 update meets_private.municipality_sync_runs set source_count=v_sources where id=v_run;
 return jsonb_build_object('state','started','run_id',v_run,'sources',v_sources,'pages',v_pages);
end $function$;

CREATE FUNCTION meets_private.process_municipality_refresh_page(p_page_id bigint) RETURNS jsonb LANGUAGE sql AS $$ select '{}'::jsonb $$;
CREATE OR REPLACE FUNCTION meets_private.process_municipality_refresh_page_safe(p_page_id bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 return meets_private.process_municipality_refresh_page(p_page_id);
exception when others then
 update meets_private.municipality_refresh_pages set status='failed',processed_at=now(),error=left(sqlerrm,500)
 where id=p_page_id and status='queued';
 return jsonb_build_object('status','failed','reason',left(sqlerrm,150));
end $function$;

insert into public.sources(id,domain,municipality_id) values (1,'balvi.lv',1),(2,'ludzasnovads.lv',2);
insert into meets_private.source_registry(source_id,display_name,source_format) values (1,'Balvu novads','tvp'),(2,'Ludzas novads','tvp');
insert into cron.job(jobname,schedule) values ('meets-municipalities-weekly','0 3 * * 3');
-- Every other import is switched off here, so that import_problems() speaks only of the municipalities.
insert into cron.job(jobname,schedule,active) select j,'0 0 * * *',false from unnest(array['sync-athletics-events-weekly','sync-lff-events-weekly',
 'sync-lff-youth-events','sync-estlat-basketball-events','sync-lbs-basketball-events','sync-ljbl-basketball-daily','sync-handball-events',
 'sync-hockey-events','sync-volleyball-events','sync-floorball-events','sync-sigulda-events']) j;
