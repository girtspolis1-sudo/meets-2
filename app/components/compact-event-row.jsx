'use client';
import Link from 'next/link';
import Icon from './line-icon.jsx';
import WhenChip from './when-chip.jsx';
import EventQuickActions from './event-quick-actions.jsx';
import {eventTopicIcon} from '../../lib/event-map-icons.js';
import {topicArt} from '../../lib/topic-art.js';
import {eventPath} from '../../lib/seo.js';
import {formatDistance} from '../../lib/location-choice.js';

// One event as a short row for phone lists (about 72px): the theme icon on its
// theme colour, when, the title in up to two lines, how far and where, and the
// heart. The whole row opens the event; the other actions (calendar, directions,
// sharing, following the place) are on the event's page.
export default function CompactEventRow({event,today,distanceKm=null,heading='h3'}){
 const Heading=heading;
 const topic=eventTopicIcon(event),art=topicArt(event);
 const place=[event.venue_name,event.settlement||event.municipality].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(', ')||'Vieta nav norādīta';
 const km=Number.isFinite(distanceKm)?formatDistance(distanceKm):'';
 return <article className="cev-row">
  <span className="cev-icon" style={{background:art.color}} aria-hidden="true"><Icon name={topic?.icon||'event'} size={22} strokeWidth={1.7}/></span>
  <div className="cev-main">
   <p className="cev-when"><WhenChip event={event} today={today} className="cev-chip"/>{event.price_status==='free'&&<span className="cev-free">Bezmaksas</span>}</p>
   <Heading className="cev-title"><Link className="cev-link" href={eventPath(event)}>{event.title}</Link></Heading>
   <p className="cev-place">{km&&<><b>{km}</b><span aria-hidden="true"> · </span></>}<span>{place}</span></p>
  </div>
  <EventQuickActions event={event} favoriteOnly/>
 </article>;
}
