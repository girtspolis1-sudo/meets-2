import {eventGroup} from './home-category-filters.js';
import {MUNICIPALITIES,municipalityByName} from './lv-municipalities.js';

// The brand handbook's numbers ("3000+ pasākumu visos 43 novados un
// valstspilsētās"), counted from the catalogue instead of written by hand, so the
// site never claims more than the map holds. Counted: coming events that are
// things to do (council sittings left out), and the local governments with at
// least one of them.
export const HANDBOOK_EVENTS=3000;

export function brandFacts(events,today){
 const towns=new Set();
 let count=0;
 for(const e of events||[]){
  if(!e?.date_from||(e.date_to||e.date_from)<today||eventGroup(e)==='civic')continue;
  count++;
  const m=municipalityByName(e.municipality);
  if(m)towns.add(m.name);
 }
 return {count,municipalities:towns.size};
}

// "3000+" from 3000 up, below that the count rounded down to hundreds ("2800+"),
// below 100 the exact count. Empty when there is nothing to say.
export function eventCountLabel(count){
 if(!(count>0))return '';
 if(count>=HANDBOOK_EVENTS)return HANDBOOK_EVENTS+'+';
 if(count>=100)return Math.floor(count/100)*100+'+';
 return String(count);
}

// The hero facts line parts, or null below 100 events (a small number reads as a
// weakness, not a fact).
export function brandFactsLine({count,municipalities}){
 if(!(count>=100)||!(municipalities>0))return null;
 const all=municipalities>=MUNICIPALITIES.length;
 return {events:eventCountLabel(count),places:all?'visos '+MUNICIPALITIES.length+' novados un valstspilsētās':municipalities+' novados un valstspilsētās'};
}
