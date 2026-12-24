import 'server-only';
import { PUBLIC_FIELDS, publicEvent } from './catalog.js';
import { LIST_FIELDS, listDescription } from './catalog-wire.js';
import { catalogHeaders } from './server-keys.js';
import { coverSize, coverUrl } from './cover-fit.js';
import { SITE_URL } from './seo.js';
import { CATALOGUE_CDN_PATH, catalogueCopyPlan } from './catalog-cdn.js';

// How the site's server reads the public catalogue (Supabase egress is almost only this).
//
// - The server keeps one copy in memory: the light catalogue (meets_public_catalog_light:
//   the fields lists, the map, listing pages and the sitemap use; description cut,
//   one link per source; about 3.6 MB instead of 8.4 MB; form v2,
//   meets_public_catalog_light_v2, keeps repeated values once per field). Until the
//   database has it, the compact (meets_public_catalog_compact) or the full form is read.
// - Once a minute it asks for the catalogue's build time (a few bytes). When that has
//   changed it asks only for the events that changed since its own copy
//   (meets_public_catalog_light_since) and merges them; the whole catalogue is read
//   only by a new server instance, or when the change list does not reach back to its
//   copy. A new day in Riga only filters the copy again.
// - A page that shows one event in full (the event page, /api/events/[id]) reads that
//   record alone (meets_public_catalog_event, about 2 KB).

function rigaToday(){
 const parts=new Intl.DateTimeFormat('en-CA',{
  timeZone:'Europe/Riga',year:'numeric',month:'2-digit',day:'2-digit'
 }).formatToParts(new Date());
 const value=Object.fromEntries(parts.map(p=>[p.type,p.value]));
 return `${value.year}-${value.month}-${value.day}`;
}

function addMonthsIso(iso,months){
 const [year,month,day]=iso.split('-').map(Number);
 const target=new Date(Date.UTC(year,month-1+months,1,12));
 const lastDay=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0,12)).getUTCDate();
 target.setUTCDate(Math.min(day,lastDay));
 return target.toISOString().slice(0,10);
}

// An event record from Supabase in its public form, with the cover image address and,
// for imported pictures, its size (the card places the picture by it, lib/cover-fit.js).
function toPublic(event){
 const url=coverUrl(process.env.SUPABASE_URL,event.cover_image_path)||null;
 const size=url?coverSize(event):null;
 return publicEvent({...event,cover_image_url:url,cover_width:size?.width??null,cover_height:size?.height??null});
}
// A light record: the public form with the list description (as /api/events sends it).
// `description_more` tells a detail view that the full description has to be read.
function toLightPublic(event){
 const out=toPublic(event);
 const {description,more}=listDescription(event.description);
 out.description=description;
 out.description_more=more;
 return out;
}
const shown=event=>event.status==='published'&&event.map_visible!==false&&Boolean(event.date_from);
const inWindow=(event,today,windowTo)=>event.date_from<=windowTo&&(event.date_to||event.date_from)>=today;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function configured(){
 const {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,SUPABASE_SECRET_KEY}=process.env;
 if(!SUPABASE_URL||!(SUPABASE_SECRET_KEY||SUPABASE_PUBLISHABLE_KEY))throw new Error('Catalogue configuration missing');
}
async function callCatalog(name,timeoutMs,body='{}'){
 const {SUPABASE_URL}=process.env;
 return fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`,{
  method:'POST',
  headers:catalogHeaders(),
  body,
  cache:'no-store',
  signal:AbortSignal.timeout(timeoutMs)
 });
}

function rowObject(fields,row){
 const event={};
 for(let i=0;i<fields.length;i++)if(row[i]!==null&&row[i]!==undefined)event[fields[i]]=row[i];
 return event;
}
// Form v2 (meets_public_catalog_light_v2): a field named in `enc` holds the number of its
// value in that dictionary (1, 2, ...; 0 for null); sources hold [number of the source name,
// url]. Gives the same objects as form v1. Throws when a number has no value.
const copy=value=>value!==null&&typeof value==='object'?structuredClone(value):value;
function rowDecoder(payload){
 const {fields,enc,dicts}=payload;
 if(!Array.isArray(enc)||enc.length!==fields.length||!dicts||typeof dicts!=='object')return null;
 const lists=enc.map(name=>name==null?null:(Array.isArray(dicts[name])?dicts[name]:[]));
 const look=(list,n)=>{
  if(!Number.isInteger(n)||n<1||n>list.length)throw new Error('Invalid catalogue row');
  return copy(list[n-1]);
 };
 return row=>{
  if(!Array.isArray(row))throw new Error('Invalid catalogue row');
  const event={};
  for(let i=0;i<fields.length;i++){
   let cell=row[i];
   if(cell===null||cell===undefined||cell===0&&lists[i])continue;
   const list=lists[i];
   if(list&&fields[i]==='sources'){
    if(!Array.isArray(cell))throw new Error('Invalid catalogue row');
    cell=cell.map(s=>Array.isArray(s)?{url:s[1],source:look(list,s[0])}:s);
   }else if(list)cell=look(list,cell);
   event[fields[i]]=cell;
  }
  return event;
 };
}
// Rows of a v1 or v2 answer turned into objects; null when the answer has neither form.
function rowsOf(payload){
 if(!payload||typeof payload!=='object'||!Array.isArray(payload.fields)||!Array.isArray(payload.rows))return null;
 if(payload.v===1)return payload.rows.map(row=>rowObject(payload.fields,row));
 if(payload.v!==2)return null;
 const decode=rowDecoder(payload);
 if(!decode)return null;
 try{return payload.rows.map(decode);}catch{return null;}
}
// A stored catalogue in row form ({v:1|2, fetchedAt, competitions, fields:[...], rows:[[...]]}:
// the compact or the light form), turned back into {fetchedAt, competitions, fields, events}.
// Null when it is not that form (database not migrated yet, or not built yet).
export function expandCompactCatalog(compact){
 const events=rowsOf(compact);
 if(!events)return null;
 return {fetchedAt:compact.fetchedAt,competitions:compact.competitions,fields:compact.fields,events};
}

// Catalogue order: start date, then id (as meets_private.build_public_catalog orders them).
const compareText=(a,b)=>a<b?-1:a>b?1:0;
export function sortCatalog(events){
 return events.sort((a,b)=>{
  const da=a.date_from??null,db=b.date_from??null;
  if(da!==db){if(da===null)return 1;if(db===null)return -1;return compareText(String(da),String(db));}
  return compareText(String(a.id),String(b.id));
 });
}

// A light copy brought up to date with a change list from meets_public_catalog_light_since.
// Null when the list does not fit the copy (other version or fields): read the whole one then.
export function applyCatalogDelta(source,delta){
 if(source?.mode!=='light'||!delta||typeof delta!=='object'||(delta.v!==1&&delta.v!==2))return null;
 if(!Array.isArray(delta.fields)||!Array.isArray(delta.rows)||!Array.isArray(delta.removed))return null;
 const since=Date.parse(delta.since);
 if(!Number.isFinite(since)||since!==Date.parse(source.fetchedAt)||!Number.isFinite(Date.parse(delta.fetchedAt)))return null;
 if(delta.fields.join('\n')!==source.fields.join('\n'))return null;
 if(!delta.rows.every(Array.isArray))return null;
 const changed=rowsOf(delta);
 if(!changed)return null;
 const byId=new Map(source.events.map(event=>[String(event.id),event]));
 for(const event of changed){
  if(event.id==null)return null;
  byId.set(String(event.id),event);
 }
 for(const id of delta.removed)byId.delete(String(id));
 return {mode:'light',fetchedAt:delta.fetchedAt,fields:source.fields,
  competitions:Array.isArray(delta.competitions)?delta.competitions:source.competitions,
  events:sortCatalog([...byId.values()])};
}

async function readRows(name,mode){
 try{
  const response=await callCatalog(name,20000);
  if(!response.ok)return null;
  const source=expandCompactCatalog(await response.json());
  return source?{mode,form:name,...source}:null;
 }catch(error){
  // A timeout is not retried with a larger form: that would only wait longer.
  if(error?.name==='TimeoutError')throw error;
  return null;
 }
}
// The light catalogue (form v2) as Supabase sends it, for /api/catalogue-light: the text
// is passed on without being parsed. Throws when it cannot be read.
export async function readLightCatalogueText(){
 configured();
 const response=await callCatalog('meets_public_catalog_light_v2',20000);
 if(!response.ok)throw new Error(`Light catalogue upstream status ${response.status}`);
 return response.text();
}

// A new server instance reads the light catalogue through the CDN (/api/catalogue-light,
// lib/catalog-cdn.js) and catches up with the changes since its build time: Supabase then
// sends the version number and the changes, not the whole catalogue, which the CDN reads a
// few times a day instead of once per instance. Only where the site's address is known
// (production, or SITE_INDEX_ORIGIN for measurements). Null when the copy cannot be had or
// brought up to date: the catalogue is then read from Supabase as before.
async function readLightFromCdn(){
 const origin=indexOrigin();
 if(!origin)return null;
 // Both reads at once; the copy is let go when the version cannot be read.
 const stop=new AbortController();
 try{
  const cdn=fetch(origin+CATALOGUE_CDN_PATH,{cache:'no-store',signal:AbortSignal.any([stop.signal,AbortSignal.timeout(15000)])});
  cdn.catch(()=>{});
  const version=await readCatalogVersion();
  const response=await cdn;
  if(!response.ok)return null;
  const rows=expandCompactCatalog(await response.json());
  if(!rows)return null;
  const copy={mode:'light',form:'meets_public_catalog_light_v2',...rows};
  const plan=catalogueCopyPlan(Date.parse(copy.fetchedAt),version);
  if(plan==='same')return copy;
  return plan==='delta'?await readDelta(copy):null;
 }catch{return null;}
 finally{stop.abort();}
}

// The whole catalogue: light, else compact, else full (each form only while the database
// lacks the smaller one). light=false skips the light form (the Excel export needs every field).
async function readSource({light=true}={}){
 configured();
 const source=(light?await readLightFromCdn()||await readRows('meets_public_catalog_light_v2','light')||await readRows('meets_public_catalog_light','light'):null)
  ||await readRows('meets_public_catalog_compact','compact');
 if(source)return source;
 const response=await callCatalog('meets_public_catalog',20000);
 if(!response.ok)throw new Error(`Catalogue upstream status ${response.status}`);
 const data=await response.json();
 return {mode:'full',fetchedAt:data?.fetchedAt,competitions:data?.competitions,events:data?.events};
}

// The catalogue as the pages use it: shown events from today to three months ahead.
function derive(source,today=rigaToday()){
 if(!Array.isArray(source?.events))throw new Error('Invalid catalogue response');
 const windowTo=addMonthsIso(today,3);
 const toEvent=source.mode==='light'?toLightPublic:toPublic;
 // Ended events are not part of the catalogue: findPublicEvent reads one at a time.
 const events=source.events.filter(event=>shown(event)&&inWindow(event,today,windowTo)).map(toEvent);
 const competitions=(Array.isArray(source.competitions)?source.competitions:[])
  .map(c=>({
   competition_key:String(c.competition_key||''),
   name:String(c.name||''),
   season:c.season?String(c.season):null,
   governing_body:c.governing_body?String(c.governing_body):null,
   sport_format:c.sport_format?String(c.sport_format):null,
   competition_type:c.competition_type?String(c.competition_type):null,
   source_url:c.source_url?String(c.source_url):null
  }))
  .filter(c=>c.competition_key&&c.name);
 return {
  events,
  competitions,
  total:events.length,
  fetchedAt:source.fetchedAt,
  window:{from:today,to:windowTo},
  // false: events carry the list fields only; the full record comes from readFullEvent.
  fullRecords:source.mode!=='light'
 };
}

export async function readEvents(){
 return derive(await readSource());
}

// Build time of the stored catalogue (equals its fetchedAt), as milliseconds. A small call.
export async function readCatalogVersion(){
 const {SUPABASE_URL}=process.env;
 const response=await fetch(`${SUPABASE_URL}/rest/v1/rpc/meets_public_catalog_version`,{
  method:'POST',
  headers:catalogHeaders(),
  body:'{}',
  cache:'no-store',
  signal:AbortSignal.timeout(5000)
 });
 if(!response.ok)throw new Error(`Catalogue version upstream status ${response.status}`);
 const version=Date.parse(await response.json());
 if(!Number.isFinite(version))throw new Error('Invalid catalogue version');
 return version;
}

async function readDelta(source){
 if(source?.mode!=='light')return null;
 try{
  const body=JSON.stringify({p_since:source.fetchedAt});
  // The changes in the form the copy was read in (v2 while the database has it).
  let response=source.form==='meets_public_catalog_light'?null:await callCatalog('meets_public_catalog_light_since_v2',10000,body);
  if(!response||response.status===404)response=await callCatalog('meets_public_catalog_light_since',10000,body);
  if(!response.ok)return null;
  const next=applyCatalogDelta(source,await response.json());
  return next?{...next,form:source.form}:null;
 }catch{return null;}
}

// The public catalogue changes a few times an hour, so one server instance shares a
// copy for a minute and then refreshes it in the background while still answering from
// the previous copy (also when Supabase is briefly down). The refresh first asks for the
// build time; when it has changed, it asks for the changes only and reads the whole
// catalogue only when they cannot be had. When the build time cannot be read, it reads
// the whole catalogue as before.
const FRESH_MS=60*1000;
// One copy per server process. Next.js bundles pages, route handlers and the share image
// separately, and each bundle has its own instance of this module: kept on globalThis,
// the copy is read once per process instead of once per bundle.
const STATE=Symbol.for('meets.catalogue');
const state=globalThis[STATE]??={shared:null,refreshing:null,details:null,index:null};
state.pageBytes??=0;
function keep(source,data){state.shared={source,data,at:Date.now()};return data;}
function refreshShared(){
 state.refreshing??=(async()=>{
  const copy=state.shared,today=rigaToday();
  const version=copy?await readCatalogVersion().catch(()=>null):null;
  if(copy&&version!==null&&version===Date.parse(copy.source.fetchedAt))
   return keep(copy.source,copy.data.window?.from===today?copy.data:derive(copy.source,today));
  if(copy&&version!==null){
   const source=await readDelta(copy.source);
   if(source)return keep(source,derive(source,today));
  }
  const source=await readSource();
  return keep(source,derive(source,today));
 })().finally(()=>{state.refreshing=null;});
 return state.refreshing;
}
export async function readEventsCached(){
 const shared=state.shared;
 if(shared&&Date.now()-shared.at<FRESH_MS)return shared.data;
 if(shared){refreshShared().catch(()=>{});return shared.data;}
 return refreshShared();
}
// The copy this server instance already holds, without reading anything. Null when none.
export function peekEventsCached(){return state.shared?.data||null;}

// The full public record of one current event (meets_public_catalog_event). Null when it is
// not in the catalogue; undefined when the database does not have that function yet.
export async function readFullEvent(id){
 const key=String(id||'').toLowerCase();
 if(!UUID.test(key))return null;
 configured();
 const response=await callCatalog('meets_public_catalog_event',8000,JSON.stringify({p_id:key}));
 if(response.status===404)return undefined;
 if(!response.ok)throw new Error(`Event upstream status ${response.status}`);
 const event=await response.json();
 if(!event||typeof event!=='object'||Array.isArray(event)||!shown(event))return null;
 const today=rigaToday();
 return inWindow(event,today,addMonthsIso(today,3))?toPublic(event):null;
}

// The full record of one current event for /api/events/[id]. Null when there is none.
export async function readPublicEvent(id){
 const same=event=>String(event.id).toLowerCase()===String(id).toLowerCase();
 if(state.shared?.data.fullRecords)return state.shared.data.events.find(same)||null;
 const one=await readFullEvent(id);
 if(one!==undefined)return one;
 const data=await readEventsCached();
 return data.events.find(same)||null;
}

// One event that ended in the last six months ("Pasākums ir beidzies"), by its full id
// or the first 8 characters of the id. Null when there is none or Supabase cannot answer.
export async function readEndedEvent(key){
 const {SUPABASE_URL}=process.env;
 try{
  const response=await fetch(`${SUPABASE_URL}/rest/v1/rpc/meets_public_ended_event`,{
   method:'POST',
   headers:catalogHeaders(),
   body:JSON.stringify({p_key:String(key||'')}),
   cache:'no-store',
   signal:AbortSignal.timeout(8000)
  });
  if(!response.ok)return null;
  const event=await response.json();
  return event&&typeof event==='object'&&!Array.isArray(event)&&shown(event)?toPublic(event):null;
 }catch{return null;}
}

// An event page on a server that holds no catalogue copy (a new instance, often under a
// crawler): one read gives the event's full record and the light rows its page lists
// (meets_public_event_page: same municipality on its day, games of its teams), instead of
// the whole light catalogue. Rows are filtered like the catalogue (shown, today to three
// months ahead). {event:null, ended} when there is no such current event (ended: the recently
// ended one or null); undefined when the database does not have the function yet.
export async function readEventPage(parsed){
 if(!parsed||(parsed.kind!=='uuid'&&parsed.kind!=='key'))return null;
 configured();
 const today=rigaToday(),windowTo=addMonthsIso(today,3);
 const response=await callCatalog('meets_public_event_page',8000,JSON.stringify({p_key:parsed.kind==='uuid'?parsed.id:parsed.prefix,p_today:today}));
 if(response.status===404)return undefined;
 if(!response.ok)throw new Error(`Event page upstream status ${response.status}`);
 const text=await response.text();
 state.pageBytes+=text.length;
 const page=JSON.parse(text);
 if(!page||typeof page!=='object'||page.v!==1)return undefined;
 const event=page.event;
 if(!event||typeof event!=='object'||!shown(event)||!inWindow(event,today,windowTo)){
  // Not current: the recently ended event the database found with it (meets_public_ended_event).
  const old=page.ended;
  if(old===undefined)return {event:null};
  return {event:null,ended:old&&typeof old==='object'&&!Array.isArray(old)&&shown(old)?toPublic(old):null};
 }
 if(!Array.isArray(page.fields)||!Array.isArray(page.day)||!Array.isArray(page.teams))return undefined;
 const rows=list=>list.map(row=>rowObject(page.fields,row)).filter(e=>shown(e)&&inWindow(e,today,windowTo)).map(toLightPublic);
 return {event:toPublic(event),day:rows(page.day),teams:rows(page.teams)};
}

// The first light rows of one municipality in catalogue order (meets_public_event_neighbours),
// for an ended event's page. {town, more}; null when they cannot be read.
export async function readEventNeighbours(municipality,limit){
 try{
  const response=await callCatalog('meets_public_event_neighbours',8000,JSON.stringify({p_municipality:municipality??null,p_limit:limit}));
  if(!response.ok)return null;
  const text=await response.text();
  state.pageBytes+=text.length;
  const page=JSON.parse(text);
  if(!page||page.v!==1||!Array.isArray(page.fields)||!Array.isArray(page.town))return null;
  const today=rigaToday(),windowTo=addMonthsIso(today,3);
  return {town:page.town.map(row=>rowObject(page.fields,row)).filter(e=>shown(e)&&inWindow(e,today,windowTo)).map(toLightPublic),more:page.more===true};
 }catch{return null;}
}

// The site's indexable listing pages and its league names (/api/site-index), for an event
// page's links when this server holds no catalogue copy. The route is cached by the CDN,
// so new server instances share it instead of each reading the catalogue. Kept for five
// minutes; null when it cannot be read (the page then reads the catalogue).
const INDEX_MS=5*60*1000;
function indexOrigin(){
 if(process.env.SITE_INDEX_ORIGIN)return process.env.SITE_INDEX_ORIGIN.replace(/\/+$/,'');
 return process.env.VERCEL_ENV==='production'?SITE_URL:'';
}
export async function readSiteIndex(){
 if(state.index&&Date.now()-state.index.at<INDEX_MS)return state.index.value;
 const origin=indexOrigin();
 if(!origin)return null;
 try{
  const response=await fetch(origin+'/api/site-index',{cache:'no-store',signal:AbortSignal.timeout(5000)});
  if(!response.ok)return null;
  const index=await response.json();
  if(index?.v!==1||!Array.isArray(index.listings)||!Array.isArray(index.competitions))return null;
  const value={listings:new Set(index.listings),competitions:new Set(index.competitions),fetchedAt:index.fetchedAt};
  state.index={at:Date.now(),value};
  return value;
 }catch{return null;}
}

// The event for its page. With a catalogue copy in this process: as findPublicEvent. Without
// one: readEventPage, so a new instance does not read the whole catalogue for one page;
// `context` then carries the rows the page lists (lib/event-page-data.js).
// A server that renders many event pages without a copy (a crawler going through the site)
// reads the catalogue once it has read this much for single pages: from then on the copy
// is cheaper. About 1.5 MB: some 120 typical pages, less than half the light catalogue.
// (MEETS_PAGE_BUDGET changes it for measurements: scripts/perf/compare-pages.mjs.)
export const PAGE_BUDGET=Number(process.env.MEETS_PAGE_BUDGET)||1_500_000;
export async function findEventForPage(parsed){
 if(!state.shared&&state.pageBytes<PAGE_BUDGET&&(parsed?.kind==='uuid'||parsed?.kind==='key')){
  const page=await readEventPage(parsed).catch(()=>undefined);
  if(page){
   if(page.event)return {event:page.event,ended:false,context:{day:page.day,teams:page.teams}};
   const old=page.ended!==undefined?page.ended:await readEndedEvent(parsed.kind==='uuid'?parsed.id:parsed.prefix);
   return old?{event:old,ended:true,context:{}}:null;
  }
 }
 return findPublicEvent(parsed);
}

// One event page by its address: the current catalogue first, then a recently ended event.
// param = full id (old links) or "<slug>-<first 8 characters of the id>".
// full=false: the list fields are enough (share image), so no extra read for the record.
// load=false: when this server holds no catalogue yet, a full id is read on its own
// instead of loading the whole catalogue for one picture.
export async function findPublicEvent(parsed,{full=true,load=true}={}){
 if(!parsed||(parsed.kind!=='uuid'&&parsed.kind!=='key'))return null;
 if(!load&&!state.shared&&parsed.kind==='uuid'){
  const one=await readFullEvent(parsed.id).catch(()=>undefined);
  if(one)return {event:one,ended:false};
  if(one===null){
   const old=await readEndedEvent(parsed.id);
   return old?{event:old,ended:true}:null;
  }
 }
 const data=await readEventsCached();
 const match=parsed.kind==='uuid'?e=>String(e.id).toLowerCase()===parsed.id:e=>String(e.id).toLowerCase().startsWith(parsed.prefix);
 const current=data.events.find(match);
 if(current){
  if(!full||data.fullRecords)return {event:current,ended:false};
  // When the record cannot be read the list fields still make a page.
  const one=await readFullEvent(current.id).catch(()=>null);
  return {event:one||current,ended:false};
 }
 const old=await readEndedEvent(parsed.kind==='uuid'?parsed.id:parsed.prefix);
 return old?{event:old,ended:true}:null;
}

// Every public field the list form leaves out, by event id, for the Excel export
// (/api/events?full=1; the browser merges it into the rows it shows). Read from the
// compact catalogue only when asked, and kept while the catalogue's build time is the same.
const DETAIL_KEYS=[...new Set(['id','description','sources',...PUBLIC_FIELDS.filter(key=>!LIST_FIELDS.includes(key))])];
export async function readCatalogDetails(){
 const copy=state.shared?.data;
 if(copy?.fullRecords)return {fetchedAt:copy.fetchedAt,events:copy.events.map(pickDetails)};
 if(state.details&&copy&&state.details.fetchedAt===copy.fetchedAt)return state.details;
 const data=derive(await readSource({light:false}));
 state.details={fetchedAt:data.fetchedAt,events:data.events.map(pickDetails)};
 return state.details;
}
function pickDetails(event){
 return Object.fromEntries(DETAIL_KEYS.map(key=>[key,event[key]??null]));
}
