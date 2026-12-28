import {readEventsCached} from '../../../lib/events-server.js';
import {MAX_QUERY,searchVenues} from '../../../lib/venue-search.js';

// Venues with coming events by name, for /rikotajiem: from the server's copy of the
// catalogue, not from the database. The CDN keeps each answer ten minutes.
export const dynamic='force-dynamic';

export async function GET(request){
 const query=(new URL(request.url).searchParams.get('q')||'').trim();
 if(!query||query.length>MAX_QUERY)return Response.json({error:'query'},{status:400,headers:{'Cache-Control':'no-store'}});
 try{
  const {events}=await readEventsCached();
  return Response.json(searchVenues(events,query),{headers:{'Cache-Control':'public, max-age=0, s-maxage=600, stale-while-revalidate=3600'}});
 }catch(error){
  console.error('venue_search_failed',{name:error?.name||'Error'});
  return Response.json({error:'unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
 }
}
