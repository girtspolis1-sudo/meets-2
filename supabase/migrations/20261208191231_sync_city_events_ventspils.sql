-- Ventspils events from ventspils.lv/notikumi (sync-city-events site "ventspils"): the list pages
-- of the three-month window and every event's page for its schema.org dates, hour and place;
-- weekly on Wednesdays after Olaine. The site is slow (large pages), so the call may take up
-- to five minutes. The function creates the source row (ventspils.lv, Ventspils valstspilsēta)
-- on its first run, like the other cities.
select cron.unschedule('sync-city-events-ventspils') where exists (select 1 from cron.job where jobname='sync-city-events-ventspils');
select cron.schedule('sync-city-events-ventspils','5 4 * * 3',$cron$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='meets_project_url')||'/functions/v1/sync-city-events',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='meets_publishable_key')),
    body := jsonb_build_object('site','ventspils'), timeout_milliseconds := 300000)
$cron$);
