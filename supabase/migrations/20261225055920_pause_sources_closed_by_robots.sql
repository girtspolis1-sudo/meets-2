-- robots.txt of these sites closes them to every robot but a few search engines
-- (checked 25.12.2026):
--   rezekne.lv    User-agent: * Disallow: /   (open to Googlebot, Bingbot, facebookexternalhit, Twitterbot)
--   estlatbl.com  User-agent: * Disallow: /   (open to Applebot, Bingbot, Googlebot; basket.ee is the same)
-- Both imports are switched off, not removed, like floorball.lv (20261127121055_floorball_pause):
-- turn them back on once the city and the league give permission. Events already here stay.
select cron.alter_job((select jobid from cron.job where jobname='sync-estlat-basketball-events'), active := false);
update meets_private.calendar_feeds set active=false where url='https://rezekne.lv/events/?ical=1';
