-- Gulbenes, Bauskas and Smiltenes novads switched on their TVP RSS feeds
-- (confirmed 07.12.2026; on 21.11.2026 /lv/rss/events still returned 404):
-- RSS 2.0, 20 latest items, same format as the feeds added in
-- 20261121075312_municipality_rss_feeds.sql and 20261125141902_talsi_rss_feed.sql.
-- Each feed uses the existing TVP source for its domain, so RSS and HTML events
-- link by page address. skip_types takes the column default (council and
-- committee sittings).
insert into meets_private.calendar_feeds(url,label,municipality_id,source_id,default_category,active,feed_format,feed_format_locked)
select 'https://www.'||s.domain||'/lv/rss/events',m.name||' (RSS)',s.municipality_id,s.id,null,true,'rss',true
  from public.sources s
  join public.municipalities m on m.id=s.municipality_id
  join meets_private.source_registry r on r.source_id=s.id and r.source_format='tvp'
 where s.domain in ('gulbene.lv','bauskasnovads.lv','smiltenesnovads.lv')
on conflict(url) do nothing;
