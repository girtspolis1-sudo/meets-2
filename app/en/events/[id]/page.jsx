import Link from 'next/link';
import {notFound,permanentRedirect} from 'next/navigation';
import {cache} from 'react';
import {findEventForPage} from '../../../../lib/events-server.js';
import {parseEventParam} from '../../../../lib/seo.js';
import {rigaTodayIso} from '../../../../lib/event-date.js';
import {cardDescription,cardImage} from '../../../../lib/discovery-card.js';
import {coverSize} from '../../../../lib/cover-fit.js';
import {officialEventUrl} from '../../../../lib/event-sharing.js';
import {navigationLinks} from '../../../../lib/meets-personal.js';
import {eventGroup} from '../../../../lib/event-group.js';
import {gameStage} from '../../../../lib/sport-highlight.js';
import {enEventPath,EN_PLACES} from '../../../../lib/en/paths.js';
import {enTitle,placeLine} from '../../../../lib/en/events.js';
import {EN,TOPICS} from '../../../../lib/en/texts.js';
import {langOf,priceText,whenLine} from '../../../../lib/en/format.js';
import EnEventActions from './actions.jsx';
import EnReport from './report.jsx';

// The English frame of one event: its name and description stay in the organiser's words.
// Made on request and never stored (an ISR write for each of the ~1800 events would not fit
// the plan); robots.txt keeps crawlers out and the page is noindex.
export const dynamic='force-dynamic';

const find=cache(async param=>{const parsed=parseEventParam(param);return parsed.kind==='other'?null:findEventForPage(parsed);});

export async function generateMetadata({params}){
 const {id}=await params,found=await find(id).catch(()=>null);
 return {title:found?enTitle(found.event):EN.notFoundTitle,robots:{index:false,follow:true},
  openGraph:{type:'website',siteName:'meets.lv',locale:'en_GB',images:[{url:found?'/og/'+found.event.id:'/og',width:1200,height:630}]}};
}

export default async function EnglishEvent({params}){
 const {id}=await params,found=await find(id);
 if(!found)notFound();
 const {event,ended}=found,path=enEventPath(event);
 if('/en/events/'+decodeURIComponent(String(id))!==path)permanentRedirect(path);
 const today=rigaTodayIso(),title=enTitle(event),description=cardDescription(event),price=priceText(event);
 const image=cardImage(event),size=image?coverSize(event):null,official=officialEventUrl(event),maps=navigationLinks(event).google;
 const venue=placeLine(event),address=event.address_raw&&event.address_raw!==event.venue_name?event.address_raw:'';
 const online={online:EN.online,hybrid:EN.hybrid}[event.attendance_mode]||'';
 const town=Object.entries(EN_PLACES).find(([,[name]])=>name===event.municipality);
 const topic=TOPICS[eventGroup(event)]||'',stage=gameStage(event);
 return <article className="en-event">
  <nav className="listing-crumbs" aria-label={EN.path}><Link href="/en">{EN.back}</Link>{town&&<> / <Link href={'/en/'+town[0]} lang="lv">{town[1][1]}</Link></>}</nav>
  {ended&&<p className="meets-event-ended" role="status"><strong>{EN.ended}</strong></p>}
  <h1 lang={langOf(title)}>{title}</h1>
  <p className="en-event-tags">{stage&&<span className={'sport-stage is-'+stage}>{EN.stage[stage]}</span>}{topic&&<span>{topic}</span>}{online&&<span>{online}</span>}</p>
  {image&&<img className="en-event-image" src={image} alt="" width={size?.width} height={size?.height} decoding="async"/>}
  <dl className="en-facts">
   <div><dt>{EN.when}</dt><dd>{whenLine(event,today)}</dd></div>
   <div><dt>{EN.where}</dt><dd>{venue?<span lang={langOf(venue)}>{venue}</span>:EN.noPlace}{address&&<small lang={langOf(address)}>{address}</small>}</dd></div>
   {price&&<div><dt>{EN.price}</dt><dd>{price}</dd></div>}
   {event.organizer_name&&<div><dt>{EN.organiser}</dt><dd lang={langOf(event.organizer_name)}>{event.organizer_name}</dd></div>}
  </dl>
  <div className="en-actions">
   {!ended&&maps&&<a className="button primary" href={maps} target="_blank" rel="noopener noreferrer">{EN.directions} ↗</a>}
   {!ended&&/^https:\/\//.test(event.online_url||'')&&<a className="button" href={event.online_url} target="_blank" rel="noopener noreferrer">{EN.joinOnline} ↗</a>}
   {official&&<a className="button" href={official} target="_blank" rel="noopener noreferrer">{EN.organiserPage} ↗</a>}
   {!ended&&<EnEventActions event={{id:event.id,title,date_from:event.date_from,date_to:event.date_to,time_from:event.time_from,time_to:event.time_to,venue_name:event.venue_name,address_raw:event.address_raw,description:''}} path={path}/>}
  </div>
  {description&&<section><h2>{EN.about}</h2><p className="en-description" lang={langOf(description)}>{description}</p></section>}
  <p className="en-note">{EN.language}</p>
  {!ended&&<EnReport id={event.id}/>}
 </article>;
}
