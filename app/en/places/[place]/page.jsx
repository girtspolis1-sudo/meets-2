import Link from 'next/link';
import {notFound} from 'next/navigation';
import {pageMeta} from '../../../../lib/page-meta.js';
import {readEventsCached} from '../../../../lib/events-server.js';
import {rigaTodayIso} from '../../../../lib/event-date.js';
import {MIN_INDEXABLE_EVENTS,pageRobots} from '../../../../lib/seo.js';
import {EN_PLACES} from '../../../../lib/en/paths.js';
import {PLACE_LIMIT,placeCount,placeList} from '../../../../lib/en/events.js';
import {EN} from '../../../../lib/en/texts.js';
import EnList from '../../en-list.jsx';
import Towns from '../../towns.jsx';

// /en/riga and the other ten towns. next.config.mjs rewrites exactly these addresses here, so
// no other /en/… address can make a stored page; this inner path is not linked and robots.txt
// keeps crawlers out of it.
export const dynamic='force-static';
export const revalidate=21600;
export async function generateStaticParams(){return [];}
const known=place=>Object.hasOwn(EN_PLACES,place)?EN_PLACES[place][1]:'';

export async function generateMetadata({params}){
 const {place}=await params,name=known(place);
 if(!name)return {title:EN.notFoundTitle};
 const {events}=await readEventsCached();
 const title=EN.placeHeading(name);
 return {title,description:EN.placeLead(name)+' '+EN.language,robots:pageRobots(placeCount(events,place,rigaTodayIso())>=MIN_INDEXABLE_EVENTS),
  ...pageMeta('/en/'+place,{title,description:EN.placeLead(name)})};
}

export default async function EnglishPlace({params}){
 const {place}=await params,name=known(place);
 if(!name)notFound();
 const {events}=await readEventsCached();
 const {items,running,cut}=placeList(events,place,rigaTodayIso());
 return <section className="section catalog listing-page">
  <nav className="listing-crumbs" aria-label={EN.path}><Link href="/en">{EN.homeHeading}</Link></nav>
  <h1>{EN.placeHeading(name)}</h1>
  <p className="lead">{EN.placeLead(name)}</p>
  <p className="en-note">{EN.language}</p>
  <EnList items={items} running={running}/>
  {cut&&<p className="en-note">{EN.firstShown(PLACE_LIMIT)}</p>}
  <Towns current={place}/>
 </section>;
}
