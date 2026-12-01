-- Fienta (fienta.com) public events API as a source of events in Latvia
-- (claude/prompt_fienta_imports.md, PR1).
--
-- * Fienta is a format of meets_private.calendar_feeds ('fienta'), so it shows in
--   Admin → Avoti with the other feeds, but it is read by its own edge function
--   sync-fienta-events (about 160 events in the 3-month window, too many for the
--   shared sync-calendar-feeds run). sync-calendar-feeds never gets Fienta rows.
-- * The source fienta.com starts hidden (map_visible=false): auto_publish_verified_imports
--   does not publish its events and the import does not call meets_import_publish_if_ready
--   while it is hidden. The owner turns it on after a week of review.
-- * The feed row starts inactive: sync-fienta-events then only answers dry runs. PR2
--   switches the feed and its cron job on.
-- * A Fienta event that looks like an event of another source on the same day gets the
--   flag possible_duplicate and is never published until an admin clears the flag.
-- * Category codes are mapped in the parser (_shared/fienta.js), not in
--   category_alias_mappings: that table is the global vocabulary the events trigger
--   applies to every import, and English codes there would leak into other sources.
-- * Image columns for PR3 (no catalogue change yet).

-- 1. Format and skip reasons -------------------------------------------------------------
alter table meets_private.calendar_feeds drop constraint if exists calendar_feeds_feed_format_check;
alter table meets_private.calendar_feeds
  add constraint calendar_feeds_feed_format_check check (feed_format in ('ics','rss','fienta'));
alter table meets_private.calendar_feeds add column if not exists last_skip_reasons jsonb;

-- 2. Source and feed ----------------------------------------------------------------------
insert into public.sources(domain,calendar_url,map_visible)
values('fienta.com','https://fienta.com/api/v1/public/events?country=LV&locale=lv',false)
on conflict(domain) do nothing;

insert into meets_private.calendar_feeds(url,label,municipality_id,source_id,active,feed_format,feed_format_locked,skip_types)
select 'https://fienta.com/api/v1/public/events?country=LV&locale=lv','Fienta (Latvija)',null,s.id,false,'fienta',true,'{}'::text[]
  from public.sources s where s.domain='fienta.com'
on conflict(url) do nothing;

-- 3. Feeds for sync-calendar-feeds: never Fienta ------------------------------------------
create or replace function public.meets_calendar_feeds_for_sync(p_feed_id bigint default null)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'url',f.url,'label',f.label,'municipality_id',f.municipality_id,
           'source_id',f.source_id,'default_category',f.default_category,'feed_format',f.feed_format,
           'feed_format_locked',f.feed_format_locked,'skip_types',to_jsonb(f.skip_types)) order by f.id),'[]'::jsonb)
    from meets_private.calendar_feeds f
   where ((p_feed_id is null and f.active) or f.id=p_feed_id) and f.feed_format<>'fienta'
$$;

-- "Ielādēt tagad" and saving a feed: a Fienta row goes to its own function.
create or replace function meets_private.run_calendar_feeds(p_feed_id bigint default null)
returns bigint
language sql
security definer
set search_path to ''
as $$
  with target as (
    select exists(select 1 from meets_private.calendar_feeds f where f.id=p_feed_id and f.feed_format='fienta') as fienta
  )
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='meets_project_url')||'/functions/v1/'
           ||case when t.fienta then 'sync-fienta-events' else 'sync-calendar-feeds' end,
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='meets_publishable_key')),
    body := jsonb_build_object('feedId',p_feed_id),
    timeout_milliseconds := case when t.fienta then 300000 else 150000 end)
  from target t
$$;

-- The Fienta feed for sync-fienta-events, with whether its source is shown.
create or replace function public.meets_fienta_feed()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  select jsonb_build_object('id',f.id,'url',f.url,'label',f.label,'source_id',f.source_id,'active',f.active,
           'source_visible',coalesce(s.map_visible,true))
    from meets_private.calendar_feeds f left join public.sources s on s.id=f.source_id
   where f.feed_format='fienta' order by f.id limit 1
$$;
revoke all on function public.meets_fienta_feed() from public,anon,authenticated;
grant execute on function public.meets_fienta_feed() to service_role;

-- 4. Run result with skip reasons ---------------------------------------------------------
drop function if exists public.meets_calendar_feed_finished(bigint,text,integer,integer,text,bigint,integer,integer,text,integer,timestamptz);
create function public.meets_calendar_feed_finished(
  p_feed_id bigint,p_status text,p_found integer,p_created integer,p_error text,p_source_id bigint,
  p_updated integer default null,p_skipped integer default null,p_format text default null,
  p_feed_items integer default null,p_oldest_pub timestamptz default null,p_skip_reasons jsonb default null)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v_prev timestamptz;
begin
  select last_success_at into v_prev from meets_private.calendar_feeds where id=p_feed_id;
  update meets_private.calendar_feeds
     set last_run_at=now(),last_status=p_status,last_error=p_error,
         last_found=coalesce(p_found,last_found),last_created=coalesce(p_created,last_created),
         last_updated=case when p_status='success' then p_updated else last_updated end,
         last_skipped=case when p_status='success' then p_skipped else last_skipped end,
         last_feed_items=case when p_status='success' then p_feed_items else last_feed_items end,
         last_skip_reasons=case when p_status='success' then p_skip_reasons else last_skip_reasons end,
         source_id=coalesce(source_id,p_source_id),
         feed_format=case when not feed_format_locked and p_format in ('ics','rss') then p_format else feed_format end,
         last_success_at=case when p_status='success' then now() else last_success_at end,
         last_oldest_pub_at=case when p_status='success' then p_oldest_pub else last_oldest_pub_at end,
         gap_detected_at=case when p_status='success' and p_oldest_pub is not null and v_prev is not null
                                and coalesce(p_feed_items,0)>=20 and p_oldest_pub>v_prev
                              then now() else gap_detected_at end,
         zero_runs=case when p_status<>'success' then zero_runs
                        when coalesce(p_feed_items,p_found,0)=0 then zero_runs+1 else 0 end
   where id=p_feed_id;
end
$$;
revoke all on function public.meets_calendar_feed_finished(bigint,text,integer,integer,text,bigint,integer,integer,text,integer,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.meets_calendar_feed_finished(bigint,text,integer,integer,text,bigint,integer,integer,text,integer,timestamptz,jsonb) to service_role;

-- 5. Admin → Avoti: skip reasons; Fienta allowed as a format ------------------------------
create or replace function meets_private.admin_calendar_feeds(p_session_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare today date:=(now() at time zone 'Europe/Riga')::date;
begin
  if not meets_private.admin_session_valid(p_session_token) then raise exception 'Unauthorized' using errcode='42501'; end if;
  return jsonb_build_object(
    'feeds',(select coalesce(jsonb_agg(jsonb_build_object(
        'id',f.id,'url',f.url,'label',f.label,'municipality_id',f.municipality_id,'municipality',m.name,
        'default_category',f.default_category,'active',f.active,'last_run_at',f.last_run_at,'last_status',f.last_status,
        'last_error',f.last_error,'last_found',f.last_found,'last_created',f.last_created,'last_updated',f.last_updated,
        'last_skipped',f.last_skipped,'last_feed_items',f.last_feed_items,'last_success_at',f.last_success_at,
        'last_skip_reasons',f.last_skip_reasons,'source_visible',coalesce(s.map_visible,true),
        'feed_format',f.feed_format,'feed_format_locked',f.feed_format_locked,'skip_types',to_jsonb(f.skip_types),
        'gap_detected_at',f.gap_detected_at,'zero_runs',f.zero_runs,
        'upcoming',(select count(*) from public.events e where coalesce(e.date_to,e.date_from)>=today and e.status<>'archived'
                      and (e.import_key like f.feed_format||':'||f.id||':%'
                           or exists(select 1 from public.event_sources es where es.event_id=e.id and es.source_id=f.source_id
                                       and es.seen_via ? f.feed_format))),
        'published',(select count(*) from public.events e where coalesce(e.date_to,e.date_from)>=today and e.status='published'
                      and (e.import_key like f.feed_format||':'||f.id||':%'
                           or exists(select 1 from public.event_sources es where es.event_id=e.id and es.source_id=f.source_id
                                       and es.seen_via ? f.feed_format)))
      ) order by f.feed_format desc,f.label),'[]'::jsonb)
      from meets_private.calendar_feeds f
      left join public.municipalities m on m.id=f.municipality_id
      left join public.sources s on s.id=f.source_id),
    'municipalities',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) order by name),'[]'::jsonb)
      from public.municipalities where name ~ ' (novads|valstspilsēta)$'));
end
$$;

create or replace function meets_private.admin_save_calendar_feed(
  p_session_token text,p_id bigint,p_url text,p_label text,p_municipality_id bigint,p_default_category text,p_active boolean,
  p_feed_format text,p_skip_types text[])
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare v_id bigint; v_url text:=btrim(coalesce(p_url,'')); v_run boolean;
        v_format text:=nullif(lower(btrim(coalesce(p_feed_format,''))),'');
        v_skip text[]:=(select coalesce(array_agg(distinct lower(btrim(x))) filter (where btrim(x)<>''),'{}')
                          from unnest(coalesce(p_skip_types,'{}'::text[])) x);
        v_default_skip text[]:=array['domes sēde','komitejas sēde','komiteju sēde','ārkārtas sēde','pašvaldības darba kalendārs'];
begin
  if not meets_private.admin_session_valid(p_session_token) then raise exception 'Unauthorized' using errcode='42501'; end if;
  v_url:=regexp_replace(v_url,'^webcal://','https://','i');
  if v_url !~ '^https?://[^/\s]+\.[^/\s]+' then raise exception 'Ievadi pilnu kalendāra saiti (https://…)' using errcode='22023'; end if;
  if length(btrim(coalesce(p_label,''))) not between 2 and 120 then raise exception 'Ievadi avota nosaukumu' using errcode='22023'; end if;
  if v_format is not null and v_format not in ('ics','rss','fienta') then raise exception 'Formāts var būt ICS, RSS vai Fienta' using errcode='22023'; end if;
  if v_format is null and v_url ~* '^https://fienta\.com/api/' then v_format:='fienta'; end if;
  if v_format is null and v_url ~* '/rss(/|$|\?)|\.rss$|/feed/?$' then v_format:='rss'; end if;
  if p_id is null then
    insert into meets_private.calendar_feeds(url,label,municipality_id,default_category,active,feed_format,feed_format_locked,skip_types)
    values(v_url,btrim(p_label),p_municipality_id,nullif(btrim(coalesce(p_default_category,'')),''),coalesce(p_active,true),
           coalesce(v_format,'ics'),(p_feed_format is not null and btrim(p_feed_format)<>'') or v_format='fienta',
           case when p_skip_types is null then v_default_skip else v_skip end)
    returning id into v_id;
    v_run:=coalesce(p_active,true);
  else
    select coalesce(p_active,true) and not active into v_run from meets_private.calendar_feeds where id=p_id;
    update meets_private.calendar_feeds
       set url=v_url,label=btrim(p_label),municipality_id=p_municipality_id,
           default_category=nullif(btrim(coalesce(p_default_category,'')),''),active=coalesce(p_active,active),
           -- A Fienta feed stays Fienta.
           feed_format=case when feed_format='fienta' then 'fienta' else coalesce(v_format,feed_format) end,
           feed_format_locked=feed_format='fienta' or (p_feed_format is not null and btrim(p_feed_format)<>''),
           skip_types=case when p_skip_types is null then skip_types else v_skip end,
           updated_at=now()
     where id=p_id returning id into v_id;
    if v_id is null then raise exception 'Kalendāra saite nav atrasta' using errcode='P0002'; end if;
  end if;
  if v_run then perform meets_private.run_calendar_feeds(v_id); end if;
  return jsonb_build_object('id',v_id,'started',coalesce(v_run,false));
exception when unique_violation then
  raise exception 'Šī kalendāra saite jau ir pievienota' using errcode='23505';
end
$$;

-- 6. Import health: Fienta named as such, empty runs counted as for RSS ------------------
create or replace function meets_private.import_problems()
 returns text[]
 language sql
 stable security definer
 set search_path to ''
as $function$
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
      from (values ('Vieglatlētika'),('Futbols (LFF)'),('Futbols (LFF jaunatne)'),('Latvijas–Igaunijas basketbola līga'),('Basketbols (LBS)'),('Basketbols (LJBL)'),('Handbols'),
                   ('Hokejs (LHF)'),('Volejbols (LVF)'),('Florbols (LFS)'),('Siguldas novads')) f(family)
      left join runs r on r.family=f.family
     group by f.family
  ), feeds as (
    select f.*,case f.feed_format when 'rss' then 'RSS plūsma “' when 'fienta' then 'Fienta “' else 'Kalendāra saite “' end as kind
      from meets_private.calendar_feeds f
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

-- 7. A possible duplicate is never published ----------------------------------------------
create or replace function meets_private.event_publishability(p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_event public.events%rowtype;
  v_location public.event_locations%rowtype;
begin
  select * into v_event from public.events where id=p_event_id;
  if v_event.id is null then
    return jsonb_build_object('allowed',false,'reason','Pasākums nav atrasts.');
  end if;

  if 'possible_duplicate'=any(coalesce(v_event.quality_flags,'{}'::text[])) then
    return jsonb_build_object('allowed',false,'reason','Iespējams dublikāts ar cita avota pasākumu; jāpārskata adminā.');
  end if;

  if v_event.attendance_mode='online' then
    return jsonb_build_object('allowed',true,'reason','Tiešsaistes pasākumam fiziska lokācija nav obligāta.');
  end if;

  select * into v_location from public.event_locations where event_id=p_event_id;
  if v_location.event_id is null then
    return jsonb_build_object('allowed',false,'reason','Nav norises vietas ieraksta.');
  end if;

  if v_location.location_quality='verified_exact'
     and v_location.venue_point is not null
     and v_location.verified_at is not null then
    return jsonb_build_object('allowed',true,'reason','Precīza lokācija verificēta.');
  end if;

  if v_location.location_quality='source_exact'
     and v_location.venue_point is not null
     and exists (select 1 from meets_private.location_auto_places p
                  where p.id=v_location.location_auto_place_id and p.active
                    and p.method in ('address_register','culture_institution')) then
    return jsonb_build_object('allowed',true,'reason','Precīza adrese no oficiāla reģistra.');
  end if;

  return jsonb_build_object(
    'allowed',false,
    'reason',case coalesce(v_location.location_quality,'missing_point')
      when 'fallback_center' then 'Izmantots centra aizvietojuma punkts.'
      when 'venue_area' then 'Norises vieta ir tikai aptuvena.'
      when 'venue_unverified' then 'Norises vietas punkts nav verificēts.'
      when 'source_exact' then 'Avotā ir precīza vieta, bet nav admin verifikācijas.'
      when 'missing_point' then 'Nav precīza kartes punkta.'
      else 'Lokācija nav precīzi verificēta.'
    end,
    'location_quality',v_location.location_quality
  );
end
$function$;

create or replace function meets_private.auto_publish_verified_imports()
returns integer
language sql
security definer
set search_path to ''
as $function$
  -- Imported upcoming events from sources the admin keeps visible are published as soon
  -- as their exact location is verified or comes from an official register (the same rule
  -- as meets_private.event_publishability, enforced again by the enforce_publish_quality trigger).
  -- A possible duplicate waits for an admin.
  with published as (
    update public.events e
    set status = 'published', updated_at = now()
    where e.status = 'pending_review'
      and e.import_key is not null
      and not ('possible_duplicate' = any(coalesce(e.quality_flags,'{}'::text[])))
      and coalesce(e.date_to, e.date_from) >= (now() at time zone 'Europe/Riga')::date
      and exists (
        select 1 from public.event_locations l
        where l.event_id = e.id
          and l.venue_point is not null
          and ((l.location_quality = 'verified_exact' and l.verified_at is not null)
            or (l.location_quality = 'source_exact' and exists (
                  select 1 from meets_private.location_auto_places p
                  where p.id = l.location_auto_place_id and p.active
                    and p.method in ('address_register','culture_institution'))))
      )
      and not exists (
        select 1 from public.event_sources es join public.sources s on s.id = es.source_id
        where es.event_id = e.id and s.map_visible is false
      )
    returning 1
  )
  select count(*)::integer from published
$function$;

-- 8. Image columns for imported pictures (PR3) --------------------------------------------
alter table public.events
  add column if not exists image_path text,
  add column if not exists image_width integer,
  add column if not exists image_height integer,
  add column if not exists image_source text,
  add column if not exists image_source_url text,
  add column if not exists image_checked_at timestamptz;
do $$ begin
  alter table public.events add constraint events_image_source_url_https
    check (image_source_url is null or image_source_url ~ '^https://');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.events add constraint events_image_size
    check (image_path is null or (image_width > 0 and image_height > 0));
exception when duplicate_object then null; end $$;

-- 9. Nightly job, switched off until PR2 ---------------------------------------------------
select cron.schedule('sync-fienta-events', '10 4 * * *', $cmd$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='meets_project_url')||'/functions/v1/sync-fienta-events',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='meets_publishable_key')),
    body := '{}'::jsonb, timeout_milliseconds := 300000)
$cmd$);
select cron.alter_job((select jobid from cron.job where jobname = 'sync-fienta-events'), active := false);
