-- Kuldīga events from kalendars.kuldigasnovads.lv (sync-city-events site "kuldiga"): the
-- calendar's own admin-ajax list (50 cards a page) and its exhibitions page, weekly on
-- Wednesdays after Liepāja. The function creates the source row (kalendars.kuldigasnovads.lv,
-- Kuldīgas novads) on its first run, like the other cities.
select cron.unschedule('sync-city-events-kuldiga') where exists (select 1 from cron.job where jobname='sync-city-events-kuldiga');
select cron.schedule('sync-city-events-kuldiga','25 3 * * 3',$cron$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='meets_project_url')||'/functions/v1/sync-city-events',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='meets_publishable_key')),
    body := jsonb_build_object('site','kuldiga'), timeout_milliseconds := 150000)
$cron$);
