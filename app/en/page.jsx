import {pageMeta} from '../../lib/page-meta.js';
import {readEventsCached} from '../../lib/events-server.js';
import {rigaTodayIso} from '../../lib/event-date.js';
import {homeList} from '../../lib/en/events.js';
import {EN} from '../../lib/en/texts.js';
import EnList from './en-list.jsx';
import Towns from './towns.jsx';

// The English start page. Stored by the CDN and rebuilt every 6 hours, like the listing pages.
export const dynamic='force-static';
export const revalidate=21600;
export const metadata={title:EN.homeTitle,description:EN.homeLead+' '+EN.language,
 ...pageMeta('/en',{title:EN.homeTitle,description:EN.homeLead})};

export default async function EnglishHome(){
 const {events}=await readEventsCached();
 const {items,running}=homeList(events,rigaTodayIso());
 return <section className="section catalog listing-page">
  <h1>{EN.homeHeading}</h1>
  <p className="lead">{EN.homeLead}</p>
  <p className="en-note">{EN.language}</p>
  <Towns/>
  <EnList items={items} running={running} periods={['week','today','tomorrow','weekend']}/>
  <p className="en-note">{EN.homeSample}</p>
 </section>;
}
