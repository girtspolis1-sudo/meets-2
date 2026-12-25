import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {SITES,uniqueItems,sameGame,sameTitle,nearTime,mergeDetail} from "../_shared/city-events.js";
import {paced} from "../_shared/paced.js";

// Events of Daugavpils, Jelgava, Valmiera, Cēsis, Liepāja, Kuldīga, Rēzeknes novads, Olaine, Ventspils, Madona, Alūksne and
// the concert hall "Latvija" from their own websites (see _shared/city-events.js). Weekly cron; body {"site":"jelgava"} reads one site,
// {"site":"liepaja","dryRun":true} only reads and groups the list.
// Events wait in review until their place is known, like the other imports.
// A site with a Crawl-delay is asked one page at a time (delayMs). Its event pages do not all fit into the 150
// seconds of a function: what is left is read by {"site":"jelgava","details":true} (cron
// sync-city-events-jelgava-details), each page once (event_sources.details_checked).
const U=Deno.env.get("SUPABASE_URL")!,K=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H={"apikey":K,"Authorization":"Bearer "+K,"Content-Type":"application/json"};
const UA={"User-Agent":"MEETS/1.0 (+https://meets.lv)"};

async function q(p:string,o:RequestInit={}){
 const r=await fetch(U+"/rest/v1/"+p,{...o,headers:{...H,...(o.headers||{})}});
 const t=await r.text();
 if(!r.ok)throw new Error(r.status+" "+t.slice(0,300));
 return t?JSON.parse(t):null;
}
function rigaToday(){
 return new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Riga",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
}
function addMonthsIso(iso:string,n:number){
 const d=new Date(iso+"T12:00:00Z"),day=d.getUTCDate();
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);
 const max=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
 d.setUTCDate(Math.min(day,max));
 return d.toISOString().slice(0,10);
}
async function inBatches<T>(items:T[],size:number,fn:(x:T)=>Promise<void>){
 for(let i=0;i<items.length;i+=size)await Promise.all(items.slice(i,i+size).map(fn));
}

// Event pages are read while the run is younger than this; writing what is left takes the rest of the time.
const READ_UNTIL=90000;
type Ask=(url:string,init?:RequestInit,timeout?:number)=>Promise<Response>;
function asker(site:any):Ask{
 const turn=paced(site.delayMs||0);
 return (url,init={},timeout=15000)=>turn(()=>fetch(url,{...init,headers:{...UA,...(init.headers||{})},signal:AbortSignal.timeout(timeout)}));
}
async function readSite(site:any,today:string,windowTo:string,ask:Ask){
 const items:any[]=[];
 // Pages known only from an index page (the monthly lists of Alūksne).
 let listed:string[]|null=null;
 if(site.index){
  const r=await ask(site.index,{},30000);
  if(!r.ok)throw new Error(site.domain+" HTTP "+r.status);
  listed=site.indexPages(await r.text());
  if(!listed!.length)throw new Error(site.domain+": no event list on the index page");
 }
 const last=listed?listed.length:site.maxPages;
 for(let n=1;n<=last;n++){
  // A page is a GET address (pages) or a request with its own method and body (request).
  const req=listed?{url:listed[n-1],init:{}}:site.request?site.request(n,today,windowTo):{url:site.pages(n,today,windowTo),init:{}};
  if(!req.url)break;
  const r=await ask(req.url,req.init,30000);
  if(!r.ok){if(n===1)throw new Error(site.domain+" HTTP "+r.status);break;}
  const found=site.parse(site.json?await r.json():await r.text(),today,req.url);
  // allPages: a fixed set of pages (Olaine's months), where an empty month says nothing of the next one.
  if(!found.length){if(site.allPages)continue;break;}
  const before=items.length;
  items.push(...found);
  if(!site.allPages&&uniqueItems(items).length===uniqueItems(items.slice(0,before)).length)break; // the page repeated the previous one
  // Lists run by date: a page that starts after the window ends the reading (and keeps within the CPU limit).
  if(found.every((e:any)=>e.dateFrom>windowTo))break;
 }
 // Pages read every time besides the list (Kuldīga's running exhibitions).
 for(const url of site.extraPages||[]){
  const r=await ask(url,{},30000);
  if(r.ok)items.push(...site.parse(await r.text(),today));
  else console.error("city_extra_page_failed",url,r.status);
 }
 return uniqueItems(items);
}

// Sites whose list has only titles and days (Olaine): each event page is read once a run for the
// hour, place, kind, text and price (site.detail), which then hold for every day of that event.
async function addDetails(site:any,items:any[],ask:Ask){
 const urls=[...new Set(items.map((i:any)=>i.url))].slice(0,site.maxDetails||150);
 const pages=new Map<string,any>();
 await inBatches(urls,site.detailBatch||4,async(url:string)=>{
  try{
   const r=await ask(url);
   if(r.ok)pages.set(url,site.detail(await r.text()));else console.error("city_event_page_failed",url,r.status);
  }catch(e){console.error("city_event_page_failed",url,String(e));}
 });
 return items.map((i:any)=>mergeDetail(i,pages.get(i.url)));
}

// Evenings that end after midnight are listed on two days (Liepāja): the second day is left out when
// its event page confirms the end. A page that could not be read leaves its row out of this run too
// (the next run asks again), so a second day is never added unchecked.
async function dropNightTails(site:any,items:any[],ask:Ask){
 const dropped=new Map<any,string>();
 await inBatches(site.nightTails(items),4,async(item:any)=>{
  let ends:boolean|null=null;
  try{
   const r=await ask(item.url);
   if(r.ok)ends=site.endsAfterMidnight(await r.text(),item.dateFrom);
  }catch(e){console.error("city_event_page_failed",item.url,String(e));}
  if(ends===null)console.error("city_night_hours_unknown",item.url);
  if(ends!==false)dropped.set(item,ends?"after_midnight":"hours_unknown");
 });
 return {kept:items.filter((i:any)=>!dropped.has(i)),tails:[...dropped].map(([i,why]:any)=>[i.dateFrom,i.timeFrom,i.title,i.venue,why])};
}

// The list of a site and the second days left out of it; a grouping site (Liepāja) first learns
// which of its events are already stored as one running item (import key without a date).
async function listSite(site:any,today:string,windowTo:string,ask:Ask){
 let listed=await readSite(site,today,windowTo,ask),tails:any[]=[];
 if(site.nightTails){
  const r=await dropNightTails(site,listed,ask);
  tails=r.tails.filter((t:any)=>t[0]>=today);
  listed=r.kept.filter((e:any)=>e.dateTo>=today);
 }
 if(site.detail)listed=await addDetails(site,listed.filter((e:any)=>e.dateTo>=today&&e.dateFrom<=windowTo),ask);
 if(!site.group)return {listed,tails};
 const prefix=site.domain+":";
 const stored=await q("events?import_key=like."+encodeURIComponent(prefix+"*")+"&date_to=gte."+today+"&select=import_key");
 const running=new Set<string>(stored.map((e:any)=>e.import_key.slice(prefix.length)).filter((k:string)=>!/:\d{4}-\d{2}-\d{2}$/.test(k)));
 return {listed:site.group(listed,running),tails};
}

// A city list that also shows league games (Liepāja, Ventspils): a game the sports imports already
// have, on the same day in the same municipality, with a team word in common and an hour no more
// than three hours apart, is not added a second time.
async function sportsTwin(site:any,item:any,municipality:number|null){
 if(!municipality||!item.timeFrom||item.dateFrom!==item.dateTo)return null;
 const rows=await q("events?date_from=eq."+item.dateFrom+"&event_type=eq.sports_match&status=neq.archived"
  +"&select=id,title,time_from,event_locations!inner(municipality_id)&event_locations.municipality_id=eq."+municipality+"&limit=50");
 return rows.find((r:any)=>sameGame(item.title,r.title,site.homeWords||[])&&nearTime(item.timeFrom,r.time_from))||null;
}
// Two lists of one town (Ventspils and its concert hall): an event the other list already brought, on the
// same day in the same municipality with the same title words, is not added a second time.
async function titleTwin(site:any,item:any,municipality:number|null){
 if(!municipality)return null;
 const rows=await q("events?date_from=eq."+item.dateFrom+"&status=neq.archived&import_key=not.like."+encodeURIComponent(site.domain+":*")
  +"&select=id,title,time_from,event_locations!inner(municipality_id)&event_locations.municipality_id=eq."+municipality+"&limit=100");
 return rows.find((r:any)=>sameTitle(item.title,r.title)&&nearTime(item.timeFrom,r.time_from,60))||null;
}
async function anyTwin(site:any,item:any,municipality:number|null){
 return (site.sportsTwins?await sportsTwin(site,item,municipality):null)||(site.titleTwins?await titleTwin(site,item,municipality):null);
}
async function municipalityId(site:any){
 return (await q("municipalities?name=eq."+encodeURIComponent(site.municipality)+"&select=id"))[0]?.id??null;
}

// {"site":…,"dryRun":true,"raw":true}: also the start of the first page as the site sends it,
// for writing a parser.
async function rawFirstPage(site:any,today:string,windowTo:string){
 const req=site.index?{url:site.index,init:{}}:site.request?site.request(1,today,windowTo):{url:site.pages(1,today,windowTo),init:{}};
 const r=await fetch(req.url,{...req.init,headers:{...UA,...(req.init?.headers||{})},signal:AbortSignal.timeout(30000)});
 return {status:r.status,type:r.headers.get("content-type"),head:(await r.text()).slice(0,3000)};
}

async function previewSite(name:string,today:string,windowTo:string,raw=false){
 const site=(SITES as any)[name];
 if(raw)return {site:name,ok:true,dryRun:true,raw:await rawFirstPage(site,today,windowTo)};
 const {listed,tails}=await listSite(site,today,windowTo,asker(site));
 const events=listed.filter((e:any)=>e.dateTo>=today&&e.dateFrom<=windowTo);
 const twins:any[]=[];
 if(site.sportsTwins||site.titleTwins){
  const municipality=await municipalityId(site);
  await inBatches(events,4,async(item:any)=>{const t=await anyTwin(site,item,municipality);if(t)twins.push([item.dateFrom,item.timeFrom,item.title,t.title]);});
 }
 return {site:name,ok:true,dryRun:true,listed:listed.length,imported:events.length-twins.length,running:events.filter((e:any)=>e.running).length,
  sportsTwins:twins,nightTails:tails,first:events.slice(0,5),list:events.slice(0,150).map((e:any)=>[e.dateFrom+(e.dateTo!==e.dateFrom?"/"+e.dateTo:""),e.timeFrom,e.title,e.address,e.price_status]),runningItems:events.filter((e:any)=>e.running).slice(0,20).map((e:any)=>[e.title,e.dateFrom,e.dateTo,e.timeFrom])};
}

// What the page of an event says: its text and, on some sites, its price; null when it cannot be read.
async function describePage(site:any,url:string,ask:Ask):Promise<{gone?:boolean,description:string,price:any}|null>{
 try{
  const page=await ask(url);
  if(!page.ok){await page.body?.cancel();return page.status===404||page.status===410?{gone:true,description:"",price:null}:null;}
  const got=site.describe(await page.text());
  if(typeof got==="string")return {description:got,price:null};
  return {description:got?.description||"",price:got?.price_status&&got.price_status!=="unknown"?{price_status:got.price_status,price_text:got.price_text}:null};
 }catch(e){console.error("city_event_page_failed",url,String(e));return null;}
}

// The event pages a run of a site with a Crawl-delay had no time for: nearest events first, each page once.
async function syncDetails(name:string,today:string){
 const site=(SITES as any)[name],started=Date.now(),ask=asker(site);
 if(!site.describe||!site.delayMs)return {site:name,ok:false,error:"šai vietnei lapas nolasa parastā ielāde"};
 try{
  const source=(await q("sources?domain=eq."+encodeURIComponent(site.domain)+"&select=id"))[0];
  if(!source)return {site:name,ok:true,pagesRead:0,described:0};
  const rows=await q("events?import_key=like."+encodeURIComponent(site.domain+":*")+"&date_to=gte."+today+"&status=neq.archived&or=(description.is.null,description.eq.)"
   +"&select=id,price_status,event_sources!inner(source_url)&event_sources.source_id=eq."+source.id+"&event_sources.details_checked=is.false&order=date_from&limit=60");
  let pagesRead=0,described=0;
  for(const e of rows){
   if(Date.now()-started>120000-site.delayMs)break;
   const got=await describePage(site,e.event_sources[0].source_url,ask);
   if(!got)continue;
   pagesRead++;
   if(got.description||got.price&&e.price_status==="unknown"){
    await q("events?id=eq."+e.id,{method:"PATCH",body:JSON.stringify({...(got.description?{description:got.description}:{}),...(got.price&&e.price_status==="unknown"?got.price:{})})});
    if(got.description)described++;
   }
   await q("event_sources?event_id=eq."+e.id+"&source_id=eq."+source.id,{method:"PATCH",body:JSON.stringify({details_checked:true})});
  }
  return {site:name,ok:true,waiting:rows.length,pagesRead,described};
 }catch(e){console.error("sync_city_details_failed",name,e);return {site:name,ok:false,error:String(e)};}
}

async function syncSite(name:string,today:string,windowTo:string){
 const site=(SITES as any)[name],started=Date.now(),ask=asker(site);
 const run=await q("import_runs",{method:"POST",headers:{"Prefer":"return=representation"},body:JSON.stringify({
  source_key:"city-"+name+"-"+new Date().toISOString().replace(/[:.]/g,"-"),source_commit:"city-events-v1-3month",
  snapshot_date:today,status:"loading",expected_count:0,imported_count:0})});
 const rid=run[0].id;
 try{
  const {listed,tails}=await listSite(site,today,windowTo,ask);
  const events=listed.filter((e:any)=>e.dateTo>=today&&e.dateFrom<=windowTo);
  await q("import_runs?id=eq."+rid,{method:"PATCH",body:JSON.stringify({expected_count:events.length})});
  const municipality=await municipalityId(site);
  let source=(await q("sources?domain=eq."+encodeURIComponent(site.domain)+"&select=id"))[0];
  if(!source)source=(await q("sources",{method:"POST",headers:{"Prefer":"return=representation"},
   body:JSON.stringify({domain:site.domain,calendar_url:site.calendar,municipality_id:municipality})}))[0];
  let created=0,updated=0,pagesRead=0,twins=0;
  await inBatches(events,4,async(item:any)=>{
   const key=site.domain+":"+(item.importKey??item.key+":"+item.dateFrom);
   const old=await q("events?import_key=eq."+encodeURIComponent(key)+"&select=id,description,event_sources(source_id,details_checked)");
   if(!old.length&&await anyTwin(site,item,municipality)){twins++;return;}
   const kept=String(old[0]?.description||"").trim();
   let description=item.description||"";
   let price:any={price_status:item.price_status,price_text:item.price_text};
   // Sites whose list has no text: a short summary from the event page, read only until the event has one
   // (at most 150 pages a run, to stay within the function's time limit). A page can also give the price
   // (Rēzekne: {description,price_status,price_text}); a list without prices leaves a saved price alone.
   // A site with a Crawl-delay has each page read once, here or by syncDetails.
   let checked=!!old[0]?.event_sources?.some((s:any)=>s.source_id===source.id&&s.details_checked);
   if(!description&&site.describe&&!kept&&pagesRead<150&&(!site.delayMs||(!checked&&Date.now()-started<READ_UNTIL))){
    pagesRead++;
    const got=await describePage(site,item.url,ask);
    if(got){checked=true;description=got.description;if(got.price)price=got.price;}
   }
   const base:any={
    title:item.title.slice(0,300),
    date_from:item.dateFrom,date_to:item.dateTo,time_from:item.timeFrom?item.timeFrom+":00":null,time_to:item.timeTo?item.timeTo+":00":null,
    schedule_type:item.dateFrom===item.dateTo?"single_day":"continuous",
    time_type:item.timeFrom?(item.timeTo?"fixed_interval":"start_only"):"unspecified",
    attendance_mode:"in_person",record_type:"event",primary_category:item.category,
    price_status:price.price_status,price_text:price.price_text,review_status:"needs_review",quality_flags:["location_unverified"],import_run_id:rid
   };
   // A description already saved stays when this run brings none.
   if(description||!kept)base.description=description||null;
   let eid:string;
   if(old.length){eid=old[0].id;await q("events?id=eq."+eid,{method:"PATCH",body:JSON.stringify(base)});updated++;}
   else{eid=(await q("events",{method:"POST",headers:{"Prefer":"return=representation"},body:JSON.stringify({...base,price_status:base.price_status??"unknown",import_key:key,status:"pending_review"})}))[0].id;created++;}
   await q("event_occurrences?on_conflict=event_id,occurrence_key",{method:"POST",headers:{"Prefer":"resolution=merge-duplicates"},
    body:JSON.stringify({event_id:eid,occurrence_key:"source",occurrence_kind:"confirmed_date",date_from:item.dateFrom,date_to:item.dateTo,
     time_from:base.time_from,time_to:base.time_to,time_type:base.time_type,timezone:"Europe/Riga"})});
   const loc:any={venue_name:(item.venue||site.municipality).slice(0,250),address_raw:item.address||item.venue||null,country_code:"LV",
    location_basis:site.domain+" event list",location_source:item.url};
   if(municipality){loc.municipality_id=municipality;loc.source_municipality_id=municipality;}
   const existing=await q("event_locations?event_id=eq."+eid+"&select=event_id,verified_at");
   // A detail site whose event page could not be read this run keeps the place it has.
   if(existing.length){if(!existing[0].verified_at&&(item.venue||!site.detail))await q("event_locations?event_id=eq."+eid,{method:"PATCH",body:JSON.stringify(loc)});}
   else await q("event_locations",{method:"POST",body:JSON.stringify({event_id:eid,...loc,location_precision:"unresolved",
    location_note:"Pasākums no pašvaldības vietnes; kartes punkts jāapstiprina."})});
   await q("rpc/meets_import_publish_if_ready",{method:"POST",body:JSON.stringify({p_event_id:eid})});
   const es=await q("event_sources?event_id=eq."+eid+"&source_id=eq."+source.id+"&select=event_id");
   if(!es.length)await q("event_sources",{method:"POST",body:JSON.stringify({event_id:eid,source_id:source.id,source_url:item.url,retrieved_on:today,details_checked:!!site.delayMs&&checked})});
   else await q("event_sources?event_id=eq."+eid+"&source_id=eq."+source.id,{method:"PATCH",body:JSON.stringify({source_url:item.url,retrieved_on:today,...(site.delayMs&&checked?{details_checked:true}:{})})});
  });
  await q("import_runs?id=eq."+rid,{method:"PATCH",body:JSON.stringify({status:"complete",imported_count:events.length,added_count:created,
   updated_count:updated,skipped_count:listed.length-events.length+twins,completed_at:new Date().toISOString(),error_text:null})});
  return {site:name,ok:true,listed:listed.length,imported:events.length-twins,created,updated,sportsTwins:twins,nightTails:tails.length,pagesRead};
 }catch(e){
  try{await q("import_runs?id=eq."+rid,{method:"PATCH",body:JSON.stringify({status:"failed",completed_at:new Date().toISOString(),error_text:String(e).slice(0,500)})});}catch{}
  console.error("sync_city_events_failed",name,e);
  return {site:name,ok:false,error:String(e)};
 }
}

Deno.serve(async(req)=>{
 const body=await req.json().catch(()=>({}));
 if(body?.details&&!(SITES as any)[body?.site]?.delayMs)return Response.json({ok:false,error:"details: norādi vietni ar pauzi (site)"},{status:400});
 const names=body?.site&&(SITES as any)[body.site]?[body.site]:Object.keys(SITES);
 const today=rigaToday(),windowTo=addMonthsIso(today,3);
 const results=[];
 for(const name of names){
  if(body?.dryRun){
   try{results.push(await previewSite(name,today,windowTo,!!body.raw));}catch(e){results.push({site:name,ok:false,dryRun:true,error:String(e)});}
  }else if(body?.details)results.push(await syncDetails(name,today));
  else results.push(await syncSite(name,today,windowTo));
 }
 return Response.json({ok:results.every(r=>r.ok),results},{status:results.every(r=>r.ok)?200:500});
});
