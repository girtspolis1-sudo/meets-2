import EventCatalog from './event-catalog.jsx';
import EventLinkList from '../components/event-link-list.jsx';
import CalendarSkeleton from './calendar-skeleton.jsx';
import {nearestEvents} from '../../lib/home-server.js';
import {pageMeta} from '../../lib/page-meta.js';

export const dynamic='force-static';
export const revalidate=3600;
export const metadata = {
 title:'Pasākumu saraksts',
 description:'Gaidāmie pasākumi visā Latvijā: koncerti, izrādes, izstādes, sports un tirdziņi. Filtrē pēc datuma, novada un intereses.',
 ...pageMeta('/pasakumi',{title:'Pasākumu saraksts'})
};
export default async function EventsPage() {
 const {near}=await nearestEvents(24);
 return <section className="section catalog"><h1 className="catalog-title">Kas notiek Latvijā</h1>
  {/* Before the catalogue loads: the calendar's outline and, in the place of the day's
      list, the nearest events as short rows (their links stay in the HTML). */}
  <EventCatalog fallback={<CalendarSkeleton>{near.length?<EventLinkList events={near} className="catalog-fallback-list"/>:null}</CalendarSkeleton>}/></section>;
}
