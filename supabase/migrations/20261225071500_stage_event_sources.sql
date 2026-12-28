-- Programmes of sixteen Latvian theatres, concert halls, arenas, concert organisers and a museum
-- (supabase/functions/sync-stage-events, rules in _shared/stage-events.js): the sources, a job for each on three
-- nights a week, their rows in Admin -> Importu veselība and the point of Jaunais Rīgas teātris. Deploy the
-- function first. The function also reads twenty-seven calendars in Lithuania and Estonia; they are added later,
-- once a week, by a migration of their own (claude/ielazu_biezums_un_limiti_2026-12-28.md). Nothing is added to
-- any e-mail: meets_private.import_problems() does not read these imports.

-- No municipality: Admin -> Avoti would take them for calendars of the city of Riga, and their nightly runs
-- would hide a week without riga.lv.
insert into public.sources(domain,calendar_url) values
  ('dailesteatris.lv','https://dailesteatris.lv/lv/kalendars'),
  ('opera.lv','https://opera.lv/lv/kalendars/'),
  ('jrt.lv','https://www.jrt.lv/repertuars/'),
  ('mct.lv','https://www.mct.lv/lv/kalendars'),
  ('lelluteatris.lv','https://www.lelluteatris.lv/lv/repertuars'),
  ('vefkp.lv','https://www.vefkp.lv/pasakumi/'),
  ('latvijaskoncerti.lv','https://latvijaskoncerti.lv/lv/kalendars/'),
  ('valmierasteatris.lv','https://valmierasteatris.lv/kalendars/'),
  ('git.lv','https://git.lv/lv/events/program'),
  ('dirtydealteatro.lv','https://dirtydealteatro.lv/lv/repertuars'),
  ('hanzasperons.lv','https://hanzasperons.lv/visi-pasakumi/'),
  ('dzintarukoncertzale.lv','https://dzintarukoncertzale.lv/kalendars/'),
  ('cirks.lv','https://cirks.lv/kalendars/'),
  ('xiaomi-arena.com','https://xiaomi-arena.com/lv'),
  ('latgalesgors.lv','https://latgalesgors.lv/lv/notikumi'),
  ('lnmm.gov.lv','https://lnmm.gov.lv/pasakumi')
on conflict (domain) do update set calendar_url=excluded.calendar_url;

-- The theatre is back at Lāčplēša iela 25 (jrt.lv, 25.12.2026), but the list of culture institutions still has
-- its temporary house in Miera iela, so the automatic step finds two places and leaves the choice to a person.
-- The point is that of the address in the State Address Register.
insert into meets_private.location_auto_places(place_key,municipality_id,method,source_ref,label,address,latitude,longitude,basis,sample_name)
select meets_private.location_place_key('Jaunais Rīgas teātris'),m.id,'address_register','var:'||(r.j->>'kods'),split_part(r.j->>'std',', ',1),r.j->>'std',
       (r.j->>'latitude')::double precision,(r.j->>'longitude')::double precision,
       'jrt.lv: the address of the theatre, its point from the State Address Register','Jaunais Rīgas teātris'
  from public.municipalities m
  cross join lateral (select meets_private.location_auto_register_match('Jaunais Rīgas teātris, Lāčplēša iela 25, Rīga',m.id) j) r
 where m.name='Rīgas valstspilsēta' and r.j->>'status'='match'
on conflict (place_key,municipality_id) do nothing;

-- One job a site on the nights before Tuesday, Thursday and Saturday: the weekly imports have Wednesday, and
-- sold-out shows are seen before the weekend. Two minutes apart, one after another, because each site looks
-- for its events among those the others brought: Dailes goes before Valmiera (a guest performance that stands
-- in both lists stays that of the house), GORS after the theatres that visit it.
select cron.schedule('sync-stage-events-'||site,schedule,format($cron$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='meets_project_url')||'/functions/v1/sync-stage-events',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='meets_publishable_key')),
    body := jsonb_build_object('site',%L), timeout_milliseconds := 150000)
$cron$,site))
  from (values ('dailes','50 0 * * 2,4,6'),('opera','52 0 * * 2,4,6'),('jrt','54 0 * * 2,4,6'),('cehova','56 0 * * 2,4,6'),
               ('lelles','58 0 * * 2,4,6'),('vefkp','0 1 * * 2,4,6'),('koncerti','2 1 * * 2,4,6'),('valmiera','4 1 * * 2,4,6'),
               ('gertrudes','6 1 * * 2,4,6'),('dirtydeal','8 1 * * 2,4,6'),('hanza','10 1 * * 2,4,6'),('dzintari','12 1 * * 2,4,6'),
               ('cirks','14 1 * * 2,4,6'),('arena','16 1 * * 2,4,6'),('gors','18 1 * * 2,4,6'),('muzejs','20 1 * * 2,4,6')) v(site,schedule);

-- As in 20261225055910_import_health_daily_and_paused.sql, with the sixteen families; three nights a week, so late after four days.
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
            when source_key like 'stage-%' then 'stage-'||split_part(source_key,'-',2)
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
            ('sigulda','Siguldas novads (sigulda.lv)','sync-sigulda-events','8 days'),
            ('stage-dailes','Dailes teātris','sync-stage-events-dailes','4 days'),
            ('stage-opera','Latvijas Nacionālā opera un balets','sync-stage-events-opera','4 days'),
            ('stage-jrt','Jaunais Rīgas teātris','sync-stage-events-jrt','4 days'),
            ('stage-cehova','Čehova teātris (mct.lv)','sync-stage-events-cehova','4 days'),
            ('stage-lelles','Leļļu teātris','sync-stage-events-lelles','4 days'),
            ('stage-vefkp','VEF Kultūras pils','sync-stage-events-vefkp','4 days'),
            ('stage-koncerti','Latvijas Koncerti','sync-stage-events-koncerti','4 days'),
            ('stage-valmiera','Valmieras teātris','sync-stage-events-valmiera','4 days'),
            ('stage-gertrudes','Ģertrūdes ielas teātris','sync-stage-events-gertrudes','4 days'),
            ('stage-dirtydeal','Dirty Deal Teatro','sync-stage-events-dirtydeal','4 days'),
            ('stage-hanza','Hanzas perons','sync-stage-events-hanza','4 days'),
            ('stage-dzintari','Dzintaru koncertzāle','sync-stage-events-dzintari','4 days'),
            ('stage-cirks','Rīgas cirks','sync-stage-events-cirks','4 days'),
            ('stage-arena','Xiaomi Arēna','sync-stage-events-arena','4 days'),
            ('stage-gors','Latgales vēstniecība GORS','sync-stage-events-gors','4 days'),
            ('stage-muzejs','Latvijas Nacionālais mākslas muzejs','sync-stage-events-muzejs','4 days')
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
