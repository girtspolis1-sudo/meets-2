import {distanceKm} from './event-calendar.js';
import {municipalityByName} from './lv-municipalities.js';

// Events outside Latvia are a file of their own (/api/events?area=abroad), which the browser
// reads only when the visitor looks there. The Latvian file says where they are:
// abroad: {count, countries:['EE','LT'], cells:[[lat,lon],…]}, a cell being a tenth of a degree
// (about 11 × 6 km) with at least one event, in tenths. Pure; tests in tests/catalog-area.test.js.
export const ABROAD_COUNTRIES=['EE','LT'];
// Half a cell's diagonal: an event may be this far from its cell's middle.
const CELL_KM=7;
// Zoomed out, only the middle of the view counts: all of Latvia always has both neighbours in sight.
const CLOSE_ZOOM=9,MIDDLE_KM=40;

const cellsOf=abroad=>Array.isArray(abroad?.cells)?abroad.cells:[];
export const abroadCountries=abroad=>Array.isArray(abroad?.countries)?abroad.countries:ABROAD_COUNTRIES;
export function abroadWithin(abroad,point,km){
 const lat=Number(point?.lat),lon=Number(point?.lon);
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||!(km>0))return false;
 return cellsOf(abroad).some(([y,x])=>distanceKm({lat,lon},{lat:y/10,lon:x/10})<=km+CELL_KM);
}
// The map's view: {zoom, center:{lat,lon}, south, north, west, east}.
export function viewAbroad(abroad,view){
 if(!view)return false;
 if(!(view.zoom>=CLOSE_ZOOM))return abroadWithin(abroad,view.center,MIDDLE_KM);
 return cellsOf(abroad).some(([y,x])=>y/10>=view.south-.05&&y/10<=view.north+.05&&x/10>=view.west-.05&&x/10<=view.east+.05);
}
// The chosen place: a country, local governments ("Ārpus Latvijas (Igaunija)" is not one) or a
// point with a radius that reaches over the border.
export function placeAbroad(abroad,{country='',municipalities=[],point=null,radiusKm=0}={}){
 if(country&&country!=='LV')return true;
 if(municipalities.some(name=>name&&!municipalityByName(name)))return true;
 return abroadWithin(abroad,point,radiusKm);
}
