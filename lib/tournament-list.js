import {countryOfEvent} from './location-choice.js';
import {sportLevel} from './sport-level.js';

// "Meklē, kur piedalīties" on /turniri: the nearest coming tournaments in Latvia from the
// catalogue. A tournament is an event whose name says so; games of a league ("sports_match")
// are not, and youth tournaments are left out, as in every view nobody filtered.
// Pure; tests in tests/tournament-list.test.js.
export const UPCOMING_TOURNAMENTS=4;
export const MIN_UPCOMING=3;
export function isTournamentEvent(event){
 return event?.event_type!=='sports_match'&&/turnīr/i.test(String(event?.title||''));
}
export function upcomingTournaments(events,today,limit=UPCOMING_TOURNAMENTS){
 const seen=new Set(),out=[];
 const coming=(events||[]).filter(e=>isTournamentEvent(e)&&e.date_from>=today&&countryOfEvent(e)==='LV'&&sportLevel(e)!=='youth')
  .sort((a,b)=>a.date_from.localeCompare(b.date_from)||String(a.time_from||'').localeCompare(String(b.time_from||''))||String(a.title).localeCompare(String(b.title),'lv'));
 for(const event of coming){
  const name=String(event.title).trim().toLocaleLowerCase('lv');
  if(seen.has(name))continue;
  seen.add(name);out.push(event);
  if(out.length===limit)break;
 }
 // One or two rows look like an empty shelf: then the section is not shown.
 return out.length<Math.min(MIN_UPCOMING,limit)?[]:out;
}
