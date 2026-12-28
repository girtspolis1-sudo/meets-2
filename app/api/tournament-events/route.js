import {readEventsCached} from '../../../lib/events-server.js';
import {rigaTodayIso} from '../../../lib/event-date.js';
import {upcomingTournaments} from '../../../lib/tournament-list.js';

// The nearest tournaments for /turniri, from the server's copy of the catalogue. The CDN keeps
// the answer six hours and refreshes it in the background; errors are not cached.
export const dynamic='force-dynamic';

export async function GET(){
 try{
  const {events}=await readEventsCached();
  const list=upcomingTournaments(events,rigaTodayIso()).map(e=>({...e,description:null}));
  return Response.json({events:list},{headers:{'Cache-Control':'public, max-age=0, s-maxage=21600, stale-while-revalidate=86400'}});
 }catch(error){
  console.error('tournament_events_failed',{name:error?.name||'Error'});
  return Response.json({error:'unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
 }
}
