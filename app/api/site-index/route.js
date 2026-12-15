import {readEventsCached} from '../../../lib/events-server.js';
import {indexableListings} from '../../../lib/event-listings.js';
import {rigaTodayIso} from '../../../lib/event-date.js';

// The site's indexable listing pages and league names, for event pages rendered on a server
// that holds no catalogue copy (lib/event-page-data.js). Built like the listing pages: once,
// then rebuilt in the background every hour and served from the cache in between, so new
// server instances read this small answer instead of the whole catalogue. When a rebuild
// fails, the last good answer stays.
export const dynamic='force-static';
export const revalidate=3600;

export async function GET(){
 const catalog=await readEventsCached();
 const today=rigaTodayIso();
 return Response.json({
  v:1,
  fetchedAt:catalog.fetchedAt,
  day:today,
  listings:indexableListings(catalog.events,today).map(l=>l.path),
  competitions:[...new Set(catalog.events.map(e=>e.competition_name).filter(Boolean))].sort()
 });
}
