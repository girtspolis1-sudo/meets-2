import {readEventsCached} from '../../../lib/events-server.js';
import {indexableListings} from '../../../lib/event-listings.js';
import {rigaTodayIso} from '../../../lib/event-date.js';

// The site's indexable listing pages and league names, for event pages rendered on a server
// that holds no catalogue copy (lib/event-page-data.js). Only the site's own servers (fra1)
// read it, through the CDN, which keeps it for an hour and refreshes it in the background:
// new server instances read this small answer instead of the whole catalogue. Not built in
// advance (the build may have no catalogue); errors are not cached.
export const dynamic='force-dynamic';

export async function GET(){
 try{
  const catalog=await readEventsCached();
  const today=rigaTodayIso();
  return Response.json({
   v:1,
   fetchedAt:catalog.fetchedAt,
   day:today,
   listings:indexableListings(catalog.events,today).map(l=>l.path),
   competitions:[...new Set(catalog.events.map(e=>e.competition_name).filter(Boolean))].sort()
  },{headers:{'Cache-Control':'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400'}});
 }catch(error){
  console.error('site_index_failed',{name:error?.name||'Error'});
  return Response.json({error:'unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
 }
}
