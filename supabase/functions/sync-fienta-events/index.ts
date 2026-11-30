import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {addMonthsIso,inBatches,q,rigaToday,wantsDry} from "../_shared/sports-import.ts";
import {HIDE_FLAGS,MAX_PAGES,classify,hiddenByImport,missingEvents,needsWrite,pageIsPastWindow,pageUrl,
 possibleDuplicate,sampleOf} from "../_shared/fienta.js";

// Events in Latvia from the Fienta public API (claude/prompt_fienta_imports.md). The feed
// is the 'fienta' row of meets_private.calendar_feeds (Admin → Avoti). Every night: read
// the pages of the 3-month window, map them (_shared/fienta.js), then write only new or
// changed events (at most 200 a run). Events wait in review like other imports; while the
// source fienta.com is hidden (map_visible=false) nothing is published. A dry run
// (?dry=1 or {"dryRun":true}) reads and maps but writes nothing; an inactive feed only
// answers dry runs. Organiser phone numbers and e-mails are never read or stored.
const COMMIT="fienta-v1-3month";
const WRITE_LIMIT=200;
const rpc=(name:string,body:unknown)=>q("rpc/"+name,{method:"POST",body:JSON.stringify(body)});
const NOTE={
 sold:"Fienta: izpārdots vai biļešu tirdzniecība beigusies",gone:"Fienta: pasākums vairs nav publiskajā sarakstā",
 back:"Fienta: pasākums atkal pieejams",cancelled:"Fienta: pasākums atcelts"
};

async function readPage(page:number){
 for(let attempt=0;;attempt++){
  try{
   const r=await fetch(pageUrl(page),{headers:{"User-Agent":"MEETS/1.0 (+https://meets.lv)","Accept":"application/json"},
    signal:AbortSignal.timeout(30000)});
   if(!r.ok)throw new Error("Fienta HTTP "+r.status+" (lapa "+page+")");
   const json=await r.json();
   if(!Array.isArray(json?.events))throw new Error("Fienta atbildē nav pasākumu saraksta (lapa "+page+")");
   return json;
  }catch(e){if(attempt>=1)throw e;await new Promise(r=>setTimeout(r,1500));}
 }
}

// Every page up to the end of the window (the list is sorted by start).
async function readAll(windowTo:string){
 const events:any[]=[];let page=1,lastPage=1,total=0;
 for(;page<=MAX_PAGES;page++){
  const json=await readPage(page);
  events.push(...json.events);
  lastPage=Number(json?.pagination?.last_page)||page;
  total=Number(json?.pagination?.items)||events.length;
  if(page>=lastPage||pageIsPastWindow(json.events,windowTo))break;
 }
 return {events,pages:Math.min(page,MAX_PAGES),lastPage,total};
}

const SELECT="id,import_key,status,title,description,date_from,date_to,time_from,time_to,time_text_raw,date_text_raw,"
 +"attendance_mode,price_text,primary_category,primary_category_raw,quality_flags,last_change_summary,"
 +"event_locations(venue_name,address_raw,verified_at,location_source)";

async function storedEvents(feedId:number,today:string){
 const rows=await q("events?import_key=like."+encodeURIComponent("fienta:"+feedId+":*")
  +"&or=(date_to.gte."+today+",and(date_to.is.null,date_from.gte."+today+"))&select="+SELECT);
 return new Map<string,any>((rows||[]).map((r:any)=>[r.import_key,r]));
}

// Events of other sources on the days of new items, for the duplicate check.
async function otherEvents(dates:string[]){
 const out:any[]=[];
 for(let i=0;i<dates.length;i+=8){
  const part=dates.slice(i,i+8);
  const rows=await q("events?date_from=in.("+part.join(",")+")&status=neq.archived&import_key=not.like."
   +encodeURIComponent("fienta:*")+"&select=id,title,date_from,event_locations(venue_name)");
  for(const r of rows||[]){
   const loc=Array.isArray(r.event_locations)?r.event_locations[0]:r.event_locations;
   out.push({id:r.id,title:r.title,date_from:r.date_from,venue_name:loc?.venue_name||null});
  }
 }
 return out;
}

const withoutHide=(flags:string[])=>(flags||[]).filter(f=>!HIDE_FLAGS.includes(f));
const toTime=(t:string|null)=>t?t+":00":null;

async function writeItem(item:any,ctx:any){
 const stored=ctx.stored.get(item.key);
 if(stored&&["archived","cancelled"].includes(stored.status)&&!hiddenByImport(stored))return "protected";
 const base:any={
  title:item.title,description:item.description||"",
  date_from:item.dateFrom,date_to:item.dateTo,time_from:toTime(item.timeFrom),time_to:toTime(item.timeTo),
  schedule_type:item.dateFrom===item.dateTo?"single_day":"continuous",
  time_type:item.timeFrom?(item.timeTo?"fixed_interval":"start_only"):"unspecified",
  attendance_mode:item.attendance,price_status:item.price_status,price_text:item.price_text,
  price_min:item.price_min,price_max:item.price_max,currency:item.currency,
  date_text_raw:item.dateText,time_text_raw:item.timeText,import_run_id:ctx.rid,
  primary_category:item.category
 };
 if(!item.category)base.primary_category_raw=item.categoryRaw;
 let eid:string,result:string;
 if(stored){
  eid=stored.id;
  const patch:any={...base,updated_at:new Date().toISOString()};
  if(hiddenByImport(stored)){
   Object.assign(patch,{status:"pending_review",review_status:"needs_review",quality_flags:withoutHide(stored.quality_flags),
    last_change_summary:NOTE.back});
   result="restored";
  }else result="updated";
  await q("events?id=eq."+eid,{method:"PATCH",body:JSON.stringify(patch)});
 }else{
  const dup=possibleDuplicate(item,ctx.others);
  const flags=["fienta","location_unverified",...(dup?["possible_duplicate"]:[])];
  eid=(await q("events",{method:"POST",headers:{"Prefer":"return=representation"},body:JSON.stringify({...base,
   import_key:item.key,status:"pending_review",review_status:"needs_review",record_type:"event",quality_flags:flags})}))[0].id;
  result=dup?"created_duplicate":"created";
 }
 await q("event_occurrences?on_conflict=event_id,occurrence_key",{method:"POST",headers:{"Prefer":"resolution=merge-duplicates"},
  body:JSON.stringify({event_id:eid,occurrence_key:"source",occurrence_kind:"confirmed_date",date_from:item.dateFrom,date_to:item.dateTo,
   time_from:base.time_from,time_to:base.time_to,time_type:base.time_type,timezone:"Europe/Riga"})});
 const loc:any={venue_name:(item.venueName||"Fienta").slice(0,250),address_raw:item.addressRaw,
  location_basis:"Fienta: "+(item.venueName||"vieta nav norādīta"),location_source:item.url};
 const old=stored?(Array.isArray(stored.event_locations)?stored.event_locations[0]:stored.event_locations):null;
 if(old){
  // A verified place is never changed; an admin place mapping keeps its link.
  if(!old.verified_at&&(old.venue_name!==loc.venue_name||(old.address_raw||null)!==(loc.address_raw||null))){
   if(String(old.location_source||"").startsWith("admin mapping:"))delete loc.location_source;
   await q("event_locations?event_id=eq."+eid,{method:"PATCH",body:JSON.stringify(loc)});
  }
 }else{
  const exists=stored?await q("event_locations?event_id=eq."+eid+"&select=event_id"):[];
  if(!exists.length)await q("event_locations",{method:"POST",body:JSON.stringify({event_id:eid,...loc,country_code:"LV",
   location_precision:"unresolved",location_note:item.attendance==="online"
    ?"Tiešsaistes pasākums no Fienta."
    :"Pasākums no Fienta; kartes punkts jāapstiprina adminā."})});
 }
 await rpc("meets_feed_event_source",{p_event_id:eid,p_source_id:ctx.sourceId,p_url:item.url||"https://fienta.com",p_channel:"fienta",p_day:ctx.today});
 // While fienta.com is hidden nothing is published (the owner's review week).
 if(ctx.visible)await rpc("meets_import_publish_if_ready",{p_event_id:eid});
 return result;
}

async function patchMany(ids:string[],body:(id:string)=>any){
 for(const id of ids)await q("events?id=eq."+id,{method:"PATCH",body:JSON.stringify(body(id))});
}

Deno.serve(async(req)=>{
 let rid:string|null=null,feed:any=null;
 const body=await req.json().catch(()=>({}));
 const dry=wantsDry(req)||body?.dryRun===true;
 try{
  feed=await rpc("meets_fienta_feed",{});
  if(!feed?.id)throw new Error("Fienta plūsma nav atrasta (meets_private.calendar_feeds)");
  if(!dry&&!feed.active)return Response.json({ok:false,error:"Fienta plūsma ir izslēgta: atļauta tikai sausā palaišana (?dry=1)."},{status:409});
  const today=rigaToday(),windowTo=addMonthsIso(today,3);
  const read=await readAll(windowTo);
  const r=classify(read.events,{feedId:feed.id,today,windowTo});
  const stored=await storedEvents(feed.id,today);
  const fresh=r.items.filter(i=>!stored.has(i.key));
  const others=await otherEvents([...new Set(fresh.map(i=>i.dateFrom))]);
  const changed=r.items.filter(i=>needsWrite(i,stored.get(i.key))||hiddenByImport(stored.get(i.key)));
  const todo=changed.slice(0,WRITE_LIMIT);
  const live=(s:any)=>s&&!["archived","cancelled"].includes(s.status);
  const soldOut=r.soldOutKeys.map(k=>stored.get(k)).filter(live);
  const cancelled=r.cancelledKeys.map(k=>stored.get(k)).filter(live);
  const seen=[...r.items.map(i=>i.key),...r.soldOutKeys,...r.cancelledKeys];
  const missing=missingEvents([...stored.values()],seen,{today});
  const duplicates=fresh.map(i=>({item:i,other:possibleDuplicate(i,others)})).filter(x=>x.other);
  const skippedTotal=Object.values(r.skipped).reduce((a:number,b:any)=>a+Number(b),0);
  const unmapped:Record<string,number>={};
  for(const i of r.items)if(i.categoryRaw)unmapped[i.categoryRaw]=(unmapped[i.categoryRaw]||0)+1;
  const summary={
   feed:{id:feed.id,active:feed.active,source_visible:feed.source_visible},window:{from:today,to:windowTo},
   read:{pages:read.pages,last_page:read.lastPage,events:read.events.length,total:read.total},
   items:r.items.length,skipped:r.skipped,skipped_total:skippedTotal,
   attendance:r.items.reduce((a:any,i:any)=>{a[i.attendance]=(a[i.attendance]||0)+1;return a;},{}),
   with_image:r.items.filter(i=>i.imageUrl).length,uncategorised:unmapped,
   plan:{create:fresh.length,update:changed.length-fresh.length,unchanged:r.items.length-changed.length,
    deferred:Math.max(0,changed.length-WRITE_LIMIT),hide_sold_out:soldOut.length,cancel:cancelled.length,
    missing:missing.gone.length,missing_trusted:missing.trusted,possible_duplicates:duplicates.length}
  };
  if(dry)return Response.json({ok:true,dry:true,...summary,values:r.values,
   duplicates:duplicates.slice(0,20).map(d=>({key:d.item.key,title:d.item.title,date:d.item.dateFrom,other_event:d.other})),
   sample:r.items.slice(0,10).map(sampleOf)});

  const run=await q("import_runs",{method:"POST",headers:{"Prefer":"return=representation"},body:JSON.stringify({
   source_key:"fienta-"+feed.id+"-"+new Date().toISOString().replace(/[:.]/g,"-"),source_commit:COMMIT,snapshot_date:today,
   status:"loading",expected_count:todo.length,imported_count:0})});
  rid=run[0].id;
  const ctx={stored,others,rid,today,sourceId:feed.source_id,visible:feed.source_visible===true};
  const counts:Record<string,number>={};
  await inBatches(todo,4,async(item:any)=>{const k=await writeItem(item,ctx);counts[k]=(counts[k]||0)+1;});
  // Once the source is shown, waiting events that did not change are offered for
  // publishing as well (online events have no place for the hourly auto-publish).
  let offered=0;
  if(ctx.visible){
   const written=new Set(todo.map((i:any)=>i.key));
   const waiting=r.items.map(i=>stored.get(i.key)).filter((s:any)=>s&&s.status==="pending_review"&&!written.has(s.import_key));
   await inBatches(waiting,4,async(s:any)=>{await rpc("meets_import_publish_if_ready",{p_event_id:s.id});offered++;});
  }
  const now=new Date().toISOString();
  await patchMany(soldOut.map((s:any)=>s.id),id=>{
   const s=soldOut.find((x:any)=>x.id===id);
   return {status:"archived",quality_flags:[...new Set([...(s.quality_flags||[]),"sold_out"])],last_change_summary:NOTE.sold,updated_at:now};
  });
  await patchMany(cancelled.map((s:any)=>s.id),()=>({status:"cancelled",last_change_summary:NOTE.cancelled,updated_at:now}));
  const gone=missing.trusted?missing.gone:[];
  await patchMany(gone.map((s:any)=>s.id),id=>{
   const s=gone.find((x:any)=>x.id===id);
   return {status:"archived",quality_flags:[...new Set([...(s.quality_flags||[]),"source_missing"])],last_change_summary:NOTE.gone,updated_at:now};
  });
  const created=(counts.created||0)+(counts.created_duplicate||0);
  const updated=(counts.updated||0)+(counts.restored||0);
  const reasons={...r.skipped,...(counts.protected?{protected:counts.protected}:{})};
  await q("import_runs?id=eq."+rid,{method:"PATCH",body:JSON.stringify({status:"complete",imported_count:todo.length,added_count:created,
   updated_count:updated,skipped_count:skippedTotal+(counts.protected||0),completed_at:now,error_text:null})});
  await rpc("meets_calendar_feed_finished",{p_feed_id:feed.id,p_status:"success",p_found:r.items.length,p_created:created,p_error:null,
   p_source_id:feed.source_id,p_updated:updated,p_skipped:skippedTotal+(counts.protected||0),p_format:"fienta",
   p_feed_items:read.events.length,p_skip_reasons:reasons});
  return Response.json({ok:true,run_id:rid,...summary,written:counts,offered_for_publishing:offered,archived_sold_out:soldOut.length,cancelled:cancelled.length,
   archived_missing:gone.length});
 }catch(e){
  const error=String(e).replace(/^Error: /,"").slice(0,500);
  console.error("sync_fienta_failed",error);
  if(rid){try{await q("import_runs?id=eq."+rid,{method:"PATCH",body:JSON.stringify({status:"failed",completed_at:new Date().toISOString(),error_text:error})});}catch{}}
  if(!dry&&feed?.id){try{await rpc("meets_calendar_feed_finished",{p_feed_id:feed.id,p_status:"failed",p_found:null,p_created:null,p_error:error,p_source_id:null});}catch{}}
  return Response.json({ok:false,error},{status:500});
 }
});
