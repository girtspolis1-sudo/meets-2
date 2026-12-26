'use client';
import Icon from './components/line-icon.jsx';
import Link from 'next/link';
import {useEffect,useMemo,useState} from 'react';
import {useEvents} from '../lib/use-events.js';
import {HOME_WINDOW_DAYS} from '../lib/catalog-wire.js';
import {useLocationChoice} from '../lib/location-store.js';
import {eventPath} from '../lib/seo.js';
import {cardDate,cardImage,cardLocation} from '../lib/discovery-card.js';
import {rigaTodayIso} from '../lib/event-date.js';
import {HOME_PERIODS,emptyListText,gameSports,homeGames,homeSelection,lastDaysList} from '../lib/home-picks.js';
import {HOME_CATEGORY_FILTERS,HOME_GROUP_KEYS} from '../lib/home-category-filters.js';
import {catalogueHref,whereLabel} from '../lib/home-search.js';
import {isPointChoice} from '../lib/location-choice.js';
import {sportIcon} from '../lib/event-map-icons.js';
import {SPORTS_PATH,YOUTH_SPORTS_PATH} from '../lib/nav-sections.js';
import DiscoveryEventCard from './components/discovery-event-card.jsx';
import CategoryIcon from './components/category-icon.jsx';
import HomePhone,{HomePhoneDays,HomePhoneTop,usePhoneHome} from './home-phone.jsx';
import HomeSearchBar from './home-search-bar.jsx';

const FAVORITES='meets_favorites_v1';
const SESSION='meets_user_session_v1';

function readJson(key,fallback){try{return JSON.parse(localStorage.getItem(key)||'null')??fallback;}catch{return fallback;}}
function readFavorites(){const ids=readJson(FAVORITES,[]);return Array.isArray(ids)?ids.map(String):[];}

// The top of the home page (design B, 2026-12-02): the hero with one search bar
// (Kur · Kad · Ko), the theme tiles, then on wider screens "Ko piedzīvot" with the
// saved and followed cards beside it and "Tuvākās spēles"; phones get the parts of
// home-phone.jsx: a search and the place in the hero, the days, then the lists. Kur is the place for the whole site (lib/location-store.js):
// nothing chosen = every country. initial* are the same lists rendered on the
// server (no place, no period), shown until the catalogue loads here, so the page
// does not jump and works without JavaScript. initialLastDays: "Pēdējās dienas
// apskatīt" (exhibitions in their last week, kept out of the six cards).
export default function HomeFeatured({initialPicks=[],initialLastDays=[],initialGames=[],initialSports=[]}){
 // Only the coming 8 days (about a fifth of the catalogue): every list and count here
 // reaches 7 days at most. Saved events further ahead are on /mani-pasakumi.
 const {data,loading,error,refresh}=useEvents({days:HOME_WINDOW_DAYS});
 const {choice:stored,setChoice}=useLocationChoice();
 const choice=stored??null;
 const [period,setPeriod]=useState(''),[topic,setTopic]=useState(''),[sport,setSport]=useState('');
 const [favorites,setFavorites]=useState([]),[follows,setFollows]=useState(0);
 useEffect(()=>{
  const update=()=>setFavorites(readFavorites());
  update();window.addEventListener('meets-favorites-changed',update);window.addEventListener('storage',update);
  return()=>{window.removeEventListener('meets-favorites-changed',update);window.removeEventListener('storage',update);};
 },[]);
 // Following is kept in the account: the card shows only when something is followed.
 useEffect(()=>{
  const token=readJson(SESSION,null)?.access_token;if(!token)return;
  let alive=true;
  fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'dashboard',token})})
   .then(r=>r.ok?r.json():null).then(b=>{if(alive&&b)setFollows((b.follows||[]).length);}).catch(()=>{});
  return()=>{alive=false;};
 },[]);

 const all=data?.events,today=rigaTodayIso();
 const phone=usePhoneHome({events:all,today,topic});
 const selection=useMemo(()=>all?homeSelection(all,today,{choice,period,topic}):{events:initialPicks,radius:0},[all,today,choice,period,topic,initialPicks]);
 const lastDays=useMemo(()=>all?lastDaysList(all,today,{choice,period,topic}):initialLastDays,[all,today,choice,period,topic,initialLastDays]);
 // A game already in "Tuvākajās dienās" is not repeated below.
 const listed=useMemo(()=>new Set(selection.events.map(e=>String(e.id))),[selection]);
 const games=useMemo(()=>all?homeGames(all,today,{choice,sport,exclude:listed})
  :initialGames.filter(e=>(!sport||sportIcon(e)?.label===sport)&&!listed.has(String(e.id))),[all,today,choice,sport,initialGames,listed]);
 const sports=useMemo(()=>all?gameSports(all,today):initialSports,[all,today,initialSports]);
 const saved=useMemo(()=>{
  const ids=new Set(favorites);
  return (all||[]).filter(e=>ids.has(String(e.id))).sort((a,b)=>String(a.date_from||'').localeCompare(String(b.date_from||''))).slice(0,4);
 },[all,favorites]);

 const periodLabel=HOME_PERIODS.find(([k])=>k===period)?.[1]||'';
 const topicLabel=topic?HOME_CATEGORY_FILTERS[topic]?.title:'';
 const where=whereLabel(choice);
 const allHref=catalogueHref({choice,period,topic});
 const side=saved.length>0||follows>0;
 const chip=(active,label,onClick,extra={})=><button type="button" className={'meets-home-chip'+(active?' active':'')} aria-pressed={active} onClick={onClick} {...extra}>{label}</button>;

 return <>
  <section className="hb-hero" aria-labelledby="meets-welcome-title">
   <p className="hb-eyebrow">Latvija · Igaunija · Lietuva</p>
   <h1 id="meets-welcome-title">Kas notiek tev blakus?</h1>
   <p className="hb-lead">Izvēlies vietu un laiku. Pārējo atradīsim mēs: koncertus, izrādes, izstādes un spēles.</p>
   <HomePhoneTop phone={phone}/>
   <HomeSearchBar className="desktop-only" choice={choice} onChoice={setChoice} period={period} onPeriod={setPeriod}
    topic={topic} onTopic={setTopic} events={all} today={today}/>
  </section>
  <HomePhoneDays phone={phone}/>
  <section className="hb-topics" aria-label="Tēmas">
   <div className="hb-topic-grid">{HOME_GROUP_KEYS.map(k=><button key={k} type="button" className="hb-topic" aria-pressed={topic===k}
    onClick={()=>setTopic(topic===k?'':k)}><CategoryIcon name={k}/><span>{HOME_CATEGORY_FILTERS[k].title}</span></button>)}</div>
  </section>
  {/* Phones get their own list (home-phone.jsx); the rest is drawn for wider screens. */}
  <HomePhone phone={phone} events={all} today={today} initialPicks={initialPicks} initialLastDays={initialLastDays} initialGames={initialGames} topic={topic} onTopic={setTopic}/>
  <div className="desktop-only meets-home-desktop">
  <section className="meets-home-discovery" aria-labelledby="featured-events-title">
   <div className={'meets-home-featured-layout'+(side?'':' no-side')}>
    <div className="meets-home-featured-main">
     <header className="meets-home-section-header"><div><p className="eyebrow">{[periodLabel||'Tuvākajās dienās',where,topicLabel].filter(Boolean).join(' · ')}</p><h2 id="featured-events-title">Ko piedzīvot</h2>
      {isPointChoice(choice)&&selection.radius>50&&<p className="meets-home-radius">Tuvākie pasākumi līdz {selection.radius} km</p>}</div>
      <Link href={allHref}>Skatīt visus <span aria-hidden="true">→</span></Link></header>
     {error&&<p className="meets-discovery-error" role="alert">{error} <button type="button" onClick={refresh}>Mēģināt vēlreiz</button></p>}
     {loading&&!data&&!initialPicks.length?<div className="meets-home-loading" role="status">Ielādējam aktuālos pasākumus…</div>:
      selection.events.length?<div className="meets-discovery-grid">{selection.events.map(event=><DiscoveryEventCard key={event.id} event={event} actions/>)}</div>:
      <div className="meets-home-empty"><strong>{emptyListText(period,topic)}</strong>
       <p>{periodLabel||topicLabel?'Pamēģini citu laiku, tēmu vai vietu.':'Apskati kartē, kas notiek tev tuvumā.'}</p>
       {topic&&<button type="button" className="button" onClick={()=>setTopic('')}>Visas tēmas</button>}
       {period&&<button type="button" className="button" onClick={()=>setPeriod('')}>Rādīt tuvākās dienas</button>}
       {!periodLabel&&!topicLabel&&<Link className="button primary" href="/karte">Atvērt karti →</Link>}</div>}
     {lastDays.length>0&&<section className="meets-home-lastdays" aria-labelledby="home-lastdays-title">
      <h3 id="home-lastdays-title">Pēdējās dienas apskatīt</h3>
      <div className="meets-discovery-grid">{lastDays.map(event=><DiscoveryEventCard key={event.id} event={event} actions/>)}</div>
     </section>}
    </div>
    {side&&<aside className="meets-home-side" aria-label="Tavi pasākumi">
     {saved.length>0&&<div className="meets-home-side-card">
      <div className="meets-home-side-head"><h3>Saglabātie</h3><Link href="/mani-pasakumi">Skatīt visus →</Link></div>
      <div className="meets-home-saved-list">{saved.map(e=><Link href={eventPath(e)} key={e.id}>
       {cardImage(e)?<img src={cardImage(e)} alt="" loading="lazy"/>:<span className="meets-saved-fallback" aria-hidden="true"><Icon name="heart" size={18}/></span>}
       <span><strong>{e.title}</strong><small>{cardDate(e)} · {cardLocation(e)}</small></span>
      </Link>)}</div>
     </div>}
     {follows>0&&<div className="meets-home-side-card">
      <div className="meets-home-side-head"><h3>Seko</h3><Link href="/sekosana">Atvērt →</Link></div>
      <p className="meets-muted">Tu seko {follows} {follows%10===1&&follows%100!==11?'vietai vai rīkotājam':'vietām un rīkotājiem'}. Viņu jaunie pasākumi ir vienuviet.</p>
     </div>}
    </aside>}
   </div>
  </section>

  {(games.length>0||sport)&&<section className="meets-home-games" aria-labelledby="home-games-title">
   <header className="meets-home-section-header"><div><p className="eyebrow">Sports</p><h2 id="home-games-title">Tuvākās spēles</h2></div>
    <Link href={SPORTS_PATH}>Visas spēles <span aria-hidden="true">→</span></Link></header>
   {sports.length>1&&<div className="meets-home-chip-row" role="group" aria-label="Sporta veids">
    {chip(!sport,'Visi',()=>setSport(''))}
    {sports.map(s=><span key={s.label} className="meets-home-chip-slot">{chip(sport===s.label,<>{s.label} <small>{s.count}</small></>,()=>setSport(sport===s.label?'':s.label))}</span>)}
   </div>}
   {games.length?<div className="meets-discovery-grid">{games.map(event=><DiscoveryEventCard key={event.id} event={event} actions/>)}</div>
    :<p className="meets-muted">Šonedēļ šim sporta veidam spēļu nav.</p>}
   <p className="meets-home-games-links"><Link href={SPORTS_PATH}>Visas spēles →</Link><Link href={YOUTH_SPORTS_PATH}>Jauniešu sports →</Link></p>
  </section>}
  </div>
 </>;
}
