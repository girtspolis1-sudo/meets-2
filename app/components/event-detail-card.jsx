'use client';
import {useState} from 'react';
import Link from 'next/link';
import EventCardMedia,{EventCardHead} from './event-card-media.jsx';
import EventQuickActions from './event-quick-actions.jsx';
import FollowButton from './follow-button.jsx';
import CardIcon from './card-icon.jsx';
import OnlineJoin from './online-join.jsx';
import {cardCategoryInfo,cardTopic} from '../../lib/card-standard.js';
import {isYouthSport,sportLine} from '../../lib/sport-line.js';
import {cardDescription,cardGroup,cardImage} from '../../lib/discovery-card.js';
import {distanceLabel,isApproximatePlace,liveBadge} from '../../lib/map-nearby.js';
import {officialEventUrl} from '../../lib/event-sharing.js';
import {eventPath} from '../../lib/seo.js';
import {useFullEvent} from '../../lib/use-full-event.js';

function hostOf(url){try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '';}}
const norm=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();

// One event as shown on the map (desktop place panel, phone sheet), by the card
// standard (lib/card-standard.js): the same picture, date, title, theme or league,
// place, organizer and source and the same five actions as the grid cards
// (discovery-event-card.jsx). The map adds the distance, "Notiek tagad", the
// description and a button to the event page. In a place with several events only
// the chosen one has the full picture (smallMedia on the others), and following
// the place is in the panel's head, not on every card.
export default function EventDetailCard({event,today,clock,km,saved,onSave,onCalendar,outside=false,highlighted=false,smallMedia=false,isAdmin=false,className=''}){
 const [open,setOpen]=useState(false);
 // The list carries a shortened description; opening "Vairāk" loads the full one.
 const {event:full}=useFullEvent(event,(open&&event.description_more===true)||['online','hybrid'].includes(event.attendance_mode));
 const cat=cardCategoryInfo(event),group=cardGroup(event);
 const league=sportLine(event),meta=[cardTopic(event),league].filter(Boolean).join(' · ');
 const place=[event.venue_name,event.settlement||event.municipality].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(', ')||'Vieta nav norādīta';
 const distance=distanceLabel(km);
 const address=event.address_raw&&norm(event.address_raw)!==norm(event.venue_name)?event.address_raw:'';
 const live=clock==null?'':liveBadge(event,today,clock);
 const original=officialEventUrl(event),host=original?hostOf(original):'';
 const orgId=event.organization_id,orgName=event.organizer_name;
 const online={online:'Tiešsaistē',hybrid:'Klātienē un tiešsaistē'}[event.attendance_mode]||'';
 // A description that only repeats the title or the league line is left out.
 const text=cardDescription(open&&full?full:event);
 const repeats=[event.title,event.competition_name,league,meta].map(norm).filter(Boolean);
 const description=repeats.includes(norm(text))?'':text;
 const long=description.length>180||event.description_more===true;
 const href=eventPath(event);
 const title=<Link className="ec-open" href={href}>{event.title}</Link>;
 return <article className={['ec-card','ec-detail','event-detail-card','theme-'+group,cardImage(event)?'has-image':'no-image',className,highlighted?'is-highlighted':'',smallMedia?'is-small-media':'',outside?'outside':''].filter(Boolean).join(' ')} data-selected={!outside} data-event-id={event.id}>
  <EventCardMedia event={event} today={today} title={title} saved={saved} onSave={onSave} layout="below"/>
  <div className="ec-body">
   <EventCardHead event={event} today={today} title={title} sport={false}/>
   {live&&<p className="ec-live"><em className={'nearby-live '+live}>{live==='now'?'Notiek tagad':'Drīz sāksies'}</em></p>}
   <p className="ec-meta"><CardIcon name={cat.icon} size={15}/><span>{meta||cat.label}</span>{league&&isYouthSport(event)&&<span className="sport-youth">Jaunieši</span>}</p>
   <span className="ec-place" title={address||undefined}>
    <CardIcon name="pin" size={15}/>
    <span>{place}</span>
    {distance&&<b className="ec-distance">{distance}</b>}
    {isApproximatePlace(event)&&<em title="Precīza vieta nav zināma — kartē rādīts apdzīvotās vietas centrs">aptuvena vieta</em>}
   </span>
   {(online||(orgId&&orgName)||original)&&<div className="ec-links">
    {online&&<span className="ec-online">{online}</span>}
    {orgId&&orgName&&<span className="ec-organizer">Organizē <Link href={'/organizatori/'+encodeURIComponent(orgId)}>{orgName}</Link>
     <FollowButton targetKind="organization" targetId={orgId} className="ec-follow-org" label="Sekot" followingLabel="Seko" ariaLabel={'Sekot rīkotājam '+orgName}/></span>}
    {original&&<a className="ec-source" href={original} target="_blank" rel="noopener noreferrer">Avots{host?' · '+host:''} <span aria-hidden="true">↗</span></a>}
   </div>}
   {description&&<p className={'ec-description'+(long&&!open?' is-clamped':'')}>{description}</p>}
   {description&&long&&<button type="button" className="ec-more" onClick={()=>setOpen(v=>!v)} aria-expanded={open}>{open?'Mazāk':'Vairāk'}</button>}
   <OnlineJoin event={full||event} compact/>
  </div>
  <div className="ec-actions">
   <EventQuickActions event={event} quiet compact noFavorite onCalendar={onCalendar}/>
  </div>
  <div className="ec-detail-foot">
   <Link className="ec-detail-open" href={href}>Atvērt pasākuma lapu <span aria-hidden="true">→</span></Link>
   {isAdmin&&<a className="ec-detail-edit" href={'/admin?edit='+encodeURIComponent(event.id)}>Labot</a>}
  </div>
  {outside&&<small className="ec-outside">Neatbilst izvēlētajiem filtriem</small>}
 </article>;
}
