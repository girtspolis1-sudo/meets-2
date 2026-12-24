// Which events the English pages show and the short form their lists are drawn from.
// Pure; tests in tests/en.test.js.
import {addIsoDays} from '../event-date.js';
import {isBackgroundLong} from '../event-duration.js';
import {eventGroup} from '../event-group.js';
import {overlaps,timeWindow} from '../event-listings.js';
import {countryOfEvent} from '../location-choice.js';
import {municipalityShortName} from '../seo.js';
import {gameStage,mapHighlight,nationalGame,sportTitle} from '../sport-highlight.js';
import {isSportEvent,matchesLevel} from '../sport-level.js';
import {EN_PLACES,enEventPath} from './paths.js';
import {priceText} from './format.js';

// In Latvia, no council meetings; of sport only national teams and finals (adults), because
// league rounds say little to a visitor.
export function enListable(event){
 if(countryOfEvent(event)!=='LV'||eventGroup(event)==='civic')return false;
 return !isSportEvent(event)||(matchesLevel(event)&&Boolean(mapHighlight(event)));
}

// National teams by their English names; every other title stays the organiser's.
const REGIONS=new Intl.DisplayNames('en',{type:'region'});
const NAMES={ENG:'England',SCO:'Scotland',WAL:'Wales',GB:'Great Britain',CZ:'Czechia',TR:'Türkiye',US:'USA'};
const SIDES={sievietes:'women','vīrieši':'men'};
const team=t=>[NAMES[t.code]||REGIONS.of(t.code),...String(t.extra||'').split(' ').filter(Boolean).map(w=>SIDES[w]||w)].join(' ');
export function enTitle(event){
 const game=nationalGame(event);
 // sportTitle gives the Latvian country names only when the title is nothing but the two teams.
 return game&&sportTitle(event)===game.title?team(game.home)+' – '+team(game.away):String(event?.title||'').trim();
}

const PLACE_NAME=new Map(Object.values(EN_PLACES));
export function townName(event){
 return event?.settlement||PLACE_NAME.get(event?.municipality)||municipalityShortName(event?.municipality||'').replace(/ novads$/,'');
}
// "Venue, Town" without repeating the town; on a town's own page only the venue.
export function placeLine(event,{town=true}={}){
 const venue=String(event?.venue_name||'').trim(),where=townName(event);
 if(!venue)return where;
 return town&&where&&!venue.includes(where)?venue+', '+where:venue;
}

// One row. Every key is written into the page twice (HTML and React's data), so the keys are
// short and empty values are left out.
export function enItem(event,options){
 const title=enTitle(event),out={h:enEventPath(event).slice('/en/events/'.length),t:title,date_from:event.date_from};
 if(event.date_to&&event.date_to>event.date_from)out.date_to=event.date_to;
 if(event.time_from)out.time_from=String(event.time_from).slice(0,5);
 const place=placeLine(event,options),price=priceText(event),group=eventGroup(event),stage=gameStage(event);
 if(place)out.p=place;
 if(price)out.c=price;
 if(group)out.g=group;
 if(stage)out.s=stage;
 return out;
}

const byStart=(a,b)=>String(a.date_from).localeCompare(String(b.date_from))||String(a.time_from||'99').localeCompare(String(b.time_from||'99'))||String(a.title).localeCompare(String(b.title),'lv');
const byEnd=(a,b)=>String(a.date_to).localeCompare(String(b.date_to))||String(a.title).localeCompare(String(b.title),'lv');
const running=(event,today)=>event.date_from<today&&event.date_to>=today;

export const PLACE_LIMIT=60,RUNNING_LIMIT=10;
export function placeList(events,slug,today){
 const [municipality]=EN_PLACES[slug]||[];
 const all=(events||[]).filter(e=>e.municipality===municipality&&enListable(e)&&(e.date_to||e.date_from)>=today);
 const coming=all.filter(e=>!running(e,today)).sort(byStart);
 return {total:all.length,cut:coming.length>PLACE_LIMIT,
  items:coming.slice(0,PLACE_LIMIT).map(e=>enItem(e,{town:false})),
  running:all.filter(e=>running(e,today)).sort(byEnd).slice(0,RUNNING_LIMIT).map(e=>enItem(e,{town:false}))};
}

// A fair pick for one day: towns take turns, and what a visitor most likely came for goes first.
const WEIGHT={music:0,stage:0,markets:0,culture:0,sport:0,active:1,learning:2,community:3};
export function pickDay(list,limit){
 const towns=new Map();
 for(const e of [...list].sort((a,b)=>(WEIGHT[eventGroup(a)]??3)-(WEIGHT[eventGroup(b)]??3)||byStart(a,b))){
  if(!towns.has(e.municipality))towns.set(e.municipality,[]);
  towns.get(e.municipality).push(e);
 }
 // The towns with a page of their own first, then by how much is on.
 const known=new Set(Object.values(EN_PLACES).map(p=>p[0]));
 const queues=[...towns].sort((a,b)=>known.has(b[0])-known.has(a[0])||b[1].length-a[1].length||String(a[0]).localeCompare(String(b[0]),'lv')).map(t=>t[1]);
 const out=[];
 for(let round=0;out.length<limit&&queues.some(q=>q.length>round);round++)
  for(const q of queues)if(q[round]&&out.length<limit)out.push(q[round]);
 return out.sort(byStart);
}

export const HOME_DAY_LIMIT=14;
export function homeList(events,today){
 const all=(events||[]).filter(e=>enListable(e)&&(e.date_to||e.date_from)>=today);
 const items=[];
 for(let i=0;i<7;i++){
  const day=addIsoDays(today,i);
  items.push(...pickDay(all.filter(e=>e.date_from===day),HOME_DAY_LIMIT));
 }
 return {items:items.map(e=>enItem(e)),running:pickDay(all.filter(e=>running(e,today)),RUNNING_LIMIT).sort(byEnd).map(e=>enItem(e))};
}

export const WEEKEND_LIMIT=8;
export function weekendList(events,today){
 const window=timeWindow('brivdienas',today);
 const all=(events||[]).filter(e=>enListable(e)&&overlaps(e,window)&&!isBackgroundLong(e,window.from));
 const groups=Object.entries(EN_PLACES).map(([slug,[municipality,name]])=>{
  const list=all.filter(e=>e.municipality===municipality);
  return {slug,name,items:pickDay(list,WEEKEND_LIMIT).map(e=>enItem(e,{town:false}))};
 }).filter(g=>g.items.length);
 const known=new Set(Object.values(EN_PLACES).map(p=>p[0]));
 const other=pickDay(all.filter(e=>!known.has(e.municipality)),12).map(e=>enItem(e));
 return {window,groups,other};
}

// Which places are worth a search result (the same threshold as the Latvian pages).
export function placeCount(events,slug,today){
 const [municipality]=EN_PLACES[slug]||[];
 return (events||[]).filter(e=>e.municipality===municipality&&enListable(e)&&(e.date_to||e.date_from)>=today).length;
}
