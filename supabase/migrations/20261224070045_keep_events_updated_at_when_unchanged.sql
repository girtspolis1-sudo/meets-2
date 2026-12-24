-- An event row that is written again with the same content keeps its updated_at.
--
-- Imports upsert every row they see and set updated_at = now() each time (the daily LJBL
-- sync, meets_private.import_sportradar_basketball, also a new import_run_id), whether or not
-- anything changed. updated_at is part of the public catalogue (event_overview), so every
-- imported game counted as changed: a new catalogue version with all of them, larger
-- deltas for the site's servers, IndexNow pings and sitemap dates for pages that did not
-- change, and the event pages stored again by Vercel (ISR writes). On 15.12. one run
-- "changed" 934 games.
--
-- This trigger runs after the other BEFORE UPDATE triggers (names sort before "zz_") and
-- gives the row back its old updated_at when nothing but bookkeeping differs:
-- updated_at itself, import_run_id, last_change_summary, image_checked_at (image checks that
-- found the same image) and the generated date_period. Any other column that changes —
-- title, dates, status, price, description, location fields, quality flags, comment —
-- still moves updated_at as the writer set it. A writer that does not set updated_at is
-- not affected. Nothing is deleted and no data is changed by this migration.
create or replace function meets_private.keep_events_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.updated_at is distinct from old.updated_at
     and (to_jsonb(new) - array['updated_at','import_run_id','last_change_summary','image_checked_at','date_period'])
       = (to_jsonb(old) - array['updated_at','import_run_id','last_change_summary','image_checked_at','date_period'])
  then
    new.updated_at := old.updated_at;
  end if;
  return new;
end
$$;

comment on function meets_private.keep_events_updated_at() is
  'BEFORE UPDATE on public.events: keeps updated_at when only bookkeeping columns differ (imports rewriting unchanged rows).';

drop trigger if exists zz_keep_updated_at_when_unchanged on public.events;
create trigger zz_keep_updated_at_when_unchanged
  before update on public.events
  for each row execute function meets_private.keep_events_updated_at();
