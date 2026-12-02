-- Fienta: Lithuania and south Estonia next to Latvia (claude/prompt_fienta_imports.md,
-- decided 2026-12-01).
-- * Each country is its own 'fienta' feed of the one source fienta.com, so it has its own
--   run result and skip reasons in Admin → Avoti and its own import keys (fienta:<feed>:…).
-- * Fienta's `country` is where the event takes place. Which events of a country are read
--   (all of Lithuania; Estonia only Tartu, Valga, Võru, Pärnu and Viljandi county; no online
--   events abroad) is decided in supabase/functions/_shared/fienta.js (COUNTRY_RULES).
-- * sync-fienta-events reads the feed named in {"feedId":…}; the nightly job calls every
--   active Fienta feed, each in its own call.

-- 1. Feeds ---------------------------------------------------------------------------------
insert into meets_private.calendar_feeds(url,label,municipality_id,source_id,active,feed_format,feed_format_locked,skip_types)
select v.url,v.label,null,s.id,true,'fienta',true,'{}'::text[]
  from public.sources s,
       (values ('https://fienta.com/api/v1/public/events?country=LT&locale=lv','Fienta (Lietuva)'),
               ('https://fienta.com/api/v1/public/events?country=EE&locale=lv','Fienta (Igaunija, dienvidi)')) v(url,label)
 where s.domain='fienta.com'
on conflict(url) do nothing;

-- 2. One feed by id (the first when none is given) -----------------------------------------
drop function if exists public.meets_fienta_feed();
create function public.meets_fienta_feed(p_feed_id bigint default null)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  select jsonb_build_object('id',f.id,'url',f.url,'label',f.label,'source_id',f.source_id,'active',f.active,
           'source_visible',coalesce(s.map_visible,true))
    from meets_private.calendar_feeds f left join public.sources s on s.id=f.source_id
   where f.feed_format='fienta' and (p_feed_id is null or f.id=p_feed_id)
   order by f.id limit 1
$$;
revoke all on function public.meets_fienta_feed(bigint) from public,anon,authenticated;
grant execute on function public.meets_fienta_feed(bigint) to service_role;

-- 3. Nightly job: every active Fienta feed ---------------------------------------------------
select cron.alter_job((select jobid from cron.job where jobname='sync-fienta-events'), command := $cmd$
  select meets_private.run_calendar_feeds(f.id)
    from meets_private.calendar_feeds f
   where f.feed_format='fienta' and f.active
   order by f.id
$cmd$);
