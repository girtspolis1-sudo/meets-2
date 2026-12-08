-- Rēzeknes novads events from rezeknesnovads.lv/iedzivotajiem/kalendars/ (sync-city-events site
-- "rezekne"): the calendar list, 12 cards a page, and each new event's page once for its text
-- and entry fee; weekly on Wednesdays after Kuldīga. The function creates the source row
-- (rezeknesnovads.lv, Rēzeknes novads) on its first run, like the other cities.
select cron.unschedule('sync-city-events-rezekne') where exists (select 1 from cron.job where jobname='sync-city-events-rezekne');
select cron.schedule('sync-city-events-rezekne','45 3 * * 3',$cron$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='meets_project_url')||'/functions/v1/sync-city-events',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='meets_publishable_key')),
    body := jsonb_build_object('site','rezekne'), timeout_milliseconds := 150000)
$cron$);
