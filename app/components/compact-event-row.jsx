'use client';
import Link from 'next/link';
import Icon from './line-icon.jsx';
import WhenChip from './when-chip.jsx';
import EventQuickActions from './event-quick-actions.jsx';
import {eventTopicIcon} from '../../lib/event-map-icons.js';
import {eventPath} from '../../lib/seo.js';
import {formatDistance} from '../../lib/location-choice.js';
import {cardPlace} from '../../lib/discovery-card.js';
import {priceKind} from '../../lib/event-price.js';
import {sportHighlight} from '../../lib/sport-highlight.js';

// One event as a short row for phone lists (about 72px): the theme icon on the
// navy of the card standard, when, the title in up to two lines, how far and where, and the
// heart. The whole row opens the event; the other actions (calendar, directions,
// sharing, following the place) are on the event's page.
export default function CompactEventRow({event,today,distanceKm=null,heading='h3'}){
 const Heading=heading;
 const topic=eventTopicIcon(event);
 const place=cardPlace(event);
 const km=Number.isFinite(distanceKm)?formatDistance(distanceKm):'';
 const hl=sportHighlight(event);
 return <article className="cev-row">
  <span className={'cev-icon'+(hl.latvia?' is-latvia':'')} aria-hidden="true"><Icon name={topic?.icon||'event'} size={22} strokeWidth={1.7}/></span>
  <div className="cev-main">
   <p className="cev-when">{hl.stage&&<span className={'sport-stage is-'+hl.stage}>{hl.stageLabel}</span>}<WhenChip event={event} className="cev-chip"/>{priceKind(event)==='free'&&<span className="cev-free">Bezmaksas</span>}</p>
   <Heading className="cev-title"><Link className="cev-link" href={eventPath(event)}>{hl.title}</Link>{hl.national&&<span className="sr-only">{hl.latvia?' Latvijas izlases spēle.':' Valstu izlašu spēle.'}</span>}</Heading>
   <p className="cev-place">{km&&<><b>{km}</b><span aria-hidden="true"> · </span></>}<span>{place}</span></p>
  </div>
  <EventQuickActions event={event} favoriteOnly/>
 </article>;
}
