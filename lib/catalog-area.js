import {countryOfEvent} from './location-choice.js';
import {mapHighlight} from './sport-highlight.js';

// The two files of the public list: ?area=lv and ?area=abroad of /api/events. Together they are the
// whole list and no event is in both. National teams' games and finals abroad travel with Latvia:
// the map shows them whatever place is chosen (decided 24.12.2026). Pure; tests in
// tests/catalog-area.test.js.
export const CATALOG_AREAS=['lv','abroad'];
export const inLatvianFile=event=>countryOfEvent(event)==='LV'||Boolean(mapHighlight(event));

// Where the events of the other file are (lib/abroad.js reads it).
function abroadSummary(events){
 const cells=new Map();
 for(const e of events){
  if(e.latitude==null||e.longitude==null)continue;
  const y=Math.round(Number(e.latitude)*10),x=Math.round(Number(e.longitude)*10);
  if(Number.isFinite(y)&&Number.isFinite(x))cells.set(y+','+x,[y,x]);
 }
 return {count:events.length,countries:[...new Set(events.map(countryOfEvent))].sort(),cells:[...cells.values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1])};
}
export function catalogArea(catalog,area){
 const events=Array.isArray(catalog?.events)?catalog.events:[],latvian=[],abroad=[];
 for(const event of events)(inLatvianFile(event)?latvian:abroad).push(event);
 return area==='abroad'?{...catalog,events:abroad,area}:{...catalog,events:latvian,area,abroad:abroadSummary(abroad)};
}
