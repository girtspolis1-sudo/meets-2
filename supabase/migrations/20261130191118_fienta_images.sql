-- Pictures of imported events in the public catalogue (claude/prompt_fienta_imports.md, PR3).
--
-- * cover_image_path: the organiser's uploaded picture first, otherwise the event's
--   imported picture (events.image_path, imports/fienta/<event id>/<hash>.<ext> in the
--   public bucket meets-event-images).
-- * cover_width / cover_height: the size of the imported picture, read from the file by
--   sync-fienta-events; the cards place the picture by it (lib/cover-fit.js). Uploaded
--   pictures have no stored size: null, and the cards keep filling the frame as before.
-- Every other field of the record is unchanged.

create or replace view meets_private.public_catalog_events as
  with src as (
    -- Sources of every event in one pass: map visibility and the public list together.
    select es.event_id,
           bool_or(s.map_visible) as map_visible,
           jsonb_agg(jsonb_build_object('source', s.domain, 'url', es.source_url) order by es.id) as sources
    from public.event_sources es
    join public.sources s on s.id = es.source_id
    group by es.event_id
  ),
  tags as (
    select ec.event_id, jsonb_agg(c.name order by c.name) as tags
    from public.event_categories ec
    join public.categories c on c.id = ec.category_id
    group by ec.event_id
  ),
  org as (
    -- meets_published_occurrences.event_id is unique: at most one row per event.
    select po.event_id,
           s.cover_image_path,
           case when o.is_public then o.id end as organization_id,
           case when o.is_public then o.name end as organizer_name
    from public.meets_published_occurrences po
    join public.meets_submissions s on s.id = po.submission_id
    left join public.meets_organizations o on o.id = s.organization_id
    where s.status = 'published'
  )
  select catalog.id,
         catalog.date_from,
         coalesce(catalog.date_to, catalog.date_from) as end_date,
         catalog.map_visible,
         to_jsonb(catalog) as event
  from (
    select
      v.id,
      coalesce(org.cover_image_path, ev.image_path) as cover_image_path,
      case when org.cover_image_path is null and ev.image_path is not null then ev.image_width end as cover_width,
      case when org.cover_image_path is null and ev.image_path is not null then ev.image_height end as cover_height,
      org.organization_id,
      org.organizer_name,
      -- The call link is public only for events that take place online.
      case when ev.attendance_mode in ('online','hybrid') then ev.online_url end as online_url,
      coalesce(src.map_visible, true) as map_visible,
      v.title, v.description, v.date_from, v.date_to, v.time_from, v.time_to, v.timezone,
      v.schedule_type, v.time_type, v.attendance_mode, v.record_type, v.event_type, v.primary_category,
      v.status, v.price_status, v.price_text, v.price_min, v.price_max, v.currency, v.terms,
      v.venue_name, v.address_raw, v.alternative_address, v.location_precision, v.location_note,
      v.municipality, v.settlement, v.country_code, v.latitude, v.longitude, v.updated_at,
      sc.governing_body, sc.competition_key, sc.name as competition_name, sc.season as competition_season,
      sc.competition_type, coalesce(sm.sport_format, sc.sport_format) as sport_format,
      sm.stage as competition_stage, sm.group_name as competition_group,
      coalesce(sm.age_group, sc.default_age_group) as age_group,
      sc.level as sport_level,
      sm.home_team, sm.away_team, sm.source_match_id,
      coalesce(tags.tags, '[]'::jsonb) as tags,
      coalesce(src.sources, '[]'::jsonb) as sources
    from public.event_overview v
    join public.events ev on ev.id = v.id
    left join public.event_sports_metadata sm on sm.event_id = v.id
    left join public.sports_competitions sc on sc.id = sm.competition_id
    left join org on org.event_id = v.id
    left join src on src.event_id = v.id
    left join tags on tags.event_id = v.id
    where v.status = 'published'
      -- A paused competition must hide its events as well as its filter option.
      and (sc.id is null or sc.active = true)
  ) catalog;
revoke all on table meets_private.public_catalog_events from public, anon, authenticated;
comment on view meets_private.public_catalog_events is
  'One public catalogue record per published event (event jsonb), used by build_public_catalog() and meets_public_ended_event(). cover_image_path: uploaded picture, else the imported one (with cover_width/cover_height).';

-- Rebuild the stored catalogue with the new fields.
insert into meets_private.public_catalog_changes (txid) values (txid_current()) on conflict do nothing;
