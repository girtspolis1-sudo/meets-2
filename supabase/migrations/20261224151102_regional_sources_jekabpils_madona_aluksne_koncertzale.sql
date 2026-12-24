-- Regions without a source of culture events (checked 24.12.2026): Jēkabpils, Madona and Alūksne, and
-- the concert hall "Latvija" in Ventspils, whose concerts the town's own list leaves out.
--
-- Jēkabpils: the calendar of the municipality's culture administration (jkp.lv, WordPress "Events
-- Manager") as an .ics feed with every coming event, its hall and address; read every night with the
-- other feeds. jekabpils.lv itself lists little more than council sittings. Notices ("Aktualitātes":
-- vacancies, traffic) and cancelled events are skipped.
insert into public.sources(domain,calendar_url,municipality_id)
select 'jkp.lv','https://www.jkp.lv/sakums/jekabpilsnovads/',m.id from public.municipalities m where m.name='Jēkabpils novads'
on conflict(domain) do nothing;

insert into meets_private.calendar_feeds(url,label,municipality_id,source_id,default_category,active,feed_format,feed_format_locked,skip_types)
select 'https://www.jkp.lv/events.ics','Jēkabpils novads (kultūras pārvalde)',s.municipality_id,s.id,null,true,'ics',true,
       array['aktualitātes','atcelt','pārcelts uz nenoteiktu']
  from public.sources s where s.domain='jkp.lv'
on conflict(url) do nothing;

-- The other three are sites of sync-city-events, weekly on Wednesdays after Ventspils (04:05 UTC):
-- koncertzale (koncertzalelatvija.lv), madona (madona.lv, one page a month and every event's page) and
-- aluksne (the municipality's monthly list on lvportals.lv). The function creates their source rows on
-- the first run, like the other cities.
select cron.unschedule(jobname) from cron.job
 where jobname in ('sync-city-events-koncertzale','sync-city-events-madona','sync-city-events-aluksne');
select cron.schedule('sync-city-events-'||site,schedule,format($cron$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='meets_project_url')||'/functions/v1/sync-city-events',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='meets_publishable_key')),
    body := jsonb_build_object('site',%L), timeout_milliseconds := 300000)
$cron$,site))
  from (values ('koncertzale','15 4 * * 3'),('madona','25 4 * * 3'),('aluksne','35 4 * * 3')) v(site,schedule);
