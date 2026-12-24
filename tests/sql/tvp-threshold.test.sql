-- Tests of the weekly TVP read refusal rule (migration 20261224141702_tvp_threshold_upcoming_events.sql).
-- Runs in a scratch database prepared with tests/sql/tvp-threshold-stub.sql; everything is
-- rolled back at the end. A failed check stops the script with an exception.
\set ON_ERROR_STOP 1
begin;

create function pg_temp.eq(p_what text, p_got anyelement, p_want anyelement) returns void language plpgsql as $$
begin
  if p_got is distinct from p_want then
    raise exception 'FAILED: % — got %, expected %',p_what,coalesce(p_got::text,'null'),coalesce(p_want::text,'null');
  end if;
end $$;

-- Source 1: an older read and the last accepted one (02.12) with days that have passed.
insert into meets_private.municipality_sync_backups(source_id,created_at,event_count,events) values
 (1,'2026-11-25 04:00+00',3,'[{"date_from":"2026-12-24"},{"date_from":"2026-12-25"},{"date_from":"2026-12-26"}]'),
 (1,'2026-12-02 04:00+00',4,'[{"date_from":"2026-12-03"},{"date_from":"2026-12-20"},{"date_from":"2026-12-24"},{"date_from":"2027-01-05"}]');
select pg_temp.eq('only the last read counts, and only its days from today on',
 meets_private.municipality_backup_upcoming_count(1,'2026-12-24'),2);
select pg_temp.eq('on the day of that read every event still counts',
 meets_private.municipality_backup_upcoming_count(1,'2026-12-02'),4);
select pg_temp.eq('when all its days have passed nothing is left to compare with',
 meets_private.municipality_backup_upcoming_count(1,'2027-02-01'),0);

-- Source 2: an old backup without its event list keeps its count.
insert into meets_private.municipality_sync_backups(source_id,created_at,event_count,events) values (2,'2026-12-02 04:00+00',7,'[]');
select pg_temp.eq('a backup without events falls back to its count',
 meets_private.municipality_backup_upcoming_count(2,'2026-12-24'),7);

-- Source 3 has never been read.
select pg_temp.eq('a source without a read has nothing to compare with',
 meets_private.municipality_backup_upcoming_count(3,'2026-12-24'),null::integer);

-- 23.12.2026, Dienvidkurzemes novads: 36 found; the read of 02.12 had 80, 10 of them still to come.
insert into meets_private.municipality_sync_backups(source_id,created_at,event_count,events)
select 4,'2026-12-02 04:00+00',80,jsonb_agg(jsonb_build_object('date_from',case when i<=70 then '2026-12-10' else '2027-01-10' end))
  from generate_series(1,80) i;
select pg_temp.eq('Dienvidkurzeme is compared with the 10 events still to come',
 meets_private.municipality_backup_upcoming_count(4,'2026-12-23'),10);
select pg_temp.eq('so 36 found is not refused (36*2 < 10 is false)', 36*2<meets_private.municipality_backup_upcoming_count(4,'2026-12-23'),false);

-- The weekly read uses the new count.
select pg_temp.eq('finalize compares with the upcoming events',
 position('meets_private.municipality_backup_upcoming_count(p_source,today)' in
  pg_get_functiondef('meets_private.municipality_sync_finalize_source'::regproc))>0,true);

rollback;
\echo 'tvp-threshold tests passed'
