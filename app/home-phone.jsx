'use client';
import Link from 'next/link';
import {useMemo,useState} from 'react';
import Icon from './components/line-icon.jsx';
import CompactEventRow from './components/compact-event-row.jsx';
import LocationPicker from './components/location-picker.jsx';
import {useLocationChoice} from '../lib/location-store.js';
import {DEFAULT_RADIUS,countLabel} from '../lib/map-nearby.js';
import {HOME_LAST_DAYS_COUNT,PHONE_PERIODS,emptyListText,homeGames,lastDaysList,nearList} from '../lib/home-picks.js';
import {ALL_COUNTRIES,COUNTRIES,choiceForMunicipality,eventDistanceKm,isCountryChoice,isNovadsChoice,isPointChoice,isWholeCountry,locativeOf,municipalityAt,nearbyMunicipalities} from '../lib/location-choice.js';
import {municipalityByName} from '../lib/lv-municipalities.js';
import {municipalitySlug} from '../lib/seo.js';
import {rigaClockMinutes} from '../lib/event-date.js';
import {listingPath} from '../lib/event-listings.js';
import {SPORTS_PATH} from '../lib/nav-sections.js';

const LIST_COUNT=6,NOVADS_COUNT=3,GAME_COUNT=4;

// The home page on phones (prompt-mobile-uzlabojumi.md, blocks B and F): the
// place button and one row of days, then what is on near the visitor as short
// rows with the distance, their local government this week and its neighbours,
// and this week's games not already listed. With no place yet, a card asks for
// one first. Wider screens keep HomeFeatured's own layout. topic: the theme tile
// chosen above (HomeFeatured), '' for all. Long events in their last week are in
// their own short list under the first one ("Pēdējās dienas apskatīt").
export default function HomePhone({events,today,initialPicks=[],initialLastDays=[],initialGames=[],topic='',onTopic=null}){
 const {choice,setChoice}=useLocationChoice();
 // Today's finished events drop off (minutes in Riga, read once the catalogue is here).
 const clock=useMemo(()=>events?rigaClockMinutes():null,[events]);
 const [period,setPeriod]=useState(null),[note,setNote]=useState(''),[locating,setLocating]=useState(false);
 const known=choice!==undefined&&choice!==null;
 const place=known&&!isWholeCountry(choice)?choice:null;

 // Today when something is on today, else the coming week.
 const todayCount=useMemo(()=>events&&place?nearList(events,today,{choice:place,period:'today',topic,clock}).total:0,[events,today,place,topic,clock]);
 const chosenPeriod=period||(place&&todayCount>0?'today':'7days');
 const main=useMemo(()=>events?nearList(events,today,{choice:place,period:chosenPeriod,topic,limit:LIST_COUNT,clock}):{events:initialPicks.slice(0,LIST_COUNT),total:0},
  [events,today,place,chosenPeriod,topic,initialPicks,clock]);
 const lastDays=useMemo(()=>events?lastDaysList(events,today,{choice:place,period:chosenPeriod,topic,latviaOnly:true}):initialLastDays.slice(0,HOME_LAST_DAYS_COUNT),
  [events,today,place,chosenPeriod,topic,initialLastDays]);
 const shown=useMemo(()=>new Set(main.events.map(e=>String(e.id))),[main]);

 // Block F: the visitor's local government this week, then its neighbours (not for a whole country).
 const home=useMemo(()=>{
  if(!place||isCountryChoice(place))return null;
  if(isNovadsChoice(place))return municipalityByName(place.municipality);
  return municipalityAt(place,events||[]);
 },[place,events]);
 const novads=useMemo(()=>{
  if(!home||!events||isNovadsChoice(place))return null;
  const area=choiceForMunicipality(home.name);
  return {...nearList(events,today,{choice:area,period:'7days',limit:NOVADS_COUNT,exclude:shown}),all:nearList(events,today,{choice:area,period:'7days',limit:0}).total};
 },[home,events,today,place,shown]);
 const neighbours=useMemo(()=>home&&events?nearbyMunicipalities(home.name,4).map(m=>({...m,count:nearList(events,today,{choice:choiceForMunicipality(m.name),period:'7days',limit:0}).total})):[],
  [home,events,today]);

 const games=useMemo(()=>{
  const seen=new Set([...shown,...(novads?.events||[]).map(e=>String(e.id))]);
  const origin=place&&!isCountryChoice(place)&&Number.isFinite(place.lat)?{lat:place.lat,lon:place.lon}:null;
  return events?homeGames(events,today,{origin,choice:isCountryChoice(place)?place:null,limit:GAME_COUNT,exclude:seen}):initialGames.filter(e=>!seen.has(String(e.id))).slice(0,GAME_COUNT);
 },[events,today,place,shown,novads,initialGames]);

 function locate(){
  if(!navigator.geolocation){setNote('Pārlūks nevar noteikt atrašanās vietu. Izvēlies novadu vai pilsētu.');return;}
  setLocating(true);setNote('Nosaka atrašanās vietu…');
  navigator.geolocation.getCurrentPosition(
   position=>{setLocating(false);setNote('');setChoice({lat:position.coords.latitude,lon:position.coords.longitude,label:'Mana atrašanās vieta',source:'browser',radiusKm:DEFAULT_RADIUS});},
   ()=>{setLocating(false);setNote('Atrašanās vietu neizdevās noteikt. Izvēlies novadu vai pilsētu.');},
   {enableHighAccuracy:false,timeout:10000,maximumAge:600000});
 }
 const countFor=c=>events?nearList(events,today,{choice:c,period:chosenPeriod,topic,limit:0,clock}).total:0;
 const picker=extra=><LocationPicker choice={known?choice:null} onChange={next=>{setChoice(next);setPeriod(null);}} events={events||[]} countFor={countFor} {...extra}/>;

 const title=!place?(choice===null||choice===undefined?'Tuvākajās dienās':'Visā Latvijā')
  :isCountryChoice(place)?(place.country===ALL_COUNTRIES?'Visās valstīs':COUNTRIES.find(c=>c.code===place.country)?.locative||place.label)
  :isNovadsChoice(place)?locativeOf(place.municipality):place.source==='browser'?'Tev tuvumā':'Tuvumā: '+place.label;
 const periodLabel=PHONE_PERIODS.find(([key])=>key===chosenPeriod)?.[1]||'';
 const allHref='/pasakumi'+(chosenPeriod&&chosenPeriod!=='7days'?'?period='+chosenPeriod:'?period=7days');

 return <section className="mhome phone-only" aria-labelledby="mhome-title">
  {choice===null&&<div className="mhome-ask">
   <h2>Rādīt pasākumus tev tuvumā?</h2>
   <p>Atrašanās vieta paliek tavā telefonā. Vari izvēlēties arī novadu, pilsētu vai valsti.</p>
   <button type="button" className="mhome-ask-primary" onClick={locate} disabled={locating}><Icon name="locate" size={18}/>{locating?'Nosaka…':'Izmantot manu atrašanās vietu'}</button>
   {picker({trigger:open=><button type="button" className="mhome-ask-secondary" onClick={open}><Icon name="pin" size={18}/>Izvēlēties novadu, pilsētu vai valsti</button>})}
   {note&&<p className="mhome-note" role="status">{note}</p>}
  </div>}

  {known&&<div className="mhome-bar">
   {picker({})}
   <div className="mhome-days" role="group" aria-label="Kad">
    {PHONE_PERIODS.map(([key,label])=><button key={key} type="button" aria-pressed={chosenPeriod===key} className={chosenPeriod===key?'on':''} onClick={()=>setPeriod(key)}>{label}</button>)}
   </div>
  </div>}

  <header className="mhome-head">
   <div><h2 id="mhome-title">{title}{events&&place&&main.total>0&&<span className="mhome-count"> · {main.total}</span>}</h2>
    {!known&&<p>Visā Latvijā, kamēr vieta nav izvēlēta</p>}
    {known&&<p>{periodLabel}{place&&isPointChoice(place)?' · līdz '+place.radiusKm+' km':''}</p>}</div>
   <Link href={allHref} className="mhome-all">Skatīt visus <span aria-hidden="true">→</span></Link>
  </header>
  {main.events.length?<div className="cev-list">{main.events.map(e=><CompactEventRow key={e.id} event={e} today={today} distanceKm={eventDistanceKm(e,place)}/>)}</div>
   :events?<div className="mhome-empty"><strong>{emptyListText(chosenPeriod||'7days',topic)}</strong>
    <p>{topic?'Pamēģini citu tēmu, dienu vai vietu.':'Pamēģini citu dienu vai lielāku attālumu.'}</p>
    {topic&&onTopic&&<button type="button" className="mhome-ask-secondary" onClick={()=>onTopic('')}>Visas tēmas</button>}
    {chosenPeriod&&chosenPeriod!=='7days'&&<button type="button" className="mhome-ask-secondary" onClick={()=>setPeriod('7days')}>Rādīt nākamās 7 dienas</button>}</div>
   :<div className="mhome-loading" role="status">Ielādējam pasākumus…</div>}

  {lastDays.length>0&&<section className="mhome-section" aria-labelledby="mhome-lastdays-title">
   <header className="mhome-head"><div><h2 id="mhome-lastdays-title">Pēdējās dienas apskatīt</h2></div></header>
   <div className="cev-list">{lastDays.map(e=><CompactEventRow key={e.id} event={e} today={today} distanceKm={eventDistanceKm(e,place)}/>)}</div>
  </section>}

  {home&&novads&&novads.total>0&&<section className="mhome-section" aria-labelledby="mhome-novads-title">
   <header className="mhome-head"><div><h2 id="mhome-novads-title">{home.kind==='city'?locativeOf(home.name):'Tavā novadā'} šonedēļ<span className="mhome-count"> · {novads.all}</span></h2><p>{home.name}</p></div>
    <Link href={listingPath({municipalitySlug:municipalitySlug(home.name)})} className="mhome-all">Visi <span aria-hidden="true">→</span></Link></header>
   <div className="cev-list">{novads.events.map(e=><CompactEventRow key={e.id} event={e} today={today} distanceKm={eventDistanceKm(e,place)}/>)}</div>
  </section>}

  {neighbours.length>0&&<section className="mhome-section" aria-labelledby="mhome-near-title">
   <header className="mhome-head"><div><h2 id="mhome-near-title">{isNovadsChoice(place)?'Kaimiņu novados':'Kaimiņos'}</h2><p>Nākamās 7 dienas</p></div></header>
   <ul className="mhome-towns">{neighbours.map(m=><li key={m.name}><Link href={listingPath({municipalitySlug:municipalitySlug(m.name)})}>
    <strong>{m.name}</strong><small>{countLabel(m.count)}</small></Link></li>)}</ul>
  </section>}

  {games.length>0&&<section className="mhome-section" aria-labelledby="mhome-games-title">
   <header className="mhome-head"><div><h2 id="mhome-games-title">Spēles šonedēļ</h2>{place&&!isCountryChoice(place)&&<p>Tuvākās vispirms</p>}</div>
    <Link href={SPORTS_PATH} className="mhome-all">Visas spēles <span aria-hidden="true">→</span></Link></header>
   <div className="cev-list">{games.map(e=><CompactEventRow key={e.id} event={e} today={today} distanceKm={eventDistanceKm(e,place)}/>)}</div>
  </section>}
 </section>;
}
