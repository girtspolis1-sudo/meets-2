import {liveBadge,shortDate,weekdayShort,whenLabel} from './map-nearby.js';
import {eventTerm} from './event-term.js';
import {isBackgroundLong,isLastDays} from './event-duration.js';

// The date chip of an event row or card ("Šodien 18:00", "Rīt", "Pēc 4 dienām",
// "Apskatāms līdz 28. nov.") is worked out in the browser (app/components/when-chip.jsx).
// The server and the first browser render, before hydration, show only the dates. They do
// not change from one day to the next, so a cached page (ISR) is not rebuilt and stored
// again every morning just because "Pēc 5 dienām" became "Pēc 4 dienām".

// The fields the chip reads (whenLabel, whenTone, liveBadge). A server page passes only
// these to the chip, not the whole event.
export const WHEN_FIELDS=['date_from','date_to','time_from','time_to','location_precision'];
export function whenEvent(event){
 const out={};
 for(const key of WHEN_FIELDS)if(event?.[key]!=null&&event[key]!=='')out[key]=event[key];
 return out;
}

// Coloured like the map pin: today, tomorrow, later, last days, long-running.
export function whenTone(event,today){
 if(event?.date_from&&String(event.date_to||event.date_from)<today)return 'ended';
 return isBackgroundLong(event,today)?'long':isLastDays(event,today)?'lastdays':eventTerm(event,today).tone;
}

// The chip without today: "C 17.12. 18:00", or "17.12. – 20.12." for several days.
export function datesLabel(event){
 const from=String(event?.date_from||''),to=String(event?.date_to||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(from))return '';
 if(to>from)return shortDate(from)+' – '+shortDate(to);
 const time=String(event?.time_from||'').slice(0,5);
 return weekdayShort(from)+' '+shortDate(from)+(time?' '+time:'');
}

// What the chip shows. today null: the server and hydration (dates only, neutral colour);
// otherwise as it always was, with "Notiek tagad" from the clock (minutes after midnight).
export function whenChipView(event,today,clock=null){
 if(!today)return {label:datesLabel(event),tone:'later'};
 const multiDay=event.date_to&&event.date_to>event.date_from&&String(event.date_from)>=String(today);
 const live=clock==null?'':liveBadge(event,today,clock);
 return {
  label:(live==='now'?'Notiek tagad':whenLabel(event,today))+(multiDay?' – '+shortDate(event.date_to):''),
  tone:whenTone(event,today)
 };
}
