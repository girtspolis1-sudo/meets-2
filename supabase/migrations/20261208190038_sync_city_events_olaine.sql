-- Olaine events from olaine.lv/lv/pasakumi (sync-city-events site "olaine"): the month grids of
-- the three-month window and every event's page for its hour and place; weekly on Wednesdays
-- after Rēzeknes novads. The function creates the source row (olaine.lv, Olaines novads) on
-- its first run, like the other cities.
select cron.unschedule('sync-city-events-olaine') where exists (select 1 from cron.job where jobname='sync-city-events-olaine');
select cron.schedule('sync-city-events-olaine','55 3 * * 3',$cron$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='meets_project_url')||'/functions/v1/sync-city-events',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='meets_publishable_key')),
    body := jsonb_build_object('site','olaine'), timeout_milliseconds := 150000)
$cron$);
