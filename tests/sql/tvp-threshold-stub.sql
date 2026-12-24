-- A minimal copy of the production objects the weekly TVP read uses, so the refusal rule
-- can be tested in an empty Postgres:
--   psql -d scratch -f tests/sql/tvp-threshold-stub.sql
--   psql -d scratch -f supabase/migrations/20261224141702_tvp_threshold_upcoming_events.sql
--   psql -d scratch -f tests/sql/tvp-threshold.test.sql
create schema if not exists meets_private;
create schema if not exists extensions;
create table if not exists meets_private.municipality_sync_backups(
 id bigserial primary key, source_id bigint not null, run_id uuid, created_at timestamptz not null default now(),
 event_count integer, events jsonb default '[]'::jsonb, origin text default 'weekly');
-- Only the row type is used when the function is created.
create table if not exists meets_private.municipality_sync_source_runs(
 run_id uuid, source_id bigint, state text, finished_at timestamptz, previous_count integer, unique_count integer,
 added_count integer, matched_count integer, detail text);
