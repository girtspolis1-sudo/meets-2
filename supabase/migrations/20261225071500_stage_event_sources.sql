-- Programmes of theatres, concert halls and concert organisers (supabase/functions/sync-stage-events, rules in
-- _shared/stage-events.js) and twenty-seven open calendars in Lithuania and Estonia (_shared/abroad-events.js, _shared/lithuania-events.js,
-- _shared/lithuania-stages.js):
-- the forty-three sources, a nightly job for each, their rows in Admin -> Importu
-- veselība and the point of Jaunais Rīgas teātris. Deploy the function first. Nothing is added to any
-- e-mail: meets_private.import_problems() does not read these imports.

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
  ('lnmm.gov.lv','https://lnmm.gov.lv/pasakumi'),
  ('saule.lt','https://www.saule.lt/renginiai/renginiai/'),
  ('siauliukc.lt','https://www.siauliukc.lt/renginiai/'),
  ('siauliuarena.lt','https://siauliuarena.lt/renginiai/'),
  ('miltinioteatras.lt','https://www.miltinioteatras.lt/repertuaras/'),
  ('pasvaliokc.lt','https://pasvaliokc.lt/renginiai/'),
  ('plungeskc.lt','https://plungeskc.lt/renginiu-kalendorius/'),
  ('kaisiadorys.lt','https://www.kaisiadorys.lt/renginiai/25'),
  ('klaipedosmuzikinis.lt','https://klaipedosmuzikinis.lt/'),
  ('svyturioarena.lt','https://www.svyturioarena.lt/renginiai/'),
  ('muzikinisteatras.lt','https://www.muzikinisteatras.lt/repertuaras/'),
  ('kaunofilharmonija.lt','https://kaunofilharmonija.lt/repertuaras/'),
  ('zalgirioarena.lt','https://www.zalgirioarena.lt/renginiai'),
  ('opera.lt','https://www.opera.lt/-repertuaras'),
  ('filharmonija.lt','https://www.filharmonija.lt/koncertai/437'),
  ('teatras.lt','https://www.teatras.lt/lt/kalendorius/'),
  ('vmt.lt','https://www.vmt.lt/repertuaras'),
  ('compensakoncertusale.lt','https://www.compensakoncertusale.lt/renginiai'),
  ('utenoskc.lt','https://utenoskc.lt/'),
  ('renginiai.druskininkai.lt','https://renginiai.druskininkai.lt/'),
  ('telsiukultura.lt','https://www.telsiukultura.lt/renginiai/'),
  ('birzai.lt','https://www.birzai.lt/gyventojams/renginiu-kalendorius/36/eventssearch'),
  ('kihnu.ee','https://kihnu.ee/'),
  ('paide.ee','https://paide.ee/'),
  ('lyganuse.ee','https://lyganuse.ee/'),
  ('johvi.ee','https://www.johvi.ee/'),
  ('kohtla-jarve.ee','https://kohtla-jarve.ee/'),
  ('vinnivald.ee','https://vinnivald.ee/')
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

-- One job a site, at night in Riga, away from the other nightly imports. Dailes goes before Valmiera: a guest
-- performance that stands in both lists stays that of the house. GORS goes after the theatres that visit it.
select cron.schedule('sync-stage-events-'||site,schedule,format($cron$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='meets_project_url')||'/functions/v1/sync-stage-events',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='meets_publishable_key')),
    body := jsonb_build_object('site',%L), timeout_milliseconds := 150000)
$cron$,site))
  from (values ('dailes','50 0 * * *'),('opera','55 0 * * *'),('jrt','0 1 * * *'),('cehova','5 1 * * *'),('lelles','10 1 * * *'),
               ('vefkp','15 1 * * *'),('koncerti','30 1 * * *'),('valmiera','40 1 * * *'),('gertrudes','45 1 * * *'),('dirtydeal','55 1 * * *'),
               ('hanza','0 2 * * *'),('dzintari','10 2 * * *'),('cirks','20 2 * * *'),('arena','30 2 * * *'),
               ('gors','50 2 * * *'),('muzejs','10 3 * * *'),
               ('saule','10 22 * * *'),('siauliukc','15 22 * * *'),('siauliuarena','20 22 * * *'),('miltinis','30 22 * * *'),
               ('pasvalys','35 22 * * *'),('plunge','40 22 * * *'),('kaisiadorys','45 22 * * *'),
               ('klaipedamuz','5 22 * * *'),('svyturio','25 22 * * *'),('kaunasmuz','50 22 * * *'),('kaunasfilh','55 22 * * *'),('zalgirio','0 23 * * *'),('lnobt','25 23 * * *'),
               ('filharmonija','50 23 * * *'),('lndt','55 23 * * *'),('vmt','5 0 * * *'),('compensa','10 0 * * *'),('utena','25 0 * * *'),('druskininkai','30 0 * * *'),
               ('telsiai','5 23 * * *'),('birzai','10 23 * * *'),('kihnu','15 23 * * *'),('paide','20 23 * * *'),
               ('lyganuse','30 23 * * *'),('johvi','35 23 * * *'),('kohtlajarve','40 23 * * *'),('vinni','45 23 * * *')) v(site,schedule);

-- As in 20261225055910_import_health_daily_and_paused.sql, with the forty-three families.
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
            ('stage-dailes','Dailes teātris','sync-stage-events-dailes','2 days'),
            ('stage-opera','Latvijas Nacionālā opera un balets','sync-stage-events-opera','2 days'),
            ('stage-jrt','Jaunais Rīgas teātris','sync-stage-events-jrt','2 days'),
            ('stage-cehova','Čehova teātris (mct.lv)','sync-stage-events-cehova','2 days'),
            ('stage-lelles','Leļļu teātris','sync-stage-events-lelles','2 days'),
            ('stage-vefkp','VEF Kultūras pils','sync-stage-events-vefkp','2 days'),
            ('stage-koncerti','Latvijas Koncerti','sync-stage-events-koncerti','2 days'),
            ('stage-valmiera','Valmieras teātris','sync-stage-events-valmiera','2 days'),
            ('stage-gertrudes','Ģertrūdes ielas teātris','sync-stage-events-gertrudes','2 days'),
            ('stage-dirtydeal','Dirty Deal Teatro','sync-stage-events-dirtydeal','2 days'),
            ('stage-hanza','Hanzas perons','sync-stage-events-hanza','2 days'),
            ('stage-dzintari','Dzintaru koncertzāle','sync-stage-events-dzintari','2 days'),
            ('stage-cirks','Rīgas cirks','sync-stage-events-cirks','2 days'),
            ('stage-arena','Xiaomi Arēna','sync-stage-events-arena','2 days'),
            ('stage-gors','Latgales vēstniecība GORS','sync-stage-events-gors','2 days'),
            ('stage-muzejs','Latvijas Nacionālais mākslas muzejs','sync-stage-events-muzejs','2 days'),
            ('stage-saule','Šauļu koncertzāle «Saulė» (LT)','sync-stage-events-saule','2 days'),
            ('stage-siauliukc','Šauļu kultūras centrs (LT)','sync-stage-events-siauliukc','2 days'),
            ('stage-siauliuarena','Šauļu arēna (LT)','sync-stage-events-siauliuarena','2 days'),
            ('stage-miltinis','Panevēžas Miltiņa teātris (LT)','sync-stage-events-miltinis','2 days'),
            ('stage-pasvalys','Pasvales kultūras centrs (LT)','sync-stage-events-pasvalys','2 days'),
            ('stage-plunge','Pluņģes kultūras centrs (LT)','sync-stage-events-plunge','2 days'),
            ('stage-kaisiadorys','Kaišadore (LT)','sync-stage-events-kaisiadorys','2 days'),
            ('stage-klaipedamuz','Klaipēdas muzikālais teātris (LT)','sync-stage-events-klaipedamuz','2 days'),
            ('stage-svyturio','Klaipēdas «Švyturio» arēna (LT)','sync-stage-events-svyturio','2 days'),
            ('stage-kaunasmuz','Kauņas muzikālais teātris (LT)','sync-stage-events-kaunasmuz','2 days'),
            ('stage-kaunasfilh','Kauņas filharmonija (LT)','sync-stage-events-kaunasfilh','2 days'),
            ('stage-zalgirio','Kauņas «Žalgirio» arēna (LT)','sync-stage-events-zalgirio','2 days'),
            ('stage-lnobt','Lietuvas Nacionālā opera (LT)','sync-stage-events-lnobt','2 days'),
            ('stage-filharmonija','Lietuvas Nacionālā filharmonija (LT)','sync-stage-events-filharmonija','2 days'),
            ('stage-lndt','Lietuvas Nacionālais drāmas teātris (LT)','sync-stage-events-lndt','2 days'),
            ('stage-vmt','Viļņas Mazais teātris (LT)','sync-stage-events-vmt','2 days'),
            ('stage-compensa','Viļņas «Compensa» koncertzāle (LT)','sync-stage-events-compensa','2 days'),
            ('stage-utena','Utenas kultūras centrs (LT)','sync-stage-events-utena','2 days'),
            ('stage-druskininkai','Druskininki (LT)','sync-stage-events-druskininkai','2 days'),
            ('stage-telsiai','Telšu kultūras centrs (LT)','sync-stage-events-telsiai','2 days'),
            ('stage-birzai','Birži (LT)','sync-stage-events-birzai','2 days'),
            ('stage-kihnu','Kihnu (EE)','sync-stage-events-kihnu','2 days'),
            ('stage-paide','Paide (EE)','sync-stage-events-paide','2 days'),
            ('stage-lyganuse','Lüganuse (EE)','sync-stage-events-lyganuse','2 days'),
            ('stage-johvi','Jehvi (EE)','sync-stage-events-johvi','2 days'),
            ('stage-kohtlajarve','Kohtla-Jerve (EE)','sync-stage-events-kohtlajarve','2 days'),
            ('stage-vinni','Vinni (EE)','sync-stage-events-vinni','2 days')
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
