-- Liepāja events from kalendars.liepaja.lv (sync-city-events site "liepaja"), weekly on
-- Wednesdays after the other city lists. The function creates the source row
-- (kalendars.liepaja.lv, Liepājas valstspilsēta) on its first run, like the other cities.
select cron.unschedule('sync-city-events-liepaja') where exists (select 1 from cron.job where jobname='sync-city-events-liepaja');
select cron.schedule('sync-city-events-liepaja','15 3 * * 3',$cron$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='meets_project_url')||'/functions/v1/sync-city-events',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='meets_publishable_key')),
    body := jsonb_build_object('site','liepaja'), timeout_milliseconds := 150000)
$cron$);
