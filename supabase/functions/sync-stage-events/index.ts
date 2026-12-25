import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {addMonthsIso,fetchText,inBatches,q,rigaToday,wantsDry} from "../_shared/sports-import.ts";
import {HIDE_FLAGS} from "../_shared/fienta.js";
import {paced} from "../_shared/paced.js";
import {ABROAD_SITES} from "../_shared/abroad-events.js";
import {LITHUANIA_SITES} from "../_shared/lithuania-events.js";
import {LITHUANIA_STAGES} from "../_shared/lithuania-stages.js";
import {FAMILY_TAG,STAGE_SITES,aboutShow,brokenMonth,keysOf,placeDiffers,placeOf,planRun,sameLetters,showOf,spelledTitle,twinOf,withHours,withoutHours} from "../_shared/stage-events.js";

// Programmes of theatres, concert halls and concert organisers from their own sites (_shared/stage-events.js), one
// site a call: {"site":"opera"}. Every night (cron sync-stage-events-<site>) the list is read and compared
// with the stored events of that site, and only what is new or changed is written: new events 50 a request,
// at most WRITE_LIMIT a run. The text and the title of a show are read from its page once and then taken
// from its other events. New events wait for their place like the other imports; the hourly jobs find the
// address and publish them. Nothing is touched when the list cannot be read or is empty.
// {"site":…,"dryRun":true} only reads and compares; with "raw":true it returns the list as the site sends it.
const COMMIT="stage-events-v1-3month";
const WRITE_LIMIT=150,PAGE_LIMIT=50,CHUNK=50;
const NOTE={sold:"izpārdots",gone:"vairs nav repertuārā",cancelled:"atcelts",back:"biļetes atkal pieejamas"};
const SITES:Record<string,any>={...STAGE_SITES,...ABROAD_SITES,...LITHUANIA_SITES,...LITHUANIA_STAGES};
const enc=encodeURIComponent;
// Asks one site for a page; with delayMs (its robots.txt) one page at a time, that far apart.
type Ask=(url:string,init?:RequestInit)=>Promise<string>;
function asker(site:any):Ask{
 const turn=paced(site.delayMs||0);
 return (url,init)=>turn(()=>fetchText(url,init));
}
// Pages of shows a run may read: with a pause between them, as many as fit in a minute and a half.
const pageLimit=(site:any)=>site.delayMs?Math.min(PAGE_LIMIT,Math.floor(90000/site.delayMs)):PAGE_LIMIT;
const addDays=(iso:string,n:number)=>new Date(Date.parse(iso+"T12:00:00Z")+n*86400000).toISOString().slice(0,10);
const pause=(ms:number)=>new Promise(done=>setTimeout(done,ms));
const upsert=(path:string,rows:unknown[],resolution="merge-duplicates",back="return=minimal")=>rows.length
 ?q(path,{method:"POST",headers:{"Prefer":"resolution="+resolution+","+back},body:JSON.stringify(rows)}):Promise.resolve([]);

// The calendar of the National Theatre answers only a request like its own page makes. Its parser is still
// to be written, so it can only be asked for with "raw".
const FORM={"Content-Type":"application/x-www-form-urlencoded; charset=UTF-8","X-Requested-With":"XMLHttpRequest"};
const RAW_ONLY:Record<string,(today:string)=>{url:string,init:RequestInit}>={
 nacionalais:(today)=>({url:"https://teatris.lv/wp-admin/admin-ajax.php",init:{method:"POST",headers:FORM,
  body:new URLSearchParams({action:"calendar_ajax",y:today.slice(0,4),m:String(Number(today.slice(5,7))),premiere:"false",place:""}).toString()}})
};

async function listRequests(site:any,today:string,windowTo:string,ask:Ask):Promise<{url:string,init?:RequestInit,month?:string,extra?:unknown}[]>{
 const requests=site.requests(today,windowTo,site.start?await ask(site.start):null);
 if(!requests.length)throw new Error(site.domain+": saraksta pieprasījums lapā nav atrasts");
 return requests;
}
async function readList(site:any,today:string,windowTo:string,ask:Ask){
 const items:any[]=[],emptyMonths:string[]=[],requests=await listRequests(site,today,windowTo,ask);
 for(let n=0;n<requests.length&&n<12;n++){
  if(n)await pause(500);
  const r=requests[n],body=await ask(r.url,r.init),found=site.parse(body,today,r.url,r.extra);
  if(!found.length&&r.month)emptyMonths.push(r.month);
  items.push(...found);
  // A list in pages names the next one; it is read only from the same site.
  const next=site.next?.(body,r.url,windowTo,today);
  if(next&&new URL(next).host===new URL(r.url).host)requests.push({url:next});
 }
 if(!items.length)throw new Error(site.domain+": sarakstā nav neviena ieraksta");
 return {items:site.detail?await readDetails(site,items,today,windowTo,ask):items,emptyMonths};
}
// A list without the hours: the page of every event of the window is read each night. One that does not
// answer leaves its event as it is (unread) until the next run.
async function readDetails(site:any,items:any[],today:string,windowTo:string,ask:Ask){
 const near=items.filter(i=>i.dateTo>=today&&i.dateFrom<=windowTo),out:any[]=[];
 for(let n=0;n<near.length;n+=3){
  if(n)await pause(400);
  out.push(...await Promise.all(near.slice(n,n+3).map(async(i:any)=>{
   try{return site.detail(i,await ask(i.url))??{...i,unread:true};}
   catch(e){console.error("stage_event_page_failed",i.url,String(e));return {...i,unread:true};}
  })));
 }
 return out;
}

const SELECT="id,import_key,status,title,description,date_from,date_to,time_from,time_to,time_text_raw,primary_category,primary_category_raw,"
 +"price_status,price_text,quality_flags,event_locations(venue_name,address_raw,verified_at,location_source)";
const storedEvents=(prefix:string,today:string)=>q("events?import_key=like."+enc(prefix+":*")+"&date_to=gte."+today+"&select="+SELECT+"&order=date_from&limit=1000");

// Events of other sources on the days of the new ones, in the same municipalities or the same country abroad.
async function otherEvents(prefix:string,items:any[],townOf:(i:any)=>number|null,country?:string){
 const dates=[...new Set(items.map(i=>i.dateFrom))].sort(),towns=[...new Set(items.map(townOf).filter(Boolean))],out:any[]=[];
 for(let n=0;(country||towns.length)&&n<dates.length;n+=10){
  // Those that begin on one of the days, and those of a few days that began a little earlier.
  const days=dates.slice(n,n+10),early=addDays(days[0],-14);
  const rows=await q("events?or=(date_from.in.("+days.join(",")+"),and(date_from.gte."+early+",date_from.lt."+days[days.length-1]+",date_to.gte."+days[0]+",schedule_type.neq.single_day))"
   +"&status=neq.archived&import_key=not.like."+enc(prefix+":*")+"&select=id,title,date_from,date_to,time_from,time_text_raw,event_locations!inner(venue_name)&event_locations."
   +(country?"country_code=eq."+country:"municipality_id=in.("+towns.join(",")+")")+"&limit=1000");
  out.push(...rows.map((r:any)=>({...r,venue_name:placeOf(r)?.venue_name||null})));
 }
 return out;
}

// The title and the text of each show: as an event of the same show has them (one without a text asks its
// page again), or from its page, at most `limit` pages. A show whose page did not answer is left out (null)
// and waits for the next run; one whose page does not exist keeps what the list says.
async function readShows(site:any,items:any[],stored:any[],limit:number,ask:Ask){
 const known=new Map<string,any>(),keys=keysOf(site);
 for(const s of stored){
  const show=showOf(s.import_key,keys),text=withoutHours(s.description)||null;
  if(!known.has(show)||(!known.get(show).description&&text))known.set(show,{title:s.title,description:text});
 }
 const of=(i:any)=>{const k=known.get(showOf(keys+":"+i.key,keys));return k?.description&&sameLetters(k.title,i.title)?k:null;};
 const own=(i:any,html:string|null)=>({title:html&&site.spelled?spelledTitle(i.title,html):i.title,description:aboutShow(site,i,html),price:html&&site.price?site.price(html):null});
 const pages=[...new Map(items.filter(i=>i.page&&!of(i)).map(i=>[i.url,i])).values()].slice(0,limit),read=new Map<string,any>();
 for(let n=0;n<pages.length;n+=3){
  if(n)await pause(400);
  await Promise.all(pages.slice(n,n+3).map(async(i:any)=>{
   try{read.set(i.url,own(i,await ask(i.url)));}
   catch(e){
    if(/HTTP (?:404|410) /.test(String(e)))read.set(i.url,own(i,null));
    else console.error("stage_show_page_failed",i.url,String(e));
   }
  }));
 }
 return {pages:read.size,showOfItem:(i:any)=>of(i)||(i.page?read.get(i.url)||null:own(i,null))};
}

const hour=(t:string|null)=>t?t+":00":null;
const when=(i:any)=>({date_from:i.dateFrom,date_to:i.dateTo,time_from:hour(i.timeFrom),time_to:hour(i.timeTo),
 time_type:i.timeFrom?(i.timeTo?"fixed_interval":"start_only"):"unspecified"});
const schedule=(i:any)=>({...when(i),time_text_raw:i.timeText,schedule_type:i.dateFrom===i.dateTo?"single_day":"continuous"});
const price=(i:any)=>({price_status:i.price_status,price_text:i.price_text,price_min:i.price_min,price_max:i.price_max});
const occurrence=(id:string,i:any)=>({event_id:id,occurrence_key:"source",occurrence_kind:"confirmed_date",timezone:"Europe/Riga",...when(i)});

async function run(name:string,site:any,today:string,windowTo:string,dry:boolean){
 let rid:string|null=null;
 const keys=keysOf(site),ask=asker(site);
 try{
  if(!dry)rid=(await q("import_runs",{method:"POST",headers:{"Prefer":"return=representation"},body:JSON.stringify({
   source_key:"stage-"+name+"-"+new Date().toISOString().replace(/[:.]/g,"-"),source_commit:COMMIT,snapshot_date:today,
   status:"loading",expected_count:0,imported_count:0})}))[0].id;
  const {items,emptyMonths}=await readList(site,today,windowTo,ask),stored=await storedEvents(keys,today);
  const broken=brokenMonth(emptyMonths,stored,today);
  if(broken)throw new Error(site.domain+": "+broken+" saraksts ir tukšs, bet šī mēneša pasākumi ir saglabāti");
  const plan:any=planRun(items,stored,{domain:keys,today,windowTo,partial:site.partial});
  const byKey=new Map<string,any>(stored.map((s:any)=>[s.import_key,s])),storedOf=(i:any)=>byKey.get(keys+":"+i.key);
  const names=[...new Set([site.municipality,...items.map(i=>i.municipality)].filter(Boolean))];
  const ids=new Map<string,number>(!names.length?[]:(await q("municipalities?name=in.("+names.map(n=>enc('"'+n+'"')).join(",")+")&select=id,name")).map((m:any)=>[m.name,m.id]));
  // A town that is not on the parser's list may be abroad: its municipality is left to the review.
  const townOf=(i:any)=>i.elsewhere||site.country?null:ids.get(i.municipality||site.municipality)??null;
  const others=await otherEvents(keys,plan.create,townOf,site.country);
  const twins=plan.create.map((i:any)=>[i,twinOf(i,others)]).filter((t:any)=>t[1]),twin=new Set(twins.map((t:any)=>t[0]));
  const fresh=plan.create.filter((i:any)=>!twin.has(i)),changed=[...plan.restore,...plan.update];
  const counts={listed:plan.listed,new:fresh.length,changed:plan.update.length,back:plan.restore.length,unchanged:plan.unchanged.length,kept:plan.kept.length,unread:plan.unread.length,
   sold_out:plan.listedSoldOut,cancelled:plan.listedCancelled,other_source:twins.length,to_hide:plan.soldOut.length+plan.cancelled.length+plan.gone.length,not_listed_untrusted:plan.goneUntrusted};
  const line=(i:any)=>[i.dateFrom+(i.dateTo!==i.dateFrom?"/"+i.dateTo:""),i.times.join(" ")||null,i.timeTo,i.title,i.venue,i.category,i.price_text||i.price_status];
  if(dry){
   const shown=fresh.slice(0,5),shows=await readShows(site,shown,stored,5,ask);
   return {site:name,ok:true,dryRun:true,window:[today,windowTo],...counts,twins:twins.map(([i,o]:any)=>[line(i),o.title,o.time_from]),
    sample:shown.map((i:any)=>{const s=shows.showOfItem(i);return {...i,...(s?.price||{}),title:s?.title??i.title,description:withHours(i,s?.description)};}),list:fresh.map(line)};
  }

  const now=new Date().toISOString(),source=(await q("sources?domain=eq."+enc(site.domain)+"&select=id,map_visible"))[0]
   ??(await q("sources",{method:"POST",headers:{"Prefer":"return=representation"},body:JSON.stringify({domain:site.domain,calendar_url:site.calendar})}))[0];
  const family=(await q("categories?name=eq."+enc(FAMILY_TAG)+"&select=id"))[0]?.id;
  await q("import_runs?id=eq."+rid,{method:"PATCH",body:JSON.stringify({expected_count:plan.listed})});
  const retitled=changed.filter((i:any)=>!sameLetters(storedOf(i).title,i.title));
  const shows=await readShows(site,[...retitled,...fresh],stored,pageLimit(site),ask);
  const place=(i:any)=>({venue_name:(i.venue||site.domain).slice(0,250),address_raw:i.address,country_code:i.elsewhere?null:site.country||"LV",municipality_id:townOf(i),
   source_municipality_id:townOf(i),location_basis:site.domain+(site.country?" kalendārs":" repertuārs"),location_source:i.url});
  const link=(id:string,i:any)=>({event_id:id,source_id:source.id,source_url:i.url,retrieved_on:today,details_checked:true});

  // Changed events and those with tickets again.
  await inBatches(changed,4,async(i:any)=>{
   const s=storedOf(i),back=s.status==="archived",title=sameLetters(s.title,i.title)?s.title:(shows.showOfItem(i)?.title??i.title);
   await q("events?id=eq."+s.id,{method:"PATCH",body:JSON.stringify({title:title.slice(0,300),description:withHours(i,withoutHours(s.description)),...schedule(i),
    ...(i.price_status==="unknown"?{}:price(i)),...(i.category===null?{}:{primary_category:i.category}),import_run_id:rid,updated_at:now,
    ...(back?{status:"pending_review",review_status:"needs_review",quality_flags:(s.quality_flags||[]).filter((f:string)=>!HIDE_FLAGS.includes(f)),
     last_change_summary:site.domain+": "+NOTE.back}:{})})});
   await upsert("event_occurrences?on_conflict=event_id,occurrence_key",[occurrence(s.id,i)]);
   if(placeDiffers(i,s)){
    // A verified place is never changed; an admin place mapping keeps its link.
    const loc:any=place(i),had=placeOf(s);
    if(String(had?.location_source||"").startsWith("admin mapping:"))delete loc.location_source;
    if(had)await q("event_locations?event_id=eq."+s.id,{method:"PATCH",body:JSON.stringify(loc)});
    else await upsert("event_locations?on_conflict=event_id",[{event_id:s.id,...loc,location_precision:"unresolved"}]);
    // A source hidden in the admin panel publishes nothing.
    if(source.map_visible!==false)await q("rpc/meets_import_publish_if_ready",{method:"POST",body:JSON.stringify({p_event_id:s.id})});
   }
   await upsert("event_sources?on_conflict=event_id,source_url",[link(s.id,i)]);
  });

  // New events, nearest first, 50 a request. An event another run has just added is left alone.
  const ready=fresh.map((i:any)=>({i,show:shows.showOfItem(i)})).filter((x:any)=>x.show).slice(0,Math.max(0,WRITE_LIMIT-changed.length));
  let created=0;
  for(let n=0;n<ready.length;n+=CHUNK){
   const part=ready.slice(n,n+CHUNK),item=new Map<string,any>(part.map((x:any)=>[keys+":"+x.i.key,x.i]));
   const added=await upsert("events?on_conflict=import_key&select=id,import_key",part.map(({i,show}:any)=>({import_key:keys+":"+i.key,
    title:show.title.slice(0,300),description:withHours(i,show.description),...schedule(i),...price(show.price||i),primary_category:i.category,attendance_mode:"in_person",
    record_type:"event",status:"pending_review",review_status:"needs_review",quality_flags:["location_unverified"],import_run_id:rid})),"ignore-duplicates","return=representation");
   const rows=added.map((e:any)=>[e.id,item.get(e.import_key)]);
   await upsert("event_occurrences?on_conflict=event_id,occurrence_key",rows.map(([id,i]:any)=>occurrence(id,i)));
   await upsert("event_sources?on_conflict=event_id,source_url",rows.map(([id,i]:any)=>link(id,i)));
   if(family)await upsert("event_categories?on_conflict=event_id,category_id",rows.filter(([,i]:any)=>i.tags.includes(FAMILY_TAG)).map(([id]:any)=>({event_id:id,category_id:family})),"ignore-duplicates");
   // The place last: with a known address it gives the event its point at once.
   await upsert("event_locations?on_conflict=event_id",rows.map(([id,i]:any)=>({event_id:id,...place(i),location_precision:"unresolved",
    location_note:site.country?"Pasākums no ārzemju kalendāra; kartes punkts jāapstiprina.":"Pasākums no teātra vai koncertu rīkotāja vietnes; kartes punkts jāapstiprina."})));
   created+=added.length;
  }

  // Sold out, cancelled or gone from the list: hidden, not deleted.
  const hide=(list:any[],flag:string|null,note:string)=>inBatches(list,4,async(s:any)=>{
   await q("events?id=eq."+s.id,{method:"PATCH",body:JSON.stringify({status:flag?"archived":"cancelled",last_change_summary:site.domain+": "+note,updated_at:now,
    ...(flag?{quality_flags:[...new Set([...(s.quality_flags||[]),flag])]}:{})})});
  });
  await hide(plan.soldOut,"sold_out",NOTE.sold);
  await hide(plan.gone,"source_missing",NOTE.gone);
  await hide(plan.cancelled,null,NOTE.cancelled);

  const deferred=fresh.length-created,hidden=plan.soldOut.length+plan.gone.length+plan.cancelled.length;
  await q("import_runs?id=eq."+rid,{method:"PATCH",body:JSON.stringify({status:"complete",imported_count:created+changed.length,added_count:created,
   updated_count:changed.length+hidden,skipped_count:plan.listedSoldOut+plan.listedCancelled+twins.length+plan.kept.length+plan.unread.length+deferred,completed_at:new Date().toISOString(),error_text:null})});
  return {site:name,ok:true,...counts,created,updated:changed.length,hidden,deferred,pagesRead:shows.pages};
 }catch(e){
  const error=String(e).replace(/^Error: /,"").slice(0,500);
  console.error("sync_stage_events_failed",name,error);
  if(rid)try{await q("import_runs?id=eq."+rid,{method:"PATCH",body:JSON.stringify({status:"failed",completed_at:new Date().toISOString(),error_text:error})});}catch{}
  return {site:name,ok:false,dryRun:dry,error};
 }
}

Deno.serve(async(req)=>{
 const body=await req.json().catch(()=>({})),dry=wantsDry(req)||body?.dryRun===true;
 const name=String(body?.site||""),site=Object.hasOwn(SITES,name)?SITES[name]:null;
 const today=rigaToday(),windowTo=addMonthsIso(today,3);
 if(dry&&body?.raw===true&&(site||Object.hasOwn(RAW_ONLY,name))){
  try{
   const r=site?(await listRequests(site,today,windowTo,asker(site)))[0]:RAW_ONLY[name](today),text=await fetchText(r.url,r.init),from=Math.max(0,Number(body?.from)||0);
   return Response.json({site:name,ok:true,dryRun:true,length:text.length,raw:text.slice(from,from+20000)});
  }catch(e){return Response.json({site:name,ok:false,dryRun:true,error:String(e)},{status:500});}
 }
 if(!site)return Response.json({ok:false,error:"Norādi vietni (site): "+Object.keys(SITES).join(", ")},{status:400});
 const result=await run(name,site,today,windowTo,dry);
 return Response.json(result,{status:result.ok?200:500});
});
