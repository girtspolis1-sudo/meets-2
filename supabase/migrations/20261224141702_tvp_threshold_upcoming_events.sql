-- The weekly TVP calendar read (municipality_sync_finalize_source) refused a read that
-- found fewer than half the events of the last accepted read. That count included the
-- days that have passed since: a source refused once kept comparing with an ever older
-- read and could not recover. On 23.12.2026 Dienvidkurzemes novads (36 found against 80
-- of 02.12, of which 10 still to come), Ventspils novads (10 against 49, 6 to come),
-- Dobeles novads (9 against 24, 7 to come) and Ādažu novads (5 against 11, 4 to come)
-- were refused for this reason. Now the comparison counts only the events of the last
-- accepted read dated today or later. The rest of the function is unchanged.

-- The events of a source's last accepted read dated p_today or later; null when the
-- source has no read yet. An old backup without its event list falls back to its count.
create or replace function meets_private.municipality_backup_upcoming_count(p_source bigint,p_today date)
returns integer
language sql
stable
security definer
set search_path to ''
as $$
 select case
   when jsonb_typeof(b.events)='array' and jsonb_array_length(b.events)>0
   then (select count(*)::integer from jsonb_array_elements(b.events) x
          where nullif(x->>'date_from','')::date>=p_today)
   else b.event_count
 end
 from meets_private.municipality_sync_backups b
 where b.source_id=p_source
 order by b.created_at desc,b.id desc
 limit 1
$$;
revoke all on function meets_private.municipality_backup_upcoming_count(bigint,date) from public;

CREATE OR REPLACE FUNCTION meets_private.municipality_sync_finalize_source(p_run uuid, p_source bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 state_row meets_private.municipality_sync_source_runs%rowtype;
 v_previous_count integer; current_count integer; n_failed integer; n_pending integer;
 e uuid; c record; new_count integer:=0; reused_count integer:=0; filled_count integer:=0; is_new boolean;
 backup_json jsonb; log_reason text; v_backup_count integer; v_rows integer;
 today date:=(now() at time zone 'Europe/Riga')::date;
begin
 select * into state_row from meets_private.municipality_sync_source_runs
 where run_id=p_run and source_id=p_source for update;
 if not found then raise exception 'Unknown source run'; end if;
 if state_row.state<>'running' then return jsonb_build_object('status',state_row.state);end if;
 select count(*) filter(where status='failed'),count(*) filter(where status='queued')
 into n_failed,n_pending from meets_private.municipality_refresh_pages
 where batch_id=p_run and source_id=p_source;
 if n_pending>0 then return jsonb_build_object('status','waiting','pages',n_pending);end if;
 select count(*) into current_count from meets_private.municipality_sync_candidates
 where run_id=p_run and source_id=p_source;
 -- Compared with the events of the last accepted read that are still to come: a read
 -- weeks old also lists days that have passed since (24.12.2026).
 v_previous_count:=meets_private.municipality_backup_upcoming_count(p_source,today);
 if n_failed>0 then log_reason:='Ielāde neizdevās: '||n_failed||' kalendāra lapas kļūdas';
 elsif current_count=0 then log_reason:='Avotā nav atrasts neviens derīgs pasākums';
 elsif coalesce(v_previous_count,0)>0 and current_count*2<v_previous_count then
  log_reason:='Ielāde noraidīta: '||current_count||' < 50% no '||v_previous_count||' iepriekšējiem pasākumiem';
 end if;
 if log_reason is not null then
  update meets_private.municipality_sync_source_runs set state='fallback',finished_at=now(),
   previous_count=v_previous_count,unique_count=current_count,detail=log_reason
  where run_id=p_run and source_id=p_source;
  update meets_private.source_registry set last_attempt_at=now(),last_status='partial',last_error=log_reason,
   last_result=jsonb_build_object('state','fallback','run_id',p_run,'active_previous_count',v_previous_count,
   'incoming_count',current_count,'reason',log_reason,'attempted_at',now())
  where source_id=p_source;
  return jsonb_build_object('status','fallback','reason',log_reason,'previous_count',v_previous_count,'current_count',current_count);
 end if;
 for c in select * from meets_private.municipality_sync_candidates
   where run_id=p_run and source_id=p_source order by event_date,title_key
 loop
  e:=null; is_new:=false;
  -- 1. Same page, dates covering this day (RSS event or the HTML event itself).
  select ev.id into e
  from public.events ev
  where ev.status<>'archived'
    and c.event_date between ev.date_from and coalesce(ev.date_to,ev.date_from)
    and exists(select 1 from public.event_sources es where es.event_id=ev.id and es.source_id=p_source
                 and meets_private.tvp_url_key(es.source_url)=meets_private.tvp_url_key(c.source_url))
  order by (ev.import_key like 'rss:%') desc,(ev.date_from=c.event_date) desc,
           case when ev.status='published' then 0 else 1 end,ev.created_at,ev.id limit 1;
  -- 2. Same day and title.
  if e is null then
   select ev.id into e
   from public.events ev
   join public.event_sources es on es.event_id=ev.id and es.source_id=p_source
   where ev.date_from=c.event_date
     and lower(btrim(regexp_replace(coalesce(ev.title,''),'[[:space:]]+',' ','g')))=c.title_key
   order by case when ev.status='published' then 0 else 1 end,ev.created_at,ev.id limit 1;
  end if;
  -- 3. Same address as written.
  if e is null then
   select ev.id into e from public.events ev
    join public.event_sources es on es.event_id=ev.id and es.source_id=p_source
   where es.source_url=c.source_url order by ev.created_at,ev.id limit 1;
  end if;
  if e is null then
   insert into public.events(import_key,title,description,date_from,date_to,time_from,time_to,
    time_type,schedule_type,attendance_mode,record_type,status,price_status,review_status,quality_flags,import_run_id,primary_category)
   values(encode(extensions.digest(p_source::text||'|'||c.event_date::text||'|'||c.title_key,'sha256'),'hex'),
    c.title,'',c.event_date,c.event_date,c.time_from,c.time_to,
    case when c.time_from is null then 'unspecified' when c.time_to is null then 'start_only' else 'fixed_interval' end,
    'single_day','in_person','event','pending_review','unknown','needs_review',
    array['municipality_weekly_sync','location_unverified'],p_run,nullif(c.category,''))
   on conflict(import_key) do nothing returning id into e;
   if e is null then
    select id into e from public.events
     where import_key=encode(extensions.digest(p_source::text||'|'||c.event_date::text||'|'||c.title_key,'sha256'),'hex');
   else
    is_new:=true;
    insert into public.event_locations(event_id,venue_name,address_raw,municipality_id,source_municipality_id,location_precision,location_quality,location_note,municipality_basis,country_code)
    select e,c.venue,c.venue,s.municipality_id,s.municipality_id,'unresolved','missing_point',
    'Jauns pašvaldības pasākums: pirms publicēšanas jāverificē adrese.',
    'Pašvaldības avots; norises teritorija jāverificē.','LV'
    from public.sources s where s.id=p_source;
    insert into public.event_occurrences(event_id,occurrence_key,occurrence_kind,date_from,date_to,time_from,time_to,time_type,starts_at,ends_at)
    values(e,'source','confirmed_date',c.event_date,c.event_date,c.time_from,c.time_to,
     case when c.time_from is null then 'unspecified' when c.time_to is null then 'start_only' else 'fixed_interval' end,
     case when c.time_from is null then null else (c.event_date+c.time_from) at time zone 'Europe/Riga' end,
     case when c.time_to is null then null else (c.event_date+c.time_to) at time zone 'Europe/Riga' end)
    on conflict(event_id,occurrence_key) do nothing;
    new_count:=new_count+1;
   end if;
  end if;
  if e is not null and not is_new then
   -- Fill only what is empty; RSS and admin values stay.
   update public.events ev
      set time_from=coalesce(ev.time_from,c.time_from),
          time_to=case when ev.time_to is null and c.time_to is not null
                        and (ev.time_from is null or ev.time_from=c.time_from) then c.time_to else ev.time_to end,
          primary_category=coalesce(ev.primary_category,nullif(c.category,'')),
          updated_at=now()
    where ev.id=e and ev.status not in ('archived','cancelled')
      and ev.date_from=c.event_date and coalesce(ev.date_to,ev.date_from)=c.event_date
      and ((ev.time_from is null and c.time_from is not null)
        or (ev.time_to is null and c.time_to is not null and (ev.time_from is null or ev.time_from=c.time_from))
        or (ev.primary_category is null and nullif(c.category,'') is not null));
   get diagnostics v_rows=row_count;
   if v_rows>0 then
    filled_count:=filled_count+1;
    update public.events ev
       set time_type=case when ev.time_from is null then 'unspecified' when ev.time_to is null then 'start_only' else 'fixed_interval' end
     where ev.id=e;
    update public.event_occurrences o
       set time_from=ev.time_from,time_to=ev.time_to,time_type=ev.time_type,
           starts_at=case when ev.time_from is null then null else (o.date_from+ev.time_from) at time zone 'Europe/Riga' end,
           ends_at=case when ev.time_to is null then null else (coalesce(o.date_to,o.date_from)+ev.time_to) at time zone 'Europe/Riga' end
      from public.events ev
     where ev.id=e and o.event_id=e and o.occurrence_key='source';
   end if;
   update public.event_locations l
      set venue_name=c.venue,address_raw=coalesce(nullif(btrim(l.address_raw),''),c.venue)
    where l.event_id=e and l.verified_at is null and nullif(btrim(coalesce(l.venue_name,'')),'') is null
      and nullif(btrim(coalesce(c.venue,'')),'') is not null;
  end if;
  if e is not null then
   if c.category is not null and length(c.category) between 1 and 200 then
    insert into public.categories(name) values(c.category) on conflict(name) do nothing;
    insert into public.event_categories(event_id,category_id)
     select e,id from public.categories where name=c.category on conflict do nothing;
   end if;
   perform meets_private.feed_event_source(e,p_source,c.source_url,'html',today,false);
   if not exists(select 1 from public.events x where x.id=e and x.import_run_id=p_run) then
    reused_count:=reused_count+1;
   end if;
  end if;
 end loop;
 select coalesce(jsonb_agg(
  jsonb_build_object('title',x.title,'date_from',x.event_date,'url',x.source_url,
   'venue',x.venue,'category',x.category,'time_from',x.time_from,'time_to',x.time_to)
  order by x.event_date,x.title_key),'[]'::jsonb)
 into backup_json from meets_private.municipality_sync_candidates x
 where x.run_id=p_run and x.source_id=p_source;
 insert into meets_private.municipality_sync_backups(source_id,run_id,event_count,events,origin)
 values(p_source,p_run,current_count,backup_json,'weekly');
 delete from meets_private.municipality_sync_backups b where b.source_id=p_source and b.id not in
  (select id from meets_private.municipality_sync_backups where source_id=p_source
   order by created_at desc,id desc limit 2);
 select count(*) into v_backup_count from meets_private.municipality_sync_backups where source_id=p_source;
 update meets_private.municipality_sync_source_runs set state='accepted',finished_at=now(),
  previous_count=v_previous_count,unique_count=current_count,added_count=new_count,
  matched_count=reused_count,detail='Validēta ielāde; iepriekšējie notikumi nav dzēsti'
 where run_id=p_run and source_id=p_source;
 update meets_private.source_registry set last_attempt_at=now(),last_read_at=now(),last_status='success',last_error=null,
  last_result=jsonb_build_object('state','accepted','run_id',p_run,'incoming_count',current_count,
   'previous_count',v_previous_count,'added',new_count,'matched',reused_count,'filled',filled_count,
   'backups',v_backup_count,'completed_at',now())
 where source_id=p_source;
 update public.sources set retrieved_on=today where id=p_source;
 return jsonb_build_object('status','accepted','items',current_count,'new',new_count,'matched',reused_count,
  'filled',filled_count,'backups',v_backup_count);
end $function$;
