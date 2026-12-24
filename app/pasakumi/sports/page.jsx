import Link from 'next/link';
import EventLinkList from '../../components/event-link-list.jsx';
import PhoneMore from '../../components/phone-more.jsx';
import SportHighlights from './highlights.jsx';
import {dayGroups,phoneSplit} from '../../../lib/phone-more.js';
import Icon from '../../components/line-icon.jsx';
import SportLevelLinks from './level-links.jsx';
import LeagueList from './league-list.jsx';
import {sportsPageData} from '../../../lib/sports-pages-server.js';
import {rigaTodayIso} from '../../../lib/event-date.js';
import {SPORT_TYPES} from '../../../lib/home-category-filters.js';
import {MIN_INDEXABLE_EVENTS,pageRobots} from '../../../lib/seo.js';
import {YOUTH_SPORTS_PATH} from '../../../lib/nav-sections.js';
import {breadcrumbJsonLd} from '../../../lib/breadcrumbs.js';
import {jsonLdScript} from '../../../lib/event-seo.js';
import {pageMeta} from '../../../lib/page-meta.js';
import './sports.css';

// Rendered on each visit from the sports data shared by all server instances
// (lib/sports-pages-server.js, refreshed every two minutes). Built once and revalidated, as before, these two pages stayed
// empty in production: the build could not read the catalogue and the empty copy was
// never replaced. The league and category pages are rendered at request time and work.
export const dynamic='force-dynamic';

const SHOWN=40;
const TITLE='Sports Latvijā';
const DESCRIPTION='Basketbola, hokeja, futbola, volejbola, handbola un florbola spēles Latvijā: līgas, tuvākās spēles, laiki un vietas.';

// When the catalogue cannot be read the page says so, instead of "no games".
async function data(){
 try{return await read();}
 catch(error){
  console.error('sports_page_read_failed',{name:error?.name||'Error',message:String(error?.message||'').slice(0,160)});
  return {today:rigaTodayIso(),games:[],total:0,leagues:[],sports:[],failed:true};
 }
}
const read=()=>sportsPageData('senior',SHOWN);

export async function generateMetadata(){
 const {total}=await data().catch(()=>({total:0}));
 return {title:TITLE,description:DESCRIPTION,robots:pageRobots(total>=MIN_INDEXABLE_EVENTS),
  ...pageMeta('/pasakumi/sports',{title:TITLE,description:DESCRIPTION})};
}

// The games: on phones the first days (about 30 rows), the rest under "Rādīt vēl N".
function PhoneList({games,today}){
 const {shown,rest,hidden}=phoneSplit(dayGroups(games,today));
 return <>
  <EventLinkList events={shown.flatMap(g=>g.events)}/>
  {hidden>0&&<PhoneMore count={hidden}><EventLinkList events={rest.flatMap(g=>g.events)}/></PhoneMore>}
 </>;
}

// /pasakumi/sports — adult leagues and the coming games. Youth sport has its own page.
export default async function SportsPage(){
 const {today,games,total,leagues,sports,failed,highlights}=await data();
 const crumbs=[{name:'Sākums',path:'/'},{name:'Pasākumi',path:'/pasakumi'},{name:TITLE,path:'/pasakumi/sports'}];
 const typeOf=label=>SPORT_TYPES.find(t=>t.label===label);
 return <section className="section catalog listing-page sports-page">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLdScript(breadcrumbJsonLd(crumbs))}}/>
  <nav className="listing-crumbs" aria-label="Ceļš"><Link href="/pasakumi">Pasākumi</Link></nav>
  <h1>{TITLE}</h1>
  <p className="lead">{total?'Pieaugušo līgas un tuvākās spēles: '+total+' '+(total%10===1&&total%100!==11?'spēle':'spēles')+' tuvākajos mēnešos.':failed?'Spēļu sarakstu šobrīd neizdevās ielādēt. Mēģini pēc brīža vai skaties spēles kartē.':'Šobrīd nav nevienas spēles.'}</p>
  <SportLevelLinks current="senior" page/>
  {sports.length>0&&<nav className="sport-type-chips" aria-label="Sporta veids">{sports.map(s=>{
   const type=typeOf(s.label);
   return <Link key={s.label} href={'/pasakumi?category=sport'+(type?'&types='+type.value:'')}>{s.icon&&<Icon name={s.icon} size={16}/>}{s.label} <small>{s.count}</small></Link>;
  })}</nav>}
  <SportHighlights highlights={highlights}/>
  {leagues.length>0&&<section className="sport-section" aria-labelledby="sport-leagues-title">
   <h2 id="sport-leagues-title">Līgas</h2>
   <LeagueList leagues={leagues} today={today}/>
  </section>}
  {games.length>0&&<section className="sport-section" aria-labelledby="sport-games-title">
   <h2 id="sport-games-title">Tuvākās spēles</h2>
   <PhoneList games={games} today={today}/>
   {total>SHOWN&&<p className="listing-more">Rādītas tuvākās {SHOWN}. Visas spēles vari filtrēt <Link href="/pasakumi?category=sport">pasākumu sarakstā</Link> vai <Link href="/karte?category=sport">kartē</Link>.</p>}
  </section>}
  <aside className="sport-youth-link">
   <h2>Jauniešu sports</h2>
   <p>Jaunatnes līgas un čempionāti: spēļu laiki un vietas, bez rezultātiem.</p>
   <Link className="button" href={YOUTH_SPORTS_PATH}>Jauniešu sports →</Link>
  </aside>
 </section>;
}
