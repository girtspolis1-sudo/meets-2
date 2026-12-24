-- Resume publishing the public catalogue, paused on 15.12.2026 by
-- 20261215194458_pause_public_catalog_snapshot (Vercel ISR writes near the Hobby limit until
-- 22.11. left the 30-day window). The first run of refresh_public_catalog() publishes every
-- change that waited in meets_private.public_catalog_changes as one catalogue version; the
-- trigger on the stored catalogue brings public_catalog_records to the same version.
select cron.alter_job(job_id := j.jobid, active := true)
from cron.job j
where j.jobname = 'meets-public-catalog-snapshot';
