-- Rules of supabase/migrations/20261224192109_event_reports.sql. Every check raises on failure.
\set ON_ERROR_STOP on
begin;
insert into public.admin_users values('00000000-0000-0000-0000-0000000000aa');
insert into public.events(id,title,date_from,date_to,status) values
 ('00000000-0000-0000-0000-000000000001','Koncerts',current_date+3,null,'published'),
 ('00000000-0000-0000-0000-000000000002','Beidzies',current_date-3,current_date-2,'published'),
 ('00000000-0000-0000-0000-000000000003','Gaida',current_date+3,null,'pending_review'),
 ('00000000-0000-0000-0000-000000000004','Izstāde',current_date-30,current_date+30,'published');
insert into public.event_sources(event_id,source_url) values('00000000-0000-0000-0000-000000000001','https://example.com/1');

create or replace function pg_temp.fails(p_sql text, p_like text) returns void language plpgsql as $$
begin
 begin execute p_sql; exception when others then
  if sqlerrm not like p_like then raise exception 'wrong error for %: %',p_sql,sqlerrm; end if; return; end;
 raise exception 'did not fail: %',p_sql;
end $$;

-- A visitor without an account: ten times the same mistake is one row.
set local role anon;
do $$ begin
 for i in 1..10 loop perform public.meets_report_event('00000000-0000-0000-0000-000000000001','time','Sākas plkst. '||(i%7)); end loop;
 perform public.meets_report_event('00000000-0000-0000-0000-000000000001','place',E'  Cita\n\tzāle  ');
 perform public.meets_report_event('00000000-0000-0000-0000-000000000004','cancelled',null);
end $$;
select pg_temp.fails($q$select public.meets_report_event('00000000-0000-0000-0000-000000000002','time','x')$q$,'%beidzies%');
select pg_temp.fails($q$select public.meets_report_event('00000000-0000-0000-0000-000000000003','time','x')$q$,'%vairs nav publicēts%');
select pg_temp.fails($q$select public.meets_report_event('00000000-0000-0000-0000-0000000000ff','time','x')$q$,'%vairs nav publicēts%');
select pg_temp.fails($q$select public.meets_report_event('00000000-0000-0000-0000-000000000001','spam','x')$q$,'Izvēlies%');
select pg_temp.fails($q$select public.meets_report_event('00000000-0000-0000-0000-000000000001','other','  ')$q$,'Uzraksti%');
-- The table and the admin functions are closed.
select pg_temp.fails('select * from public.meets_event_reports','permission denied%');
select pg_temp.fails($q$insert into public.meets_event_reports(event_id,kind) values('00000000-0000-0000-0000-000000000001','price')$q$,'permission denied%');
select pg_temp.fails('select public.meets_admin_event_reports(null)','permission denied%');
reset role;
set local role authenticated;
set local request.uid='00000000-0000-0000-0000-0000000000bb';
select pg_temp.fails('select * from public.meets_event_reports','permission denied%');
select pg_temp.fails('select public.meets_admin_event_reports(null)','Unauthorized');
select pg_temp.fails($q$select public.meets_admin_decide_event_report(null,'00000000-0000-0000-0000-000000000001','fixed','')$q$,'Unauthorized');
reset role;

do $$ declare r public.meets_event_reports%rowtype; begin
 select * into r from public.meets_event_reports where kind='time';
 if r.reports<>10 then raise exception 'reports=%',r.reports; end if;
 if cardinality(r.messages)<>5 then raise exception 'messages=%',r.messages; end if;
 if (select count(*) from public.meets_event_reports)<>3 then raise exception 'rows'; end if;
 if (select messages from public.meets_event_reports where kind='place')<>array['Cita zāle'] then raise exception 'text is not cleaned'; end if;
 if (select messages from public.meets_event_reports where kind='cancelled')<>'{}' then raise exception 'empty text kept'; end if;
end $$;

-- An admin reads and answers; the same mistake later opens a new row.
set local role authenticated;
set local request.uid='00000000-0000-0000-0000-0000000000aa';
do $$ declare v jsonb; v_id uuid; begin
 v:=public.meets_admin_event_reports(null);
 if jsonb_array_length(v)<>3 or v->0->>'title'<>'Izstāde' then raise exception 'admin list %',v; end if;
 select (x->>'id')::uuid into v_id from jsonb_array_elements(v) x where x->>'kind'='time';
 if (select x->>'source_url' from jsonb_array_elements(v) x where x->>'kind'='time')<>'https://example.com/1' then raise exception 'source'; end if;
 perform public.meets_admin_decide_event_report(null,v_id,'fixed',' Izlabots laiks ');
 perform pg_temp.fails(format('select public.meets_admin_decide_event_report(null,%L,''fixed'','''')',v_id),'%jau ir izskatīts%');
 perform pg_temp.fails(format('select public.meets_admin_decide_event_report(null,%L,''deleted'','''')',v_id),'Nederīga%');
 perform public.meets_report_event('00000000-0000-0000-0000-000000000001','time','Atkal nepareizi');
 v:=public.meets_admin_event_reports(null);
 if jsonb_array_length(v)<>4 or v->3->>'status'<>'fixed' or v->3->>'admin_note'<>'Izlabots laiks' then raise exception 'after answer %',v; end if;
end $$;
reset role;

-- At most 200 new rows a day; a known mistake can still be counted.
insert into public.events(id,title,date_from,status) select ('10000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,'P'||i,current_date+1,'published' from generate_series(1,200) i;
insert into public.meets_event_reports(event_id,kind) select ('10000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,'time' from generate_series(1,200) i;
set local role anon;
select pg_temp.fails($q$select public.meets_report_event('00000000-0000-0000-0000-000000000001','price','x')$q$,'Šobrīd ziņojumu%');
select public.meets_report_event('00000000-0000-0000-0000-000000000001','time','Vēl');
reset role;

-- Cleaning: 90 days after the answer or after the event; an open report of a coming event stays.
update public.meets_event_reports set decided_at=now()-interval '91 days' where status='fixed';
update public.events set date_from=current_date-100 where id='10000000-0000-0000-0000-000000000001';
do $$ begin
 if meets_private.clean_event_reports()<>2 then raise exception 'cleaning'; end if;
 if not exists(select 1 from public.meets_event_reports where event_id='00000000-0000-0000-0000-000000000001' and kind='time' and status='new') then raise exception 'open report lost'; end if;
 if (select command from cron.job where jobname='meets-event-reports-cleanup') not like '%clean_event_reports%' then raise exception 'cron'; end if;
end $$;
rollback;
\echo event-reports: OK
