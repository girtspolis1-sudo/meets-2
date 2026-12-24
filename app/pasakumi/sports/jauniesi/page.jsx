import Link from 'next/link';
import EventLinkList from '../../../components/event-link-list.jsx';
import PhoneMore from '../../../components/phone-more.jsx';
import SportHighlights from '../highlights.jsx';
import {dayGroups,phoneSplit} from '../../../../lib/phone-more.js';
import SportLevelLinks from '../level-links.jsx';
import LeagueList from '../league-list.jsx';
import YouthFilter from './youth-filter.jsx';
import {sportsPageData} from '../../../../lib/sports-pages-server.js';
import {rigaTodayIso} from '../../../../lib/event-date.js';
import {gameAge} from '../../../../lib/sports-pages.js';
import {sportIcon} from '../../../../lib/event-map-icons.js';
import {MIN_INDEXABLE_EVENTS,pageRobots} from '../../../../lib/seo.js';
import {SPORTS_PATH,YOUTH_SPORTS_PATH} from '../../../../lib/nav-sections.js';
import {breadcrumbJsonLd} from '../../../../lib/breadcrumbs.js';
import {jsonLdScript} from '../../../../lib/event-seo.js';
import {pageMeta} from '../../../../lib/page-meta.js';
import '../sports.css';

// Rendered on each visit from the sports data shared by all server instances
// (lib/sports-pages-server.js, refreshed every two minutes). Built once and revalidated, as before, these two pages stayed
// empty in production: the build could not read the catalogue and the empty copy was
// never replaced. The league and category pages are rendered at request time and work.
export const dynamic='force-dynamic';

const SHOWN=150;
const TITLE='Jauniešu sports';
const DESCRIPTION='Jaunatnes līgas un čempionāti Latvijā: LJBL, hokeja, futbola, volejbola un handbola spēles nākamajās divās nedēļās, laiki un vietas.';

// When the catalogue cannot be read the page says so, instead of "no games".
async function data(){
 try{return await read();}
 catch(error){
  console.error('sports_page_read_failed',{name:error?.name||'Error',message:String(error?.message||'').slice(0,160)});
  return {today:rigaTodayIso(),games:[],total:0,leagues:[],sports:[],ages:[],failed:true};
 }
}
const read=()=>sportsPageData('youth',SHOWN);

export async function generateMetadata(){
 const {total}=await data().catch(()=>({total:0}));
 return {title:TITLE,description:DESCRIPTION,robots:pageRobots(total>=MIN_INDEXABLE_EVENTS),
  ...pageMeta(YOUTH_SPORTS_PATH,{title:TITLE,description:DESCRIPTION})};
}

// /pasakumi/sports/jauniesi — chosen on purpose, so youth games are shown here.
// Times and places only: no results and no personal data.
export default async function YouthSportsPage(){
 const {today,games:shown,total,leagues,sports,ages,failed,highlights}=await data();
 const crumbs=[{name:'Sākums',path:'/'},{name:'Pasākumi',path:'/pasakumi'},{name:'Sports Latvijā',path:SPORTS_PATH},{name:TITLE,path:YOUTH_SPORTS_PATH}];
 return <section className="section catalog listing-page sports-page">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLdScript(breadcrumbJsonLd(crumbs))}}/>
  <nav className="listing-crumbs" aria-label="Ceļš"><Link href="/pasakumi">Pasākumi</Link> / <Link href={SPORTS_PATH}>Sports Latvijā</Link></nav>
  <h1>{TITLE}</h1>
  <p className="lead">{total?'Jaunatnes līgas un čempionāti: '+total+' '+(total%10===1&&total%100!==11?'spēle':'spēles')+' nākamajās divās nedēļās. Rādām laikus un vietas, bez rezultātiem.':failed?'Spēļu sarakstu šobrīd neizdevās ielādēt. Mēģini pēc brīža vai skaties spēles kartē.':'Nākamajās divās nedēļās jauniešu spēļu nav.'}</p>
  <SportLevelLinks current="youth" page/>
  <SportHighlights highlights={highlights} idPrefix="youth"/>
  {leagues.length>0&&<section className="sport-section" aria-labelledby="youth-leagues-title">
   <h2 id="youth-leagues-title">Līgas un čempionāti</h2>
   <LeagueList leagues={leagues} today={today} label="Jauniešu līgas un čempionāti"/>
  </section>}
  {shown.length>0&&<section className="sport-section" aria-labelledby="youth-games-title">
   <h2 id="youth-games-title">Tuvākās spēles</h2>
   <YouthFilter sports={sports} ages={ages} total={total}/>
   {/* Phones: the first days (about 30 rows), the rest under "Rādīt vēl N"; a chosen
       sport or age opens it all (youth-filter.jsx). */}
   {(()=>{const days=phoneSplit(dayGroups(shown,today));const rows=e=>({'data-sport':sportIcon(e)?.label||'','data-age':gameAge(e)});
    return <>
     <EventLinkList events={days.shown.flatMap(g=>g.events)} className="youth-games" rowProps={rows}/>
     {days.hidden>0&&<PhoneMore count={days.hidden}><EventLinkList events={days.rest.flatMap(g=>g.events)} className="youth-games" rowProps={rows}/></PhoneMore>}
    </>;})()}
   {total>SHOWN&&<p className="listing-more">Rādītas tuvākās {SHOWN}. Pārējās atradīsi līgu lapās augstāk.</p>}
  </section>}
 </section>;
}
