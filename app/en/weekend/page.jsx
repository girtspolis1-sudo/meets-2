import Link from 'next/link';
import {pageMeta} from '../../../lib/page-meta.js';
import {readEventsCached} from '../../../lib/events-server.js';
import {rigaTodayIso} from '../../../lib/event-date.js';
import {weekendList} from '../../../lib/en/events.js';
import {EN} from '../../../lib/en/texts.js';
import {dateRange} from '../../../lib/en/format.js';
import EnRow from '../en-row.jsx';
import Towns from '../towns.jsx';

// The nearest Saturday and Sunday by town.
export const dynamic='force-static';
export const revalidate=21600;
export const metadata={title:EN.weekendTitle,description:EN.homeLead+' '+EN.language,
 ...pageMeta('/en/weekend',{title:EN.weekendTitle,description:EN.homeLead})};

export default async function EnglishWeekend(){
 const {events}=await readEventsCached();
 const {window,groups,other}=weekendList(events,rigaTodayIso());
 return <section className="section catalog listing-page">
  <h1>{EN.weekendHeading}</h1>
  <p className="lead">{dateRange(window.from,window.to)}</p>
  <p className="en-note">{EN.language}</p>
  {groups.map(g=><section key={g.slug} className="listing-day"><h2 lang="lv">{g.name}</h2>
   <ul className="event-link-list elist">{g.items.map(e=><EnRow key={e.h} item={e}/>)}</ul>
   <p className="en-more"><Link href={'/en/'+g.slug}>{EN.allIn(g.name)} →</Link></p></section>)}
  {other.length>0&&<section className="listing-day"><h2>{EN.elsewhere}</h2>
   <ul className="event-link-list elist">{other.map(e=><EnRow key={e.h} item={e}/>)}</ul></section>}
  {!groups.length&&!other.length&&<p className="en-empty">{EN.empty}</p>}
  <Towns/>
 </section>;
}
