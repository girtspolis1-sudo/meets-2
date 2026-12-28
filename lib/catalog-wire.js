import {eventPath} from './seo.js';
// The public catalogue as it travels to the browser.
//
// The map, the list, the table and the personal pages need most event fields,
// but not the long ones (full description, participation terms, internal notes
// about the location) and not the fields only the detail view shows. The list
// payload keeps the list fields, cuts the description, and sends events as rows
// of values under one header instead of repeating every key 2 000 times. That
// makes the response, the JSON.parse on the phone and the copy kept in
// localStorage several times smaller. The full record of one event comes from
// /api/events/[id] (fullEventUrl) when the detail view opens.

export const LIST_FIELDS=[
 'id','title','description','date_from','date_to','time_from','time_to','time_type',
 'event_type','primary_category','status','price_status','price_text','price_min','price_max',
 'venue_name','address_raw','alternative_address','location_precision','municipality','settlement',
 'country_code','latitude','longitude','cover_image_url','cover_width','cover_height',
 'governing_body','competition_key','competition_name','competition_type','competition_stage',
 'sport_format','age_group','sport_level','tags','sources','organization_id','organizer_name','attendance_mode'
];

// The fields of the server's light catalogue (meets_public_catalog_light, built by
// meets_private.light_catalog_fields / light_catalog_rows, latest in
// supabase/migrations/20261214044226_public_catalog_light.sql): the list fields, what
// server pages read from every event (sitemap: updated_at; team games: home_team,
// away_team; youth level: competition_group) and what the public form is made from
// (cover_image_path, map_visible). A field added here needs a migration there.
export const LIGHT_FIELDS=[
 'address_raw','age_group','alternative_address','attendance_mode','away_team',
 'competition_group','competition_key','competition_name','competition_stage','competition_type',
 'country_code','cover_height','cover_image_path','cover_width','date_from','date_to',
 'description','event_type','governing_body','home_team','id','latitude','location_precision',
 'longitude','map_visible','municipality','organization_id','organizer_name',
 'price_max','price_min','price_status','price_text','primary_category','settlement',
 'sources','sport_format','sport_level','status','tags','time_from','time_to',
 'time_type','title','updated_at','venue_name'
];

// Long enough for two lines on a card and the start of the map detail card.
export const LIST_DESCRIPTION_CHARS=280;

export const WIRE_VERSION=2;

function cleanText(value){
 return String(value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
}

// The list description: without tags, at most LIST_DESCRIPTION_CHARS and a word end.
// more=true when the full description is longer. The light server catalogue keeps
// the first 320 cleaned characters (supabase/migrations/20261214044226_public_catalog_light.sql),
// which gives the same result.
export function listDescription(value){
 const description=cleanText(value);
 if(description.length>LIST_DESCRIPTION_CHARS)
  return {description:description.slice(0,LIST_DESCRIPTION_CHARS).replace(/\s+\S*$/,'')+'…',more:true};
 return {description:description||null,more:false};
}

// One event in list form. `description_more` tells the detail view that the
// full description is longer and has to be loaded.
export function listEvent(event){
 const row={};
 for(const key of LIST_FIELDS)row[key]=event[key]??null;
 // The list needs each source once (its name tells the sport, its first link is
 // shown); league imports repeat one site with many long calendar links.
 if(Array.isArray(event.sources)){
  const seen=new Set();
  row.sources=event.sources.filter(s=>{const name=String(s?.source||'');if(seen.has(name))return false;seen.add(name);return true;});
 }
 // A light server record is already in list form: keep its flag.
 if(event.description_more===true){
  row.description=event.description??null;
  row.description_more=true;
  return row;
 }
 const {description,more}=listDescription(event.description);
 row.description=description;
 if(more)row.description_more=true;
 return row;
}

const WIRE_FIELDS=[...LIST_FIELDS,'description_more'];

export function encodeCatalog(catalog){
 const events=Array.isArray(catalog?.events)?catalog.events:[];
 return {
  v:WIRE_VERSION,
  fields:WIRE_FIELDS,
  rows:events.map(event=>{const row=listEvent(event);return WIRE_FIELDS.map(key=>row[key]??null);}),
  competitions:catalog?.competitions||[],
  total:events.length,
  fetchedAt:catalog?.fetchedAt??null,
  window:catalog?.window??null,
  ...(catalog?.part?{part:catalog.part}:{}),
  ...(catalog?.area?{area:catalog.area}:{}),
  ...(catalog?.abroad?{abroad:catalog.abroad}:{})
 };
}

// Accepts the wire form (v2) and, for safety during a deploy, the old object form.
export function decodeCatalog(payload){
 if(!payload||typeof payload!=='object')return null;
 if(Array.isArray(payload.events))return payload;
 if(payload.v!==WIRE_VERSION||!Array.isArray(payload.fields)||!Array.isArray(payload.rows))return null;
 const fields=payload.fields;
 const events=payload.rows.map(values=>{
  const event={};
  for(let i=0;i<fields.length;i++)event[fields[i]]=values[i]??null;
  if(!Array.isArray(event.tags))event.tags=[];
  if(!Array.isArray(event.sources))event.sources=[];
  event.description_more=event.description_more===true;
  return event;
 });
 return {events,competitions:payload.competitions||[],total:payload.total??events.length,fetchedAt:payload.fetchedAt??null,window:payload.window??null,
  ...(payload.part?{part:payload.part}:{}),...(payload.area?{area:payload.area}:{}),...(payload.abroad?{abroad:payload.abroad}:{})};
}

// The Latvian file with the one from abroad (/api/events?area=…, lib/catalog-area.js) as one list in
// the catalogue's order: start date, then id. An event that has just moved from one file to the
// other may be in both copies for a few minutes: it is listed once.
const before=(a,b)=>{
 const da=a.date_from??null,db=b.date_from??null;
 if(da!==db){if(da===null)return false;if(db===null)return true;return String(da)<String(db);}
 return String(a.id)<String(b.id);
};
export function mergeCatalogs(first,second){
 if(!first||!second)return first||null;
 const known=new Set(first.events.map(e=>e.id)),a=first.events,b=second.events.filter(e=>!known.has(e.id)),events=[];
 for(let i=0,j=0;i<a.length||j<b.length;)events.push(j>=b.length||(i<a.length&&before(a[i],b[j]))?a[i++]:b[j++]);
 return {...first,events,total:events.length};
}

// The home page's part of the catalogue (/api/events?window=8): the events on any of
// the coming HOME_WINDOW_DAYS days from `today` (Riga), those already running too.
// Every list and count on the home page reaches at most 7 days (today … today+6),
// so they come out the same as from the whole catalogue; the eighth day covers a
// copy made the day before. part: {days, from, to}, so the browser never keeps it as
// the whole catalogue. Pure; tests in tests/catalog-wire.test.js.
export const HOME_WINDOW_DAYS=8;
const plusDays=(iso,n)=>{const d=new Date(String(iso)+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
export function catalogWindow(catalog,today,days=HOME_WINDOW_DAYS){
 const to=plusDays(today,days-1);
 const events=(Array.isArray(catalog?.events)?catalog.events:[]).filter(e=>{
  const from=String(e?.date_from||''),end=String(e?.date_to||from);
  return Boolean(from)&&end>=today&&from<=to;
 });
 return {...catalog,events,part:{days,from:today,to}};
}

// The catalogue's version for HTTP caching: its build time. Empty when unknown.
export function catalogEtag(catalog,full=false){
 const at=Date.parse(catalog?.fetchedAt||'');
 // The home page's part changes with the day too: its days are in the tag.
 const part=catalog?.part?'w'+catalog.part.days+'-'+String(catalog.part.from).replace(/-/g,''):'';
 const area=catalog?.area?'a'+catalog.area:'';
 return Number.isFinite(at)?'W/"c'+WIRE_VERSION+(full?'f':'')+area+part+'-'+at.toString(36)+'"':'';
}
// Whether an If-None-Match header already names this version.
export function sameEtag(header,etag){
 if(!header||!etag)return false;
 return header.split(',').map(v=>v.trim()).some(v=>v==='*'||v===etag||v.replace(/^W\//,'')===etag.replace(/^W\//,''));
}

export function fullEventUrl(id){return '/api/events/'+encodeURIComponent(id);}

// Calendar entries from the list keep the shortened description and point to
// the event page for the rest, so the download needs no extra request.
export function calendarDescription(event,origin='https://meets.lv'){
 const text=String(event?.description||'');
 if(!event?.description_more||!event?.id)return text;
 return text+'\n\nPilns apraksts: '+origin+eventPath(event);
}
