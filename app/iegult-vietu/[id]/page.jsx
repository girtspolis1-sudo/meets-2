import {notFound} from 'next/navigation';
import {publicVenue,publicVenueSchedule} from '../../../lib/public-venues.js';
import {rigaTodayIso} from '../../../lib/event-date.js';
import VenueSchedule from '../../components/venue-schedule.jsx';
import VenueCalendar from '../../vietas/[id]/venue-calendar.jsx';
export const dynamic='force-dynamic';
export const metadata={title:'meets.lv norises vietas kalendārs',robots:{index:false,follow:false}};
// The events of a venue, or with ?skats=grafiks its class schedule. The address stays one, so
// the frame-ancestors header for /iegult-vietu/:id (next.config.mjs) covers both, and codes
// already on other websites keep showing the events. No published schedule: the events.
export default async function EmbedVenue({params,searchParams}){
 const {id}=await params,{skats=''}=await searchParams;
 const [venue,schedule]=await Promise.all([publicVenue(id),skats==='grafiks'?publicVenueSchedule(id):null]);if(!venue)notFound();
 return <main className="venue-embed-page" style={{padding:'15px',maxWidth:schedule?1300:860,margin:'0 auto'}}>
  <style>{`
   body:has(.venue-embed-page) .header,body:has(.venue-embed-page) footer{display:none!important}
   body:has(.venue-embed-page){margin:0;background:#f8f7fc}
   body:has(.venue-embed-page)>main{padding:0!important;max-width:none!important}
  `}</style>
  <header style={{marginBottom:16}}><h1 style={{fontSize:23,margin:'0 0 5px'}}>{venue.name}</h1>
   <p style={{color:'#667085',margin:0}}>{venue.address} · meets.lv</p></header>
  {schedule?<VenueSchedule schedule={schedule} today={rigaTodayIso()} place={{id:venue.id,name:venue.name,address:venue.address}}/>
   :<VenueCalendar events={venue.events} embedded/>}
  <p style={{marginTop:20,fontSize:12}}><a href={'/vietas/'+venue.id} target="_blank" rel="noopener noreferrer">Atvērt norises vietu meets.lv ↗</a></p>
 </main>;
}
