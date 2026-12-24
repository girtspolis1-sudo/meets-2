-- Valkas novads switched on its TVP RSS feed (checked 24.12.2026): RSS 2.0, 20 latest
-- items, the same format as the other TVP feeds (20261125141902_talsi_rss_feed.sql).
-- The source is the existing TVP source for valka.lv, so RSS and HTML events link by
-- page address.
-- Valka types its committee sittings "Komitejas" and titles one "Komiteju apvienotā
-- sēde", which the default list does not catch (isSkipped in rss.js matches parts of
-- the type and the title), so "komitejas" is added. Council sittings ("Domes sēdes")
-- are caught by "domes sēde".
insert into meets_private.calendar_feeds(url,label,municipality_id,source_id,default_category,active,feed_format,feed_format_locked,skip_types)
select 'https://www.'||s.domain||'/lv/rss/events',m.name||' (RSS)',s.municipality_id,s.id,null,true,'rss',true,
       array['domes sēde','komitejas sēde','komiteju sēde','ārkārtas sēde','pašvaldības darba kalendārs','komitejas']
  from public.sources s
  join public.municipalities m on m.id=s.municipality_id
  join meets_private.source_registry r on r.source_id=s.id and r.source_format='tvp'
 where s.domain='valka.lv'
on conflict(url) do nothing;
