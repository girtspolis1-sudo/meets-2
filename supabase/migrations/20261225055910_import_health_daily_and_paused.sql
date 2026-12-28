-- Admin -> Importu veselība: LJBL and the LFF youth games get their own rows (until now their
-- failures were hidden behind the weekly LBS and LFF runs), and a daily import counts as late
-- after two days instead of eight. Imports that are switched off (floorball) are no longer
-- repeated in the daily admin digest; nothing is added to any e-mail.
CREATE OR REPLACE FUNCTION meets_private.admin_import_health(p_session_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_municipal_cron boolean;
begin
  if not meets_private.admin_session_valid(p_session_token) then
    raise exception 'Unauthorized' using errcode='42501';
  end if;
  select coalesce(bool_or(active),false) into v_municipal_cron from cron.job where jobname='meets-municipalities-weekly';

  return jsonb_build_object(
    'sports',(
      with runs as (
        select
          case
            when source_key like 'athletics-lv-%' then 'athletics'
            when source_commit like 'ljbl-%' then 'ljbl'
            when source_key like 'lff-youth-%' then 'lff-youth'
            when source_key like 'lff%' then 'lff'
            when source_key like 'estlatbl-%' then 'estlat'
            when source_key like 'lbs-sportradar-%' then 'lbs'
            when source_key like 'handball-%' then 'handball'
            when source_key like 'hockey-%' then 'hockey'
            when source_key like 'volleyball-%' then 'volleyball'
            when source_key like 'floorball-%' then 'floorball'
            when source_key like 'sigulda-%' then 'sigulda'
            else null
          end as family,
          *
        from public.import_runs
      ),
      families as (
        -- max_age: how old the last good run may be. A daily import is late after two days,
        -- not after eight like a weekly one.
        select f.family, f.label, f.job, f.max_age::interval as max_age
          from (values
            ('athletics','Athletics.lv','sync-athletics-events-weekly','8 days'),
            ('lff','LFF','sync-lff-events-weekly','8 days'),
            ('lff-youth','LFF jaunatne','sync-lff-youth-events','4 days'),
            ('estlat','Latvijas–Igaunijas basketbola līga','sync-estlat-basketball-events','8 days'),
            ('lbs','Basket.lv / LBS','sync-lbs-basketball-events','8 days'),
            ('ljbl','LJBL (jaunatnes basketbols)','sync-ljbl-basketball-daily','2 days'),
            ('handball','Handball.lv','sync-handball-events','2 days'),
            ('hockey','LHF (hokejs)','sync-hockey-events','2 days'),
            ('volleyball','Volejbols.lv','sync-volleyball-events','2 days'),
            ('floorball','Floorball.lv','sync-floorball-events','8 days'),
            ('sigulda','Siguldas novads (sigulda.lv)','sync-sigulda-events','8 days')
          ) f(family,label,job,max_age)
      )
      select coalesce(jsonb_agg(jsonb_build_object(
        'key',f.family,
        'label',f.label,
        'cron_active',coalesce((select j.active from cron.job j where j.jobname=f.job limit 1),false),
        'schedule',(select j.schedule from cron.job j where j.jobname=f.job limit 1),
        'last_attempt_at',latest.imported_at,
        'last_status',latest.status,
        'last_success_at',(
          select max(r2.completed_at)
          from runs r2
          where r2.family=f.family and r2.status in ('complete','completed')
        ),
        'expected_count',latest.expected_count,
        'imported_count',latest.imported_count,
        'added_count',latest.added_count,
        'updated_count',latest.updated_count,
        'skipped_count',latest.skipped_count,
        'error',latest.error_text,
        'stale',coalesce((
          select max(r3.completed_at)
          from runs r3
          where r3.family=f.family and r3.status in ('complete','completed')
        ) < now()-f.max_age,true)
      ) order by f.family),'[]'::jsonb)
      from families f
      left join lateral (
        select r.*
        from runs r
        where r.family=f.family
        order by r.imported_at desc
        limit 1
      ) latest on true
    ),
    'municipalities',(
      select coalesce(jsonb_agg(jsonb_build_object(
        'source_id',s.id,
        'domain',s.domain,
        'label',r.display_name,
        'calendar_url',s.calendar_url,
        'source_format',r.source_format,
        'automated',v_municipal_cron,
        'last_attempt_at',r.last_attempt_at,
        'last_success_at',coalesce(r.last_read_at,s.retrieved_on::timestamptz),
        'last_status',r.last_status,
        'last_error',r.last_error,
        'last_result',r.last_result,
        'stale',coalesce(coalesce(r.last_read_at,s.retrieved_on::timestamptz)<now()-interval '8 days',true)
      ) order by r.display_name),'[]'::jsonb)
      from meets_private.source_registry r
      join public.sources s on s.id=r.source_id
      where r.source_format='tvp'
    )
  );
end
$function$
;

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
$function$
;
