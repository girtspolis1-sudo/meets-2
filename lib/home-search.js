import {matchesLevel} from './sport-level.js';
import {HOME_CATEGORY_FILTERS} from './home-category-filters.js';
import {matchesHomeCategory} from './event-group.js';
import {DEFAULT_RADIUS,periodRange} from './map-nearby.js';
import {ABROAD_PLACES,QUICK_PLACES,distanceKm} from './event-calendar.js';
import {ALL_COUNTRIES,countryName,countryOfEvent,isCountryChoice,isNovadsChoice,isPointChoice,isWholeCountry,matchesChoice} from './location-choice.js';

// The home page's search bar (design "B · Viena meklēšanas josla", 2026-12-02):
// Kur is the place chosen for the whole site (lib/location-choice.js), Kad and Ko
// are this page's, and "Rādīt" opens the map with all three (the map is the main
// view; the list is a link under the bar). Pure; tests in tests/home-search.test.js.

// "7 dienas" ('') is the map's own default: today and the next 6 days.
export const WHEN_CHOICES=[['','7 dienas'],['today','Šodien'],['tomorrow','Rīt'],['weekend','Brīvdienās']];
export const NEAR_DAYS='7days';
// The towns of each country in the "Kur" panel, in this order.
export const COUNTRY_TOWNS={
 LV:QUICK_PLACES,
 EE:ABROAD_PLACES.filter(place=>place.country==='EE'),
 LT:ABROAD_PLACES.filter(place=>place.country==='LT')
};
export function townChoice(place){
 return {lat:place.lat,lon:place.lon,label:place.label,source:'place',radiusKm:DEFAULT_RADIUS};
}
// The panel's town of a point choice (within 1 km), with its country, or null.
export function townOf(choice){
 if(!isPointChoice(choice))return null;
 for(const [country,list] of Object.entries(COUNTRY_TOWNS)){
  const town=list.find(place=>distanceKm(place,choice)<1);
  if(town)return {...town,country};
 }
 return null;
}

// Nothing chosen: every country. "Visa Latvija" (and a point without a radius): Latvia only.
export function inWhere(event,choice){
 if(!choice)return true;
 if(isWholeCountry(choice))return countryOfEvent(event)==='LV';
 return matchesChoice(event,choice);
}

// The bar's "Kur" text.
export function whereLabel(choice){
 if(!choice)return 'Visas valstis';
 if(isCountryChoice(choice)||isNovadsChoice(choice))return choice.label||choice.municipality;
 if(isWholeCountry(choice))return 'Visa Latvija';
 if(choice.source==='browser')return 'Mana atrašanās vieta';
 const town=townOf(choice);
 return town&&town.country!=='LV'?town.label+', '+countryName(town.country):choice.label||'Izvēlētā vieta';
}
// The country whose name in the panel is the current choice: 'ALL', 'LV', 'EE', 'LT' or ''.
export function chosenCountry(choice){
 if(!choice)return ALL_COUNTRIES;
 if(isCountryChoice(choice))return choice.country;
 return isWholeCountry(choice)?'LV':'';
}

function window_(period,today){return periodRange(period&&WHEN_CHOICES.some(([key])=>key===period)?period:NEAR_DAYS,today);}
function matches(e,today,range,topic){
 if(!e?.id)return false;
 const to=String(e.date_to||e.date_from||'');
 if(to<today)return false;
 if(!(String(e.date_from||'')<=range.to&&to>=range.from))return false;
 if(!matchesLevel(e))return false;
 // As the map: without a theme everything but council meetings (matchesHomeCategory '').
 return matchesHomeCategory(e,topic);
}
// The events "Rādīt" shows on the map: the place, the days (the coming 7 days
// when none are chosen) and the theme; adult sport, as the map shows by default.
export function searchCount(events,today,{choice=null,period='',topic=''}={}){
 const range=window_(period,today);
 let count=0;
 for(const e of Array.isArray(events)?events:[])if(matches(e,today,range,topic)&&inWhere(e,choice))count++;
 return count;
}
// The same count for each country and for all of them, for the panel.
export function countryCounts(events,today,{period='',topic=''}={}){
 const range=window_(period,today),out={ALL:0,LV:0,EE:0,LT:0};
 for(const e of Array.isArray(events)?events:[]){
  if(!matches(e,today,range,topic))continue;
  out.ALL++;
  const code=countryOfEvent(e);
  if(code in out)out[code]++;
 }
 return out;
}

// The address parameters of a search: the place, the days and the theme. The
// browser's own position is never put in an address: the catalogue and the map
// read it from the stored choice.
export function searchParams({choice=null,period='',topic=''}={}){
 const p=new URLSearchParams();
 // Nothing chosen is "Visas valstis" here; the map and the list read Latvia by default, so it is said.
 if(!choice)p.set('country',ALL_COUNTRIES);
 else if(isCountryChoice(choice))p.set('country',choice.country);
 else if(isNovadsChoice(choice))p.set('municipality',choice.municipality);
 else if(choice&&isWholeCountry(choice))p.set('country','LV');
 else if(isPointChoice(choice)&&choice.source!=='browser'){
  p.set('lat',String(Number(Number(choice.lat).toFixed(4))));p.set('lon',String(Number(Number(choice.lon).toFixed(4))));
  p.set('radius',String(choice.radiusKm));
 }
 if(period&&WHEN_CHOICES.some(([key])=>key===period))p.set('period',period);
 if(topic&&Object.hasOwn(HOME_CATEGORY_FILTERS,topic))p.set('category',topic);
 return p;
}
// The list shows the same days as the map: the coming 7 days unless others are chosen.
export function catalogueHref(search){
 const p=searchParams(search);
 if(!p.has('period'))p.set('period',NEAR_DAYS);
 p.set('view','list');
 return '/pasakumi?'+p.toString();
}
export function mapHref(search){
 const query=searchParams(search).toString();
 return '/karte'+(query?'?'+query:'');
}
