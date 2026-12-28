-- jelgava.lv asks for five seconds between requests (robots.txt). Its weekly run (Wednesday 02:35 UTC) reads the
-- list and as many event pages as fit into the time of a function; these runs read the rest, each page once,
-- and ask for nothing when none is left. Deploy sync-city-events first: the version before it does not know
-- "details" and would read the whole list instead.
select cron.schedule('sync-city-events-jelgava-details','*/10 4-5 * * 3',$cron$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='meets_project_url')||'/functions/v1/sync-city-events',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='meets_publishable_key')),
    body := jsonb_build_object('site','jelgava','details',true), timeout_milliseconds := 150000)
$cron$);
