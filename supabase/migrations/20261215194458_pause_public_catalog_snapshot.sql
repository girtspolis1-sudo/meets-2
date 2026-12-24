-- Pause publishing the public catalogue for about two days (15.–17.12.2026), to keep Vercel
-- ISR writes under the Hobby limit (200 000 a 30-day window) until the oldest days leave the
-- window on 22.12. Every catalogue version makes Vercel store again the cached pages of the
-- changed events, of the event pages that list them and of the listing pages
-- (claude/vercel_limiti_3_posms.md); on 15.12. that was 21 versions with 1 209 events.
--
-- Only the job that publishes the catalogue stops (refresh_public_catalog writes nothing but
-- the catalogue tables). Imports, reminders, e-mail and the other jobs keep running, and
-- their changes wait in meets_private.public_catalog_changes. The site shows the catalogue as
-- it is now: no new events, edits or cancellations, and events that end stay in it, until
-- the job is active again (a later migration); its first run then publishes everything at once.
select cron.alter_job(job_id := j.jobid, active := false)
from cron.job j
where j.jobname = 'meets-public-catalog-snapshot';
