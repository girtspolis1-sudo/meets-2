'use client';
import {useState} from 'react';
import {useRigaToday} from '../components/when-chip.jsx';
import {overlaps,timeWindow} from '../../lib/event-listings.js';
import {addIsoDays} from '../../lib/event-date.js';
import {EN,TOPICS} from '../../lib/en/texts.js';
import {dayHeading} from '../../lib/en/format.js';
import EnRow from './en-row.jsx';

// Events by day with two rows of choices, the time and the topic. The server writes every row
// and no word that depends on today; the browser then names today and tomorrow, drops what
// has ended since the page was stored, and filters.
const WINDOWS={
 today:t=>timeWindow('sodien',t),tomorrow:t=>timeWindow('rit',t),weekend:t=>timeWindow('brivdienas',t),
 week:t=>({from:t,to:addIsoDays(t,6)})
};
export default function EnList({items,running=[],periods=['all','today','tomorrow','weekend','week']}){
 const today=useRigaToday();
 const [period,setPeriod]=useState(periods[0]),[topic,setTopic]=useState('');
 const range=today&&WINDOWS[period]&&period!==periods[0]?WINDOWS[period](today):null;
 const shown=e=>(!today||(e.date_to||e.date_from)>=today)&&(!range||overlaps(e,range))&&(!topic||e.g===topic);
 const topics=Object.keys(TOPICS).filter(key=>[...items,...running].some(e=>e.g===key));
 const days=new Map();
 // A festival that began before the chosen days stands under the first of them.
 const dayOf=e=>range&&e.date_from<range.from?range.from:e.date_from;
 for(const e of items.filter(shown)){const day=dayOf(e);if(!days.has(day))days.set(day,[]);days.get(day).push(e);}
 const open=running.filter(shown);
 const chips=(label,value,set,list)=><div className="en-chips" role="group" aria-label={label}>
  {list.map(([key,text])=><button key={key} type="button" aria-pressed={value===key} onClick={()=>set(key)}>{text}</button>)}
 </div>;
 return <>
  {chips(EN.when,period,setPeriod,periods.map(key=>[key,EN.periods[key]]))}
  {topics.length>1&&chips(EN.topic,topic,setTopic,[['',EN.allTopics],...topics.map(key=>[key,TOPICS[key]])])}
  {[...days].map(([date,list])=><section key={date} className="listing-day"><h2>{dayHeading(date,today)}</h2>
   <ul className="event-link-list elist">{list.map(e=><EnRow key={e.h} item={e} today={today}/>)}</ul></section>)}
  {open.length>0&&<section className="listing-day"><h2>{EN.onNow}</h2>
   <ul className="event-link-list elist">{open.map(e=><EnRow key={e.h} item={e} today={today}/>)}</ul></section>}
  {!days.size&&!open.length&&<p className="en-empty" role="status">{period===periods[0]&&!topic?EN.empty:EN.emptyChoice}</p>}
 </>;
}

// A plain list of rows (the weekend page). In the browser too: the page then carries each
// event once as data instead of every row's markup a second time.
export function EnRows({items}){
 const today=useRigaToday();
 return <ul className="event-link-list elist">{items.map(e=><EnRow key={e.h} item={e} today={today}/>)}</ul>;
}
