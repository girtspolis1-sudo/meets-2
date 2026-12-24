import {eventGroup,matchesHomeCategory} from './event-group.js';
import {matchesLevel,sportLevel} from './sport-level.js';
import {isBackgroundLong,isLastDays} from './event-duration.js';
import {HOME_WINDOW_DAYS} from './catalog-wire.js';
import {cardImage} from './discovery-card.js';
import {addDays,distanceKm,periodRange,startDay} from './map-nearby.js';
import {sportIcon} from './event-map-icons.js';
import {countryOfEvent,eventDistanceKm,isPointChoice,isWholeCountry,matchesChoice} from './location-choice.js';
import {inWhere} from './home-search.js';
import {isOver} from './catalog-list.js';

// What the home page lists. The server renders the lists without a place before
// the catalogue loads in the browser, and the browser renders the same lists
// afterwards (with the visitor's place and period, when chosen), so the page does
// not jump. Pure; tests in tests/home-picks.test.js.
export const HOME_PICK_COUNT=6;
export const HOME_GAME_COUNT=6;
// "Tuvumā": 50 km, widened step by step while fewer than the wanted count are found.
export const NEAR_RADII=[50,100,200];
// "Tuvākajās dienās" reaches this many days ahead (today included): the days the home
// page loads (/api/events?window=8, lib/catalog-wire.js), so the empty sentence never
// says "nav" while the whole catalogue has something.
export const HOME_NEAR_DAYS=HOME_WINDOW_DAYS;
// The bar's periods, the same keys as the map and the catalogue (?period=).
export const HOME_PERIODS=[['today','Šodien'],['tomorrow','Rīt'],['weekend','Brīvdienās']];
// At most this many cards of one theme (eventGroup) in a list, while other themes have events.
export const HOME_THEME_MAX=2;
// "Pēdējās dienas apskatīt": up to this many long events in their last week.
export const HOME_LAST_DAYS_COUNT=3;

// The first `limit` events of a list in its order, at most `max` of one theme
// (eventGroup; events with no theme count as one more). When the other themes run
// out, the rest are filled in from the same order, so a short or one-theme list
// still fills up. The result keeps the list's order.
export function variedPick(list,limit,max=HOME_THEME_MAX){
 const items=Array.isArray(list)?list:[];
 if(!(limit>0))return [];
 const taken=new Set(),per=new Map();
 for(const e of items){
  if(taken.size>=limit)break;
  const group=eventGroup(e)||'';
  const n=per.get(group)||0;
  if(n<max){taken.add(e);per.set(group,n+1);}
 }
 for(const e of items){if(taken.size>=limit)break;taken.add(e);}
 return items.filter(e=>taken.has(e));
}

const hasPlace=origin=>Number.isFinite(origin?.lat)&&Number.isFinite(origin?.lon);
// The point to measure from: a given origin, else a chosen town or position with a radius.
const pointOf=(origin,choice)=>hasPlace(origin)?origin:isPointChoice(choice)&&choice.radiusKm>0?choice:null;
const kmFrom=(origin,e)=>{
 const lat=Number(e.latitude),lon=Number(e.longitude);
 if(e.latitude==null||e.longitude==null||!Number.isFinite(lat)||!Number.isFinite(lon))return Infinity;
 return distanceKm(origin.lat,origin.lon,lat,lon);
};
const inWindow=(e,{from,to})=>String(e.date_from||'')<=to&&String(e.date_to||e.date_from||'')>=from;

// Date order; on the same day an event with its own picture first.
function byDate(today){
 return (a,b)=>startDay(a,today).localeCompare(startDay(b,today))
  ||String(a.time_from||'99').localeCompare(String(b.time_from||'99'))
  ||Number(Boolean(cardImage(b)))-Number(Boolean(cardImage(a)));
}

// Near a place: the smallest radius that gives `limit` events (else everything
// with a place), then by day and distance.
// pick(sorted events) → the ones shown; the first `limit` by default.
function nearest(list,origin,today,limit,pick=null){
 const measured=list.map(e=>({e,km:kmFrom(origin,e)})).filter(x=>x.km<Infinity);
 let radius=NEAR_RADII.find(r=>measured.filter(x=>x.km<=r).length>=limit)??0;
 const chosen=radius?measured.filter(x=>x.km<=radius):measured;
 const date=byDate(today);
 chosen.sort((a,b)=>startDay(a.e,today).localeCompare(startDay(b.e,today))||a.km-b.km||date(a.e,b.e));
 const sorted=chosen.map(x=>x.e);
 return {events:pick?pick(sorted):sorted.slice(0,limit),radius};
}

// Coming events for "Tuvākajās dienās". Council meetings, youth competitions
// (unless chosen) and exhibitions that are running are left out: they come
// back on their opening day, and in their last week in their own row
// (lastDaysList). Without a chosen theme at most HOME_THEME_MAX cards are of one
// theme, while other themes have events (24.12.2026 all six were exhibitions).
// options: {origin:{lat,lon}|null, choice (lib/location-choice.js: a town or
// position is measured from, a country or local government filters; null = every
// country, "Visa Latvija" = Latvia), period:''|'today'|'tomorrow'|'weekend',
// topic (a HOME_GROUP_KEYS key), limit} → {events, radius}: radius 0 means no
// place, or every distance.
export function homeSelection(events,today,{origin=null,choice=null,period='',topic='',limit=HOME_PICK_COUNT}={}){
 let list=(Array.isArray(events)?events:[])
  .filter(e=>e&&e.id&&e.title&&eventGroup(e)!=='civic'&&matchesLevel(e)&&!isBackgroundLong(e,today)&&!isLastDays(e,today)&&String(e.date_to||e.date_from||'')>=today);
 if(period&&HOME_PERIODS.some(([key])=>key===period))list=list.filter(e=>inWindow(e,periodRange(period,today)));
 // "Tuvākajās dienās" without a period: the next HOME_NEAR_DAYS days, not a concert in three months.
 else list=list.filter(e=>inWindow(e,{from:today,to:addDays(today,HOME_NEAR_DAYS-1)}));
 if(topic)list=list.filter(e=>matchesHomeCategory(e,topic));
 const pick=sorted=>topic?sorted.slice(0,limit):variedPick(sorted,limit);
 const point=pointOf(origin,choice);
 if(point)return nearest(list,point,today,limit,pick);
 if(choice)list=list.filter(e=>inWhere(e,choice));
 return {events:pick(list.sort(byDate(today))),radius:0};
}

// An exhibition (the theme "Izstādes un kultūra" and the word or the type): only these
// are in "Pēdējās dienas apskatīt" (decided 24.12.2026); a course or a workshop in its
// last week is not something to go and see.
const EXHIBITION_WORDS=/izstād|ekspozīcij|exhibition|näitus|paroda/i;
export function isExhibition(e){
 return eventGroup(e)==='culture'&&(e?.event_type==='exhibition'||EXHIBITION_WORDS.test(String(e?.title||'')+' '+String(e?.primary_category||'')));
}

// "Pēdējās dienas apskatīt": exhibitions running for weeks, in their last week,
// soonest ending first, then the nearest. The same place, period and theme as the list
// above; latviaOnly: with no place, only Latvia (the phone list).
// → at most `limit` events; [] when none.
export function lastDaysList(events,today,{choice=null,period='',topic='',limit=HOME_LAST_DAYS_COUNT,latviaOnly=false}={}){
 let list=(Array.isArray(events)?events:[])
  .filter(e=>e&&e.id&&e.title&&matchesLevel(e)&&isLastDays(e,today)&&isExhibition(e));
 if(period&&[...HOME_PERIODS,...PHONE_PERIODS].some(([key])=>key===period))list=list.filter(e=>inWindow(e,periodRange(period,today)));
 if(topic)list=list.filter(e=>matchesHomeCategory(e,topic));
 list=latviaOnly&&(!choice||isWholeCountry(choice))?list.filter(e=>countryOfEvent(e)==='LV'):list.filter(e=>inWhere(e,choice));
 const km=e=>eventDistanceKm(e,choice)??Infinity;
 const date=byDate(today);
 return list.sort((a,b)=>String(a.date_to||a.date_from).localeCompare(String(b.date_to||b.date_from))||(km(a)<km(b)?-1:km(a)>km(b)?1:0)||date(a,b))
  .slice(0,Math.max(0,limit));
}

// homePicks(events, today[, limit | options]) → the events only.
export function homePicks(events,today,options={}){
 return homeSelection(events,today,typeof options==='number'?{limit:options}:options).events;
}

// "Tuvākās spēles": adult games of the next seven days. A youth game never
// shows here, whatever level the visitor chose elsewhere.
// exclude: ids already listed higher on the page, so one game is not shown twice.
export function homeGames(events,today,{origin=null,choice=null,limit=HOME_GAME_COUNT,sport='',exclude=null}={}){
 const week={from:today,to:addDays(today,6)};
 let list=(Array.isArray(events)?events:[])
  .filter(e=>e&&e.id&&e.title&&e.event_type==='sports_match'&&sportLevel(e)==='senior'&&inWindow(e,week)&&!exclude?.has(String(e.id)));
 if(sport)list=list.filter(e=>sportIcon(e)?.label===sport);
 const point=pointOf(origin,choice);
 if(point)return nearest(list,point,today,limit).events;
 if(choice)list=list.filter(e=>inWhere(e,choice));
 return list.sort(byDate(today)).slice(0,limit);
}

// Sport chips for the games block: only sports that have games this week, most games first.
export function gameSports(events,today){
 const counts=new Map();
 for(const e of homeGames(events,today,{limit:Infinity})){
  const label=sportIcon(e)?.label;
  if(label)counts.set(label,(counts.get(label)||0)+1);
 }
 return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'lv')).map(([label,count])=>({label,count}));
}

// The phone home page's periods: the bar's three and the coming week.
export const PHONE_PERIODS=[['today','Šodien'],['tomorrow','Rīt'],['weekend','Brīvdienās'],['7days','7 dienas']];

// The sentence for an empty home list: when ("Šodien", "Nākamajās 7 dienās") and
// whether a theme was chosen ("šādu pasākumu"). period: a PHONE_PERIODS or
// HOME_PERIODS key, or '' for "Tuvākajās dienās".
const EMPTY_WHEN={today:'Šodien',tomorrow:'Rīt',weekend:'Brīvdienās','7days':'Nākamajās 7 dienās'};
export function emptyListText(period,topic=''){
 const when=EMPTY_WHEN[period]||'Tuvākajās dienās';
 return when+(topic?' šādu pasākumu nav.':' pasākumu nav.');
}

// The phone home page's list at the chosen place (lib/location-choice.js): the
// same events as "Tuvākajās dienās", inside the place's radius or local
// government, by day and time, then distance. With no place (or all of Latvia)
// events abroad are left out; with `clock` (minutes in Riga) today's finished
// events too. The shown events leave out long events in their last week (their
// own row, lastDaysList) and, without a theme, keep to HOME_THEME_MAX of one
// theme; total counts them all. → {events (at most `limit`), total}.
export function nearList(events,today,{choice=null,period='7days',topic='',limit=HOME_PICK_COUNT,exclude=null,clock=null}={}){
 const range=periodRange(PHONE_PERIODS.some(([key])=>key===period)?period:'7days',today);
 const whole=isWholeCountry(choice);
 const list=(Array.isArray(events)?events:[])
  .filter(e=>e&&e.id&&e.title&&eventGroup(e)!=='civic'&&matchesLevel(e)&&!isBackgroundLong(e,today)&&String(e.date_to||e.date_from||'')>=today)
  .filter(e=>inWindow(e,range)&&!exclude?.has(String(e.id))&&(clock===null||!isOver(e,today,clock))&&(!topic||matchesHomeCategory(e,topic)))
  .filter(e=>whole?!e.country_code||e.country_code==='LV':matchesChoice(e,choice))
  .map(e=>({e,km:eventDistanceKm(e,choice)??Infinity}));
 const date=byDate(today);
 list.sort((a,b)=>date(a.e,b.e)||(Number.isFinite(a.km)&&Number.isFinite(b.km)?a.km-b.km:0));
 const shown=list.map(x=>x.e).filter(e=>!isLastDays(e,today));
 return {events:topic?shown.slice(0,limit):variedPick(shown,limit),total:list.length};
}
