import Link from 'next/link';
import {EN,TOPICS} from '../../lib/en/texts.js';
import {chip,langOf,monthShort} from '../../lib/en/format.js';

// One event of an English list (lib/en/events.js enItem), in the look of the site's rows
// (components/event-row.css). today: null on the server and until the page hydrates.
// Event pages are not prefetched: they are made on request.
export default function EnRow({item,today=null}){
 const when=chip(item,today);
 return <li className="erow erow-public en-row">
  <span className="erow-tile" aria-hidden="true"><strong>{Number(item.date_from.slice(8,10))}</strong><small>{monthShort(item.date_from).toUpperCase()}</small></span>
  <div className="erow-info">
   {item.s&&<span className={'sport-stage erow-stage is-'+item.s}>{EN.stage[item.s]}</span>}
   <Link className="erow-title" href={'/en/events/'+item.h} prefetch={false} lang={langOf(item.t)}>{item.t}</Link>
   <span className="erow-facts"><span className={'when-chip event-facts-when term-'+when.tone}>{when.label}</span>{item.p&&<span className="erow-place" lang={langOf(item.p)}>{item.p}</span>}</span>
   {(item.g||item.c)&&<span className="erow-theme">{TOPICS[item.g]}{item.c&&<span className="erow-badge">{item.c}</span>}</span>}
  </div>
 </li>;
}
