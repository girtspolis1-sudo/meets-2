// The light catalogue through the CDN: app/api/catalogue-light/route.js answers
// /api/catalogue-light, and a new server instance reads it there instead of from Supabase,
// then catches up with the changes since (lib/events-server.js). The CDN keeps the answer
// for six hours and refreshes it in the background for a day after that, so Supabase sends
// the whole catalogue a few times a day instead of once per new instance. The database keeps
// the changes of two days (meets_private.public_catalog_versions), longer than any copy here.
export const CATALOGUE_CDN_PATH='/api/catalogue-light';
export const CATALOGUE_CDN_CACHE='public, max-age=0, s-maxage=21600, stale-while-revalidate=86400';

// The build time a light catalogue answer carries ("fetchedAt"), in milliseconds, read from
// the text without parsing the whole answer. Null when there is none.
export function catalogueBuiltAt(text){
 const match=/"fetchedAt"\s*:\s*"([^"]+)"/.exec(String(text||'').slice(0,4096));
 const at=match?Date.parse(match[1]):NaN;
 return Number.isFinite(at)?at:null;
}

// What a new instance does with the CDN copy, given the current build time: use it as it
// is ('same'), catch up with the changes since ('delta'), or read Supabase ('reject': the
// copy is newer than the database says, or either time is unknown).
export function catalogueCopyPlan(copyBuiltAt,version){
 if(!Number.isFinite(copyBuiltAt)||!Number.isFinite(version))return 'reject';
 if(copyBuiltAt===version)return 'same';
 return copyBuiltAt<version?'delta':'reject';
}
