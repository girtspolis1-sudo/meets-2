// What each tab lists. The rules themselves are the website's (../lib).
import {eventGroup,matchesHomeCategory} from '../../lib/event-group.js';
import {isBackgroundLong} from '../../lib/event-duration.js';
import {matchesChoice,plainText} from '../../lib/location-choice.js';
import {dayHeading,periodRange,startDay} from '../../lib/map-nearby.js';
import {matchesPriceChoice} from '../../lib/event-price.js';
import {matchesLevel,sportLevel} from '../../lib/sport-level.js';
import {sportIcon} from '../../lib/event-map-icons.js';

const minutes=t=>{const m=/^(\d{2}):(\d{2})/.exec(String(t||''));return m?m[1]*60+Number(m[2]):null;};
export function isOver(e,today,clock){
 const end=String(e.date_to||e.date_from||'');
 if(end!==today)return end<today;
 const to=minutes(e.time_to);
 return to!==null&&clock>=to;
}
export function sections(events,today){
 const days=new Map();
 for(const e of events){
  const day=startDay(e,today);
  if(!days.has(day))days.set(day,{key:day,title:dayHeading(e,today),data:[]});
  days.get(day).data.push(e);
 }
 return [...days.values()];
}
const order=today=>(a,b)=>startDay(a,today).localeCompare(startDay(b,today))||
 Number(String(a.date_from)<today)-Number(String(b.date_from)<today)||
 String(a.time_from||'99').localeCompare(String(b.time_from||'99'))||String(a.title).localeCompare(String(b.title),'lv');

const inPlace=(e,choice)=>choice?matchesChoice(e,choice):!e.country_code||e.country_code==='LV';
function inRange(e,range){return e.date_from<=range.to&&(e.date_to||e.date_from)>=range.from;}

export function findEvents(events,{today,clock,choice,period='7days',topic='',free=false,query='',withLong=true}){
 const range=periodRange(period,today),words=plainText(query).split(' ').filter(Boolean);
 return (events||[]).filter(e=>inRange(e,range)&&!isOver(e,today,clock)&&matchesLevel(e)&&inPlace(e,choice)
   &&(topic?matchesHomeCategory(e,topic):words.length>0||eventGroup(e)!=='civic')
   &&(withLong||!isBackgroundLong(e,today))
   &&(!free||matchesPriceChoice(e,'free')))
  .filter(e=>{
   if(!words.length)return true;
   const text=plainText([e.title,e.venue_name,e.municipality,e.settlement,e.primary_category,e.competition_name,...(e.tags||[])].join(' '));
   return words.every(w=>text.includes(w));
  }).sort(order(today));
}
export function findGames(events,{today,clock,choice,period='7days',sport='',level='senior'}){
 const range=periodRange(period,today);
 return (events||[]).filter(e=>sportLevel(e)===level&&inRange(e,range)&&!isOver(e,today,clock)&&inPlace(e,choice)&&(!sport||sportIcon(e)?.label===sport)).sort(order(today));
}
export function sportsOf(events){
 const counts=new Map();
 for(const e of events){const icon=sportIcon(e);if(icon?.label)counts.set(icon.label,{label:icon.label,icon:icon.icon,count:(counts.get(icon.label)?.count||0)+1});}
 return [...counts.values()].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label,'lv'));
}
