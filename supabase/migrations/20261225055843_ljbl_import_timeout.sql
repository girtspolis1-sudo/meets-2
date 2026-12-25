-- The daily LJBL import (sync-lbs-basketball-events, {"only":"ljbl"}) hands all games of three
-- months to one call. A game costs about 8 ms, so 820-1030 games take 7-8 s: right at the 8 s
-- limit of the API role (authenticator). From 18.12. to 25.12.2026 one run of eight got through
-- (22.12.); the others left no trace, because the timeout also rolls back their import_runs row.
-- PostgREST applies a function's own statement_timeout to the call; 60 s is the most the API allows.
alter function public.meets_import_sportradar_basketball(jsonb,text) set statement_timeout='60s';
notify pgrst,'reload schema';
