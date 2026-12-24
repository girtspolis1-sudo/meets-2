import {distanceLabel,isApproximatePlace,liveBadge,shortDate,whenLabel} from '../../lib/map-nearby.js';
import {priceDetail,priceLabel} from '../../lib/event-price.js';
import {meaningfulCategory} from '../../lib/discovery-card.js';
import {display} from '../../lib/catalog.js';
import {eventTerm} from '../../lib/event-term.js';
import {isBackgroundLong,isLastDays} from '../../lib/event-duration.js';

// When, where, what and how much — the same lines in the map list, the place
// panel and the event page. No hooks, so server pages can use it too.
export default function EventFacts({event,today,clock=null,km=null,title=null,compact=false,hideWhen=false}){
 // A running event's label already says until when, so the end date is added only before it starts.
 const multiDay=event.date_to&&event.date_to>event.date_from&&String(event.date_from)>=String(today);
 const live=clock===null?'':liveBadge(event,today,clock);
 const place=[event.venue_name,event.settlement||event.municipality].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(', ');
 // Source categories that say nothing ("Dažādi", "Pasākums") are left out.
 const category=meaningfulCategory(event.primary_category,display(event,'event_type'));
 const price=priceLabel(event),priceNote=compact?'':priceDetail(event);
 const online={online:'Tiešsaistē',hybrid:'Klātienē un tiešsaistē'}[event.attendance_mode]||'';
 return <>
  {!hideWhen&&<span className={'event-facts-when term-'+(isBackgroundLong(event,today)?'long':isLastDays(event,today)?'lastdays':eventTerm(event,today).tone)}>{whenLabel(event,today,{withDate:!compact})}{multiDay?' – '+shortDate(event.date_to):''}
   {live&&<em className={'nearby-live '+live}>{live==='now'?'Notiek tagad':'Drīz sāksies'}</em>}</span>}
  {title}
  <span className="event-facts-place">{[distanceLabel(km),place].filter(Boolean).join(' · ')||'Vieta nav norādīta'}</span>
  {!compact&&event.address_raw&&event.address_raw!==event.venue_name&&<span className="event-facts-address">{event.address_raw}</span>}
  {priceNote&&<span className="event-facts-price-note">{priceNote}</span>}
  {!compact&&isApproximatePlace(event)&&<span className="nearby-approx">Precīza vieta nav zināma — kartē rādīts apdzīvotās vietas centrs</span>}
  {(category||price||online||(compact&&isApproximatePlace(event)))&&<span className="nearby-tags">{category&&<span>{category}</span>}{online&&<span className="online">{online}</span>}{price&&<span className={price==='Bezmaksas'?'free':''}>{price}</span>}
   {compact&&isApproximatePlace(event)&&<span className="approx" title="Precīza vieta nav zināma — kartē rādīts apdzīvotās vietas centrs">Aptuvena vieta</span>}</span>}
 </>;
}
