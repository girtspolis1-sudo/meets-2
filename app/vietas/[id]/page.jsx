import Icon from '../../components/line-icon.jsx';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {publicVenue,publicVenueSchedule} from '../../../lib/public-venues.js';
import {rigaTodayIso} from '../../../lib/event-date.js';
import VenueCalendar from './venue-calendar.jsx';
import VenueSchedule from '../../components/venue-schedule.jsx';
import VenueTabs from './venue-tabs.jsx';
import CopyVenueEmbed from './copy-embed.jsx';
import FollowButton from '../../components/follow-button.jsx';
import PublicVenueMap from './public-venue-map.jsx';
import {navigationLinks} from '../../../lib/meets-personal.js';
import {pageMeta} from '../../../lib/page-meta.js';
export const dynamic='force-dynamic';
export async function generateMetadata({params}){
 const {id}=await params;const venue=await publicVenue(id).catch(()=>null);
 if(!venue?.name)return {title:'meets.lv norises vieta'};
 const count=venue.events?.length||0;
 const description=((venue.description||'').trim()||venue.name+(venue.address?', '+venue.address:'')+'. Pasākumu kalendārs: '+(count?count+' gaidāmi pasākumi.':'gaidāmie pasākumi.')).slice(0,160);
 return {title:venue.name+' — pasākumu kalendārs',description,...pageMeta('/vietas/'+venue.id,{title:venue.name,description})};
}
export default async function VenuePage({params}){
 const {id}=await params;
 const [venue,schedule]=await Promise.all([publicVenue(id),publicVenueSchedule(id)]);if(!venue)notFound();
 const calendar=<section className="quick-flow-card" style={{maxWidth:'none'}}>
   <h2>Pasākumu kalendārs</h2>
   <p className="quick-flow-note">Kalendārā automātiski redzami šai vietai piesaistītie, publicētie meets.lv pasākumi.</p>
   <VenueCalendar events={venue.events}/>
   <p className="venue-organizer-note">Rīko pasākumu šeit? <Link href="/registre-pasakumu/vienkarsi">Pievieno to</Link></p>
   <CopyVenueEmbed id={venue.id} title={venue.name} hasSchedule={Boolean(schedule)}/>
  </section>;
 const directions=navigationLinks({latitude:venue.latitude,longitude:venue.longitude,address_raw:venue.address}).google;
 const map=<PublicVenueMap latitude={venue.latitude} longitude={venue.longitude} name={venue.name}/>;
 return <section className="quick-flow" style={{maxWidth:schedule?1300:980,margin:'0 auto',padding:schedule?'20px 0 60px':'20px 16px 60px'}}>
  <div className="meets-account-heading"><div><p className="eyebrow">Norises vieta</p><h1>{venue.name}</h1>
   <p className="meets-muted"><Icon name="pin" size={16}/> {venue.address}</p>{venue.description&&<p>{venue.description}</p>}
   {venue.directions&&<p className="meets-muted">Kā nokļūt: {venue.directions}</p>}</div>
   <div className="org-head-actions"><FollowButton targetKind="venue" targetId={venue.id} className="button primary" label="Sekot vietai" followingLabel="Seko vietai"/>{schedule&&directions?<a className="button venue-directions" href={directions} target="_blank" rel="noopener noreferrer">Norādes ↗</a>:<Link className="button" href="/karte">meets.lv karte ↗</Link>}</div></div>
  {/* With a class schedule the week comes first; the map moves to the events. */}
  {schedule?<VenueTabs schedule={<><VenueSchedule schedule={schedule} today={rigaTodayIso()} place={{id:venue.id,name:venue.name,address:venue.address}}/>
   <p className="vs-print-link"><a className="button" href={'/vietas/'+venue.id+'/druka'}><Icon name="print" size={18}/> Drukāt grafiku</a></p></>} events={<>{map}{calendar}</>}/>:<>{map}{calendar}</>}
 </section>;
}
