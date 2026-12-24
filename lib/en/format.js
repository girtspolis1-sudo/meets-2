// Dates, prices and the language of a text on the English pages. Pure; tests in tests/en.test.js.
import {addIsoDays} from '../event-date.js';
import {isBackgroundLong,isLastDays} from '../event-duration.js';
import {priceKind,readPriceText} from '../event-price.js';
import {EN} from './texts.js';

// Text with Latvian letters is marked lang="lv", so a screen reader and a translator read it right.
const LATVIAN=/[āčēģīķļņšūž]/i;
export function langOf(text){return LATVIAN.test(String(text||''))?'lv':undefined;}

// ---------------------------------------------------------------- dates
// The names come from Intl; the order is ours, because Node and browsers put the commas of
// "Friday, 25 December" differently and React compares the two.
const name=(options,date)=>new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',...options}).format(date);
const MONTHS=Array.from({length:12},(_,i)=>name({month:'long'},new Date(Date.UTC(2026,i,15))));
const DAYS=Array.from({length:7},(_,i)=>name({weekday:'long'},new Date(Date.UTC(2026,1,1+i)))); // 1.2.2026 is a Sunday
const ISO=/^\d{4}-\d{2}-\d{2}$/;
const read=iso=>{const [y,m,d]=iso.split('-').map(Number);return {y,m,d,w:new Date(iso+'T12:00:00Z').getUTCDay()};};

export function monthShort(iso){return ISO.test(iso||'')?MONTHS[read(iso).m-1].slice(0,3):'';}
export function longDate(iso,{year=false,weekday=true}={}){
 if(!ISO.test(iso||''))return '';
 const {y,m,d,w}=read(iso);
 return (weekday?DAYS[w]+' ':'')+d+' '+MONTHS[m-1]+(year?' '+y:'');
}
export function shortDate(iso){
 if(!ISO.test(iso||''))return '';
 const {m,d,w}=read(iso);
 return DAYS[w].slice(0,3)+' '+d+' '+MONTHS[m-1].slice(0,3);
}
export function dateRange(from,to,{year=false}={}){
 if(!ISO.test(to||'')||to<=from)return longDate(from,{year,weekday:false});
 const a=read(from),b=read(to);
 const end=longDate(to,{year,weekday:false});
 return a.y===b.y&&a.m===b.m?a.d+'–'+end:longDate(from,{year:year&&a.y!==b.y,weekday:false})+' – '+end;
}
const time=value=>/^\d{2}:\d{2}/.test(String(value||''))?String(value).slice(0,5):'';
export function hours(from,to){const a=time(from),b=time(to);return a?a+(b&&b>a?'–'+b:''):'';}

// The date line of the event page: "Friday 25 December 2026, 18:00–20:00", "On until 28 February 2027".
export function whenLine(event,today){
 const from=event?.date_from||'',to=event?.date_to||'';
 const h=hours(event?.time_from,event?.time_to);
 if(to>from){
  const text=from<today&&to>=today?'On until '+longDate(to,{year:true,weekday:false}):dateRange(from,to,{year:true});
  return text+(h?', '+h:'');
 }
 return longDate(from,{year:true})+(h?', '+h:'');
}

// The date chip of a row. today null: the server and hydration, only the dates, so a cached
// page stays the same from day to day (see lib/when-chip.js).
export function chip(event,today){
 const from=event.date_from,to=event.date_to||'',at=time(event.time_from);
 const long=to>from;
 const plain=long?shortDate(from).slice(4)+' – '+shortDate(to).slice(4):shortDate(from)+(at?' '+at:'');
 if(!today)return {label:plain,tone:'later'};
 if(long&&from<today)return {label:'Until '+longDate(to,{weekday:false}),tone:isBackgroundLong(event,today)?'long':isLastDays(event,today)?'lastdays':'today'};
 const day=from===today?'today':from===addIsoDays(today,1)?'tomorrow':'';
 if(!day)return {label:plain,tone:'later'};
 return {label:EN.periods[day]+(at?' '+at:'')+(long?' – '+shortDate(to).slice(4):''),tone:day};
}
// The heading of a day: "Today, 25 December" once the browser knows the day.
export function dayHeading(iso,today){
 const plain=longDate(iso);
 if(today===iso)return EN.periods.today+', '+longDate(iso,{weekday:false});
 if(today&&iso===addIsoDays(today,1))return EN.periods.tomorrow+', '+longDate(iso,{weekday:false});
 return plain;
}

// ---------------------------------------------------------------- price
const euro=n=>'€'+(Number.isInteger(n)?n:n.toFixed(2));
// "Free", "€8", "from €15", "Free or from €35", "Paid"; '' when nothing is known.
export function priceText(event){
 const kind=priceKind(event);
 if(!kind)return '';
 if(kind==='free')return 'Free';
 const words=readPriceText(event.price_text);
 const all=[event.price_min,event.price_max].filter(v=>v!==null&&v!==undefined&&v!=='').map(Number).concat(words.amounts).filter(Number.isFinite);
 const paid=all.filter(n=>n>0);
 if(!paid.length)return 'Paid';
 const low=Math.min(...paid),several=Math.max(...paid)>low||words.from;
 if(words.free||all.includes(0))return 'Free or from '+euro(low);
 return (several?'from ':'')+euro(low);
}
