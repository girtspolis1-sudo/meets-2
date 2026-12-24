// "Sekot novadam": following a whole municipality or city (meets_user_municipality_follows).
// Pure; tests in tests/municipality-follow.test.js. Its events are the ones its own page
// /pasakumi/<municipality> lists: no council meetings, no youth games, events in Latvia.
import {listing,overlaps} from './event-listings.js';
import {addIsoDays} from './event-date.js';
import {isBackgroundLong} from './event-duration.js';
import {isMunicipalityName,municipalitySlug} from './seo.js';

export const MUNICIPALITY_FOLLOW_LIMIT=43;
export const followableMunicipality=name=>typeof name==='string'&&name.length<=140&&name===name.trim()&&isMunicipalityName(name);
export const followMunicipalityLabel=(name,following=false)=>(following?'Seko':'Sekot')+(/valstspilsēta$/.test(String(name||''))?' pilsētai':' novadam');

// One row for each followed municipality: how many events in the coming 7 days and the next
// five. Long exhibitions are not among the five while there are other events.
export function followedMunicipalities(follows,events,today,limit=5){
 const week={from:today,to:addIsoDays(today,6)};
 return (Array.isArray(follows)?follows:[]).filter(f=>followableMunicipality(f?.municipality)).map(({municipality:name})=>{
  const own=listing(events||[],{municipality:name},today).events.filter(e=>(e.date_to||e.date_from)>=today);
  const short=own.filter(e=>!isBackgroundLong(e,today)),slug=municipalitySlug(name);
  return {name,path:slug?'/pasakumi/'+slug:'/pasakumi',week:own.filter(e=>overlaps(e,week)).length,events:[...short,...own.filter(e=>!short.includes(e))].slice(0,limit)};
 }).sort((a,b)=>a.name.localeCompare(b.name,'lv'));
}
