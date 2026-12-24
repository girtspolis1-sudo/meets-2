-- "Ziņot par kļūdu": a visitor says what is wrong with an event, without an account.
-- One open row per event and kind of mistake; the same mistake reported again only raises
-- its count. Nothing about the visitor is kept (no IP address, account or contact), no
-- e-mail is queued, and only admins read the reports (Admin → Iesniegumi).

create table if not exists public.meets_event_reports(
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  kind text not null check (kind in ('time','place','cancelled','price','duplicate','other')),
  messages text[] not null default '{}' check (cardinality(messages)<=5),
  reports integer not null default 1 check (reports>=1),
  status text not null default 'new' check (status in ('new','fixed','dismissed')),
  admin_note text not null default '' check (length(admin_note)<=1000),
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid
);
create unique index if not exists meets_event_reports_one_open
  on public.meets_event_reports(event_id,kind) where status='new';
create index if not exists meets_event_reports_event on public.meets_event_reports(event_id);
create index if not exists meets_event_reports_created on public.meets_event_reports(created_at);
alter table public.meets_event_reports enable row level security;
-- Read and written only through the functions below.
revoke all on public.meets_event_reports from public,anon,authenticated;

-- Anyone may report a published event that has not ended. At most 200 new rows a day in
-- all, so a script cannot fill the list; five texts a row, 500 characters each.
create or replace function public.meets_report_event(p_event uuid, p_kind text, p_message text default '')
returns jsonb
language plpgsql
volatile
security definer
set search_path to ''
as $$
declare
  v_text text := left(btrim(regexp_replace(coalesce(p_message,''),'[[:cntrl:][:space:]]+',' ','g')),500);
begin
  if p_kind is null or p_kind not in ('time','place','cancelled','price','duplicate','other') then
    raise exception 'Izvēlies, kas nav pareizi.' using errcode='22023';
  end if;
  if p_kind='other' and v_text='' then
    raise exception 'Uzraksti, kas nav pareizi.' using errcode='22023';
  end if;
  if not exists(select 1 from public.events e where e.id=p_event and e.status='published'
                  and coalesce(e.date_to,e.date_from)>=(now() at time zone 'Europe/Riga')::date) then
    raise exception 'Šis pasākums ir beidzies vai vairs nav publicēts.' using errcode='P0002';
  end if;
  if not exists(select 1 from public.meets_event_reports r where r.event_id=p_event and r.kind=p_kind and r.status='new')
     and (select count(*) from public.meets_event_reports r where r.created_at>now()-interval '24 hours')>=200 then
    raise exception 'Šobrīd ziņojumu ir ļoti daudz. Pamēģini vēlāk.' using errcode='54000';
  end if;
  insert into public.meets_event_reports as r(event_id,kind,messages)
  values(p_event,p_kind,case when v_text='' then '{}'::text[] else array[v_text] end)
  on conflict (event_id,kind) where status='new' do update
    set reports=r.reports+1,last_at=now(),
        messages=case when v_text='' or v_text=any(r.messages) or cardinality(r.messages)>=5 then r.messages
                      else r.messages||v_text end;
  return jsonb_build_object('status','ok');
end
$$;

-- Admin: open reports, the nearest event first, then the answers of the last 30 days.
create or replace function public.meets_admin_event_reports(p_session_token text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  if not meets_private.admin_session_valid(p_session_token) then raise exception 'Unauthorized' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(x order by (x->>'status')='new' desc,
            case when x->>'status'='new' then x->>'date_from' end,(x->>'decided_at') desc nulls last,x->>'created_at'),'[]'::jsonb) from (
    select jsonb_build_object('id',r.id,'event_id',r.event_id,'kind',r.kind,'messages',to_jsonb(r.messages),'reports',r.reports,
      'status',r.status,'admin_note',r.admin_note,'created_at',r.created_at,'last_at',r.last_at,'decided_at',r.decided_at,
      'title',e.title,'date_from',e.date_from,'time_from',e.time_from,'event_status',e.status,'venue_name',l.venue_name,
      'source_url',(select es.source_url from public.event_sources es where es.event_id=e.id order by es.id limit 1)) x
      from public.meets_event_reports r
      join public.events e on e.id=r.event_id
      left join public.event_locations l on l.event_id=e.id
     where r.status='new' or r.decided_at>now()-interval '30 days') q);
end
$$;

create or replace function public.meets_admin_decide_event_report(p_session_token text, p_id uuid, p_status text, p_note text default '')
returns jsonb
language plpgsql
volatile
security definer
set search_path to ''
as $$
begin
  if not meets_private.admin_session_valid(p_session_token) then raise exception 'Unauthorized' using errcode='42501'; end if;
  if p_status is null or p_status not in ('fixed','dismissed') then raise exception 'Nederīga atbilde.' using errcode='22023'; end if;
  update public.meets_event_reports
     set status=p_status,admin_note=left(btrim(coalesce(p_note,'')),1000),decided_at=now(),decided_by=auth.uid()
   where id=p_id and status='new';
  if not found then raise exception 'Ziņojums jau ir izskatīts.' using errcode='22023'; end if;
  return jsonb_build_object('status',p_status);
end
$$;

-- Texts are not kept for long: 90 days after the answer, or after the event has ended.
create or replace function meets_private.clean_event_reports()
returns integer
language plpgsql
volatile
security definer
set search_path to ''
as $$
declare v_deleted integer;
begin
  delete from public.meets_event_reports r using public.events e
   where e.id=r.event_id
     and (r.decided_at<now()-interval '90 days'
       or coalesce(e.date_to,e.date_from)<(now() at time zone 'Europe/Riga')::date-90);
  get diagnostics v_deleted=row_count;
  return v_deleted;
end
$$;

revoke execute on function public.meets_report_event(uuid,text,text) from public;
revoke execute on function public.meets_admin_event_reports(text) from public,anon;
revoke execute on function public.meets_admin_decide_event_report(text,uuid,text,text) from public,anon;
revoke execute on function meets_private.clean_event_reports() from public,anon,authenticated;
grant execute on function public.meets_report_event(uuid,text,text) to anon,authenticated;
grant execute on function public.meets_admin_event_reports(text) to authenticated;
grant execute on function public.meets_admin_decide_event_report(text,uuid,text,text) to authenticated;

select cron.schedule('meets-event-reports-cleanup','47 3 * * *',$cron$select meets_private.clean_event_reports()$cron$);
