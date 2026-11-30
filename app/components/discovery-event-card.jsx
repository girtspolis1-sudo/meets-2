'use client';
import Link from 'next/link';
import EventQuickActions from './event-quick-actions.jsx';
import EventVenueFavorite from './event-venue-favorite.jsx';
import FollowButton from './follow-button.jsx';
import EventCardMedia,{EventCardHead} from './event-card-media.jsx';
import CardIcon from './card-icon.jsx';
import {cardCategoryInfo,cardTopic} from '../../lib/card-standard.js';
import {isYouthSport,sportLine} from '../../lib/sport-line.js';
import {cardGroup,cardImage} from '../../lib/discovery-card.js';
import {officialEventUrl} from '../../lib/event-sharing.js';
import {isApproximatePlace} from '../../lib/map-nearby.js';
import {rigaTodayIso} from '../../lib/event-date.js';
import {eventPath} from '../../lib/seo.js';

function hostOf(url){try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '';}}

// One event in the home, catalogue and calendar grids, by the card standard
// (lib/card-standard.js): the 16:9 picture with the category and the heart, then
// on white the date, the title (always room for two lines), the theme or league,
// the place and the source or organizer, and always the same five actions. Rows
// that are empty keep their height, so cards in one grid row line up.
// Wide cards show the action names; narrow cards and small screens show icons
// only (event-card.css), so more events fit on one screen.
export default function DiscoveryEventCard({event,actions=false,footer=null}){
 const group=cardGroup(event),today=rigaTodayIso(),cat=cardCategoryInfo(event);
 const original=officialEventUrl(event),host=original?hostOf(original):'';
 const orgId=event.organization_id,orgName=event.organizer_name;
 const place=[event.venue_name,event.settlement||event.municipality].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(', ')||'Vieta nav norādīta';
 const online={online:'Tiešsaistē',hybrid:'Klātienē un tiešsaistē'}[event.attendance_mode]||'';
 const league=sportLine(event),meta=[cardTopic(event),league].filter(Boolean).join(' · ');
 // The title always leads to the event's page.
 const title=<Link className="ec-open" href={eventPath(event)}>{event.title}</Link>;
 return <article className={'ec-card theme-'+group+(cardImage(event)?' has-image':' no-image')}>
  <EventCardMedia event={event} today={today} title={title} layout="below"/>
  <div className="ec-body">
   <EventCardHead event={event} today={today} title={title} sport={false}/>
   <p className={'ec-meta'+(meta?'':' is-empty')}><CardIcon name={cat.icon} size={15}/><span>{meta||cat.label}</span>{league&&isYouthSport(event)&&<span className="sport-youth">Jaunieši</span>}</p>
   <span className="ec-place">
    <CardIcon name="pin" size={15}/>
    <span>{place}</span>
    {isApproximatePlace(event)&&<em title="Precīza vieta nav zināma — kartē rādīts apdzīvotās vietas centrs">aptuvena vieta</em>}
   </span>
   <div className={'ec-links'+((online||(orgId&&orgName)||original)?'':' is-empty')}>
    {online&&<span className="ec-online">{online}</span>}
    {orgId&&orgName&&<span className="ec-organizer">Organizē <Link href={'/organizatori/'+encodeURIComponent(orgId)}>{orgName}</Link>
     <FollowButton targetKind="organization" targetId={orgId} className="ec-follow-org" label="Sekot" followingLabel="Seko" ariaLabel={'Sekot rīkotājam '+orgName}/></span>}
    {original&&<a className="ec-source" href={original} target="_blank" rel="noopener noreferrer">Avots{host?' · '+host:''} <span aria-hidden="true">↗</span></a>}
   </div>
  </div>
  {actions&&<div className="ec-actions">
   <EventQuickActions event={event} quiet compact noFavorite leading={<EventVenueFavorite event={event} asAction/>}/>
  </div>}
  {footer&&<div className="ec-extra">{footer}</div>}
 </article>;
}
