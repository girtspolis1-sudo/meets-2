import {DEFAULT_RADIUS,countLabel} from './map-nearby.js';
import {MUNICIPALITIES,municipalityByName} from './lv-municipalities.js';
import {NEAR_PLACES,distanceKm} from './event-calendar.js';

// The visitor's place, one for the whole site: the home page, the catalogue and
// the map read and write the same choice, so a place picked on one tab is the
// place on the others (prompt-mobile-uzlabojumi.md, block A). Pure; the browser
// store is lib/location-store.js. Tests in tests/location-choice.test.js.
//
// A choice is one of:
//  {source:'fallback', ...}                   all of Latvia ("Visa Latvija")
//  {source:'browser'|'place'|…, lat, lon, label, radiusKm}   a point and a radius
//  {source:'novads', municipality, label, lat, lon, radiusKm:0}   one local government
//  {source:'country', country:'EE'|'LT'|'ALL', label, lat, lon, radiusKm:0}   Igaunija,
//      Lietuva or all three countries (Latvija alone is "Visa Latvija", the fallback)
// null means nothing has been chosen yet.

export const LOCATION_CHOICE_KEY='meets_location_choice_v1';
export const LOCATION_RECENT_KEY='meets_location_recent_v1';
export const RECENT_COUNT=3;
// All of Latvia is stored the way the map has always stored it: Rīga as the centre.
export const WHOLE_COUNTRY=Object.freeze({lat:56.9496,lon:24.1052,label:'Rīgas centrs',source:'fallback',radiusKm:0});
const BALTIC={south:53.5,north:60.8,west:16,east:31.5};

// The countries events are read from. The centre is only where the map opens.
export const COUNTRIES=[
 {code:'LV',name:'Latvija',locative:'Latvijā',lat:56.9496,lon:24.1052},
 {code:'EE',name:'Igaunija',locative:'Igaunijā',lat:58.3,lon:25.9},
 {code:'LT',name:'Lietuva',locative:'Lietuvā',lat:55.3,lon:23.9}
];
export const ALL_COUNTRIES='ALL';
export const countryOfEvent=event=>String(event?.country_code||'LV').toUpperCase();
export const countryName=code=>COUNTRIES.find(c=>c.code===code)?.name||'';
// A country as a choice: Latvija is the fallback ("Visa Latvija"), 'ALL' all three.
export function choiceForCountry(code){
 const key=String(code||'').toUpperCase();
 if(key==='LV')return {...WHOLE_COUNTRY};
 if(key===ALL_COUNTRIES)return {source:'country',country:ALL_COUNTRIES,label:'Visas valstis',lat:WHOLE_COUNTRY.lat,lon:WHOLE_COUNTRY.lon,radiusKm:0};
 const c=COUNTRIES.find(x=>x.code===key);
 return c?{source:'country',country:c.code,label:c.name,lat:c.lat,lon:c.lon,radiusKm:0}:null;
}
export const isCountryChoice=choice=>choice?.source==='country';

const finite=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
const inBaltic=(lat,lon)=>lat>=BALTIC.south&&lat<=BALTIC.north&&lon>=BALTIC.west&&lon<=BALTIC.east;
const okRadius=km=>Number.isFinite(km)&&km>=0&&km<=100;

// Diacritics and case do not matter in search: "kekava" finds "Ķekavas novads".
export function plainText(value){
 return String(value||'').toLocaleLowerCase('lv').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
}

// A stored or shared value (object or JSON text) → a choice, or null when unreadable.
// Older stored values have no radius: a point then gets the default 30 km.
export function parseLocationChoice(raw){
 let value=raw;
 if(typeof raw==='string'){try{value=JSON.parse(raw);}catch{return null;}}
 if(!value||typeof value!=='object')return null;
 if(value.source==='fallback')return {...WHOLE_COUNTRY};
 if(value.source==='country')return choiceForCountry(value.country);
 if(value.source==='novads'){
  const name=String(value.municipality||'').trim();
  return name?choiceForMunicipality(name):null;
 }
 const lat=Number(value.lat),lon=Number(value.lon);
 if(!finite(value.lat)||!finite(value.lon)||!inBaltic(lat,lon))return null;
 const radius=Number(value.radiusKm);
 return {
  lat,lon,
  label:String(value.label||'Izvēlētā vieta').slice(0,80),
  source:String(value.source||'place').slice(0,20),
  radiusKm:finite(value.radiusKm)&&okRadius(radius)?radius:DEFAULT_RADIUS
 };
}

export function serializeLocationChoice(choice){
 if(!choice)return null;
 if(choice.source==='novads')return JSON.stringify({source:'novads',municipality:choice.municipality,label:choice.label,lat:choice.lat,lon:choice.lon,radiusKm:0});
 if(choice.source==='country')return JSON.stringify({source:'country',country:choice.country,label:choice.label,lat:choice.lat,lon:choice.lon,radiusKm:0});
 return JSON.stringify({lat:choice.lat,lon:choice.lon,label:choice.label,source:choice.source,radiusKm:choice.radiusKm??0});
}

export const isNovadsChoice=choice=>choice?.source==='novads';
export const isPointChoice=choice=>Boolean(choice)&&choice.source!=='fallback'&&choice.source!=='novads'&&choice.source!=='country'&&finite(choice.lat)&&finite(choice.lon);
// All of Latvia: nothing chosen, "Visa Latvija", or a point with no radius.
export function isWholeCountry(choice){
 if(!choice||choice.source==='fallback')return true;
 if(isNovadsChoice(choice)||isCountryChoice(choice))return false;
 return !(choice.radiusKm>0);
}

// The town a local government is named after, when it is one of the "Kur" towns:
// its centre is a better middle than the local government's own centre point.
function townOf(municipality){
 const m=municipalityByName(municipality);
 return m?NEAR_PLACES.find(place=>place.label===m.short)||null:null;
}
// A local government as a choice. Names the site does not know as a local government
// ("Ārpus Latvijas (Igaunija)", "Vairākas pašvaldības") are kept, without a centre.
export function choiceForMunicipality(name){
 const municipality=String(name||'').trim();
 const m=municipalityByName(municipality),town=townOf(municipality);
 const lat=town?.lat??m?.lat??null,lon=town?.lon??m?.lon??null;
 return {source:'novads',municipality,label:municipality,lat,lon,radiusKm:0};
}
// A radius around a local government's middle: the choice becomes a point named after it.
export function choiceAround(choice,radiusKm){
 if(isNovadsChoice(choice)){
  if(!(radiusKm>0)||!finite(choice.lat))return choiceForMunicipality(choice.municipality);
  const m=municipalityByName(choice.municipality);
  return {lat:choice.lat,lon:choice.lon,label:townOf(choice.municipality)?.label||m?.short||choice.label,source:'place',radiusKm,municipality:choice.municipality};
 }
 if(isPointChoice(choice))return {...choice,radiusKm};
 return choice;
}

// A short key, so the same place is not listed twice among the recent ones.
export function choiceKey(choice){
 if(!choice||choice.source==='fallback')return 'all';
 if(isNovadsChoice(choice))return 'novads:'+choice.municipality;
 if(isCountryChoice(choice))return 'country:'+choice.country;
 if(choice.source==='browser')return 'me';
 return 'point:'+Number(choice.lat).toFixed(3)+','+Number(choice.lon).toFixed(3);
}
// The last places chosen, newest first; the browser's own position is not kept here.
export function pushRecent(list,choice){
 const items=(Array.isArray(list)?list:[]).map(parseLocationChoice).filter(Boolean);
 if(!choice||choice.source==='fallback'||choice.source==='browser')return items.slice(0,RECENT_COUNT);
 const key=choiceKey(choice);
 return [choice,...items.filter(item=>choiceKey(item)!==key&&item.source!=='browser'&&item.source!=='fallback')].slice(0,RECENT_COUNT);
}

// The place button: "Ogre · 30 km", "Mana vieta · 30 km", "Ogres novads", "Visa Latvija".
export function choiceName(choice){
 if(!choice||choice.source==='fallback')return 'Visa Latvija';
 if(isNovadsChoice(choice))return choice.label||choice.municipality;
 if(isCountryChoice(choice))return choice.label;
 return choice.source==='browser'?'Mana vieta':choice.label||'Izvēlētā vieta';
}
export function choiceLabel(choice){
 const name=choiceName(choice);
 return isPointChoice(choice)&&choice.radiusKm>0?name+' · '+choice.radiusKm+' km':isPointChoice(choice)?name+' · visa Latvija':name;
}

// The narrow place button in the catalogue's bar: "Tuvumā 30 km", "Ogre 30 km".
export function choiceShortLabel(choice){
 if(!isPointChoice(choice)||!(choice.radiusKm>0))return choiceName(choice);
 return (choice.source==='browser'?'Tuvumā':choice.label||'Vieta')+' '+choice.radiusKm+' km';
}

// Does an event belong to the chosen place?
export function matchesChoice(event,choice){
 if(!choice||choice.source==='fallback')return true;
 if(isNovadsChoice(choice))return String(event?.municipality||'').trim()===choice.municipality;
 if(isCountryChoice(choice))return choice.country===ALL_COUNTRIES||countryOfEvent(event)===choice.country;
 if(!(choice.radiusKm>0))return true;
 const km=eventDistanceKm(event,choice);
 return km!==null&&km<=choice.radiusKm;
}
// Kilometres from a chosen point to the event, or null (no point chosen, or the event has none).
export function eventDistanceKm(event,choice){
 if(!isPointChoice(choice))return null;
 if(!finite(event?.latitude)||!finite(event?.longitude))return null;
 return distanceKm({lat:Number(choice.lat),lon:Number(choice.lon)},{lat:Number(event.latitude),lon:Number(event.longitude)});
}
// "800 m", "1,2 km", "14 km" (a Latvian decimal comma).
export function formatDistance(km){
 if(!Number.isFinite(km)||km<0)return '';
 if(km<1)return Math.max(100,Math.round(km*10)*100)+' m';
 if(km<10){const one=Math.round(km*10)/10;return (Number.isInteger(one)?String(one):one.toFixed(1).replace('.',','))+' km';}
 return Math.round(km)+' km';
}

// "Ogres novads" → "Ogres novadā", "Rīgas valstspilsēta" → "Rīgas valstspilsētā".
export function locativeOf(name){
 return String(name||'').replace(/ novads$/,' novadā').replace(/ valstspilsēta$/,' valstspilsētā');
}
export const PERIOD_WORDS={today:'šodien',tomorrow:'rīt',weekend:'brīvdienās','7days':'7 dienās','30days':'30 dienās'};
// The result line: "438 pasākumi līdz 30 km no tevis", "32 pasākumi Ogres novadā šonedēļ".
export function resultPhrase(count,choice,period=''){
 const parts=[countLabel(count)];
 if(isNovadsChoice(choice))parts.push(municipalityByName(choice.municipality)?locativeOf(choice.municipality):'· '+choice.label);
 else if(isCountryChoice(choice))parts.push(choice.country===ALL_COUNTRIES?'visās valstīs':COUNTRIES.find(c=>c.code===choice.country)?.locative||choice.label);
 else if(isPointChoice(choice)&&choice.radiusKm>0)parts.push('līdz '+choice.radiusKm+' km '+(choice.source==='browser'?'no tevis':'no: '+choice.label));
 else parts.push('visā Latvijā');
 if(PERIOD_WORDS[period])parts.push(PERIOD_WORDS[period]);
 return parts.join(' ');
}

// The "Kur meklēt" list: every local government once (a city's own name is a
// search word, not a second row), with its number of events, then the names
// events carry that are not a local government ("Citi").
export function placeGroups(events){
 const counts=new Map(),other=new Map();
 for(const e of events||[]){
  const name=String(e?.municipality||'').trim();if(!name)continue;
  if(municipalityByName(name))counts.set(name,(counts.get(name)||0)+1);
  else other.set(name,(other.get(name)||0)+1);
 }
 const row=m=>({name:m.name,short:m.short,kind:m.kind,count:counts.get(m.name)||0});
 const byName=(a,b)=>a.name.localeCompare(b.name,'lv');
 return {
  cities:MUNICIPALITIES.filter(m=>m.kind==='city').map(row).sort(byName),
  novadi:MUNICIPALITIES.filter(m=>m.kind==='novads').map(row).sort(byName),
  other:[...other].map(([name,count])=>({name,short:name,kind:'other',count})).sort(byName)
 };
}

// Search by a local government's name, its town ("Ogre", "Sigulda") or a town or
// parish named on its events ("Carnikava" → Ādažu novads). Each local government once.
export function searchPlaces(query,events=[],groups=placeGroups(events)){
 const q=plainText(query);
 if(q.length<2)return [];
 const rows=[...groups.cities,...groups.novadi,...groups.other];
 const via=new Map();
 for(const e of events||[]){
  const name=String(e?.municipality||'').trim(),area=String(e?.settlement||'').trim();
  if(name&&area&&!via.has(plainText(area)))via.set(plainText(area),{area,name});
 }
 const hits=[];
 for(const row of rows){
  const words=[plainText(row.name),plainText(row.short)];
  const rank=words.some(w=>w.startsWith(q))?0:words.some(w=>w.includes(q))?1:-1;
  if(rank>=0)hits.push({...row,rank});
 }
 for(const [plain,{area,name}] of via){
  if(!plain.startsWith(q)&&!plain.includes(' '+q))continue;
  const row=rows.find(r=>r.name===name);
  if(row&&!hits.some(h=>h.name===name))hits.push({...row,rank:2,via:area});
 }
 return hits.sort((a,b)=>a.rank-b.rank||b.count-a.count||a.name.localeCompare(b.name,'lv')).slice(0,8);
}

// The local governments nearest to one (by their centre points): its neighbours.
export function nearbyMunicipalities(name,count=4){
 const self=municipalityByName(name);
 if(!self)return [];
 return MUNICIPALITIES.filter(m=>m.name!==self.name)
  .map(m=>({m,km:distanceKm({lat:self.lat,lon:self.lon},{lat:m.lat,lon:m.lon})}))
  .sort((a,b)=>a.km-b.km).slice(0,count).map(x=>x.m);
}

// The local government a point is in: the one most events within 8 km carry,
// else the one whose centre is nearest.
export function municipalityAt(point,events=[]){
 if(!finite(point?.lat)||!finite(point?.lon))return null;
 const near=new Map();
 for(const e of events||[]){
  if(!municipalityByName(e?.municipality)||!finite(e?.latitude)||!finite(e?.longitude))continue;
  if(distanceKm(point,{lat:Number(e.latitude),lon:Number(e.longitude)})<=8)near.set(e.municipality,(near.get(e.municipality)||0)+1);
 }
 const best=[...near].sort((a,b)=>b[1]-a[1])[0];
 if(best)return municipalityByName(best[0]);
 return MUNICIPALITIES.map(m=>({m,km:distanceKm(point,{lat:m.lat,lon:m.lon})})).sort((a,b)=>a.km-b.km)[0]?.m||null;
}

// Address parameters that override the stored choice: ?municipality=<one name>, or ?radius with ?lat/?lon.
export function locationFromUrl(params){
 const get=key=>typeof params?.get==='function'?params.get(key):params?.[key];
 const municipality=String(get('municipality')||'').trim();
 if(municipality&&!municipality.includes(','))return choiceForMunicipality(municipality);
 const radius=Number(get('radius'));
 if(finite(get('lat'))&&finite(get('lon'))&&finite(get('radius'))&&okRadius(radius)){
  const choice=parseLocationChoice({lat:get('lat'),lon:get('lon'),label:'Izvēlētā vieta',source:'shared',radiusKm:radius});
  if(choice){
   const town=NEAR_PLACES.find(place=>distanceKm(place,choice)<1);
   return town?{...choice,label:town.label,source:'place'}:choice;
  }
 }
 return null;
}
