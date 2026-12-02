import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {addMonthsIso,inBatches,q,rigaToday,wantsDry} from "../_shared/sports-import.ts";
import {COUNTRY_RULES,HIDE_FLAGS,MAX_PAGES,classify,feedCountry,hiddenByImport,missingEvents,needsWrite,pageIsPastWindow,pageUrl,
 possibleDuplicate,sampleOf} from "../_shared/fienta.js";
import {MAX_IMAGE_BYTES,allowedImageUrl,cardFit,checkImage,imagePath,imageSize} from "../_shared/image-probe.js";

// Events from the Fienta public API (claude/prompt_fienta_imports.md). Each 'fienta' row of
// meets_private.calendar_feeds (Admin → Avoti) is one country: Latvia, Lithuania, south
// Estonia (COUNTRY_RULES in _shared/fienta.js); one call reads one feed ({"feedId":…},
// the first when none is given; the nightly job calls each active feed). Every night: read
// the pages of the 3-month window, map them (_shared/fienta.js), then write only new or
// changed events (at most 200 a run). Events wait in review like other imports; while the
// source fienta.com is hidden (map_visible=false) nothing is published. A dry run
// (?dry=1 or {"dryRun":true}) reads and maps but writes nothing; an inactive feed only
// answers dry runs. Organiser phone numbers and e-mails are never read or stored.
// Pictures (5.1): at most 50 a run, only from fienta.com/cf/img, checked from the file
// itself and stored in meets-event-images/imports/fienta/<event id>/<hash>.<ext>; a
// picture that fails gets the flag image_rejected and the card keeps its theme picture.
const COMMIT="fienta-v1-3month";
const WRITE_LIMIT=200;
const IMAGE_LIMIT=50;
const BUCKET="meets-event-images";
const STORAGE=Deno.env.get("SUPABASE_URL")!+"/storage/v1/object/";
const SKEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const rpc=(name:string,body:unknown)=>q("rpc/"+name,{method:"POST",body:JSON.stringify(body)});
const NOTE={
 sold:"Fienta: izpārdots vai biļešu tirdzniecība beigusies",gone:"Fienta: pasākums vairs nav publiskajā sarakstā",
 back:"Fienta: pasākums atkal pieejams",cancelled:"Fienta: pasākums atcelts"
};

async function readPage(page:number,country:string){
 for(let attempt=0;;attempt++){
  try{
   const r=await fetch(pageUrl(page,{country}),{headers:{"User-Agent":"MEETS/1.0 (+https://meets.lv)","Accept":"application/json"},
    signal:AbortSignal.timeout(30000)});
   if(!r.ok)throw new Error("Fienta HTTP "+r.status+" (lapa "+page+")");
   const json=await r.json();
   if(!Array.isArray(json?.events))throw new Error("Fienta atbildē nav pasākumu saraksta (lapa "+page+")");
   return json;
  }catch(e){if(attempt>=1)throw e;await new Promise(r=>setTimeout(r,1500));}
 }
}

// Every page up to the end of the window (the list is sorted by start).
async function readAll(windowTo:string,country:string){
 const events:any[]=[];let page=1,lastPage=1,total=0;
 for(;page<=MAX_PAGES;page++){
  const json=await readPage(page,country);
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
  date_text_raw:item.dateText,time_text_raw:item.timeText,import_run_id:ctx.rid,timezone:ctx.tz,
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
   time_from:base.time_from,time_to:base.time_to,time_type:base.time_type,timezone:ctx.tz})});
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
  if(!exists.length)await q("event_locations",{method:"POST",body:JSON.stringify({event_id:eid,...loc,country_code:ctx.country,
   location_precision:"unresolved",location_note:item.attendance==="online"
    ?"Tiešsaistes pasākums no Fienta."
    :"Pasākums no Fienta; kartes punkts jāapstiprina adminā."})});
 }
 await rpc("meets_feed_event_source",{p_event_id:eid,p_source_id:ctx.sourceId,p_url:item.url||"https://fienta.com",p_channel:"fienta",p_day:ctx.today});
 // While fienta.com is hidden nothing is published (the owner's review week).
 if(ctx.visible)await rpc("meets_import_publish_if_ready",{p_event_id:eid});
 return result;
}

// The first `limit` bytes of a picture (all of it up to the limit + 1, so a larger
// file is seen as too large without reading it whole).
async function readImage(url:string,limit:number){
 const r=await fetch(url,{headers:{"User-Agent":"MEETS/1.0 (+https://meets.lv)","Accept":"image/*"},redirect:"manual",
  signal:AbortSignal.timeout(20000)});
 const declared=Number(r.headers.get("content-length")||0);
 if(r.status!==200||!r.body){await r.body?.cancel();return {status:r.status,contentType:r.headers.get("content-type"),bytes:new Uint8Array(),total:declared};}
 const reader=r.body.getReader(),parts:Uint8Array[]=[];let size=0;
 while(size<=limit){const {done,value}=await reader.read();if(done)break;parts.push(value);size+=value.length;}
 await reader.cancel().catch(()=>{});
 const bytes=new Uint8Array(size);let at=0;for(const p of parts){bytes.set(p,at);at+=p.length;}
 return {status:r.status,contentType:r.headers.get("content-type"),bytes,total:Math.max(size,declared)};
}
const hex=(buf:ArrayBuffer)=>[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
async function removeFiles(paths:string[]){
 const list=paths.filter(Boolean);
 if(!list.length)return;
 await fetch(STORAGE+BUCKET,{method:"DELETE",headers:{"apikey":SKEY,"Authorization":"Bearer "+SKEY,"Content-Type":"application/json"},
  body:JSON.stringify({prefixes:list})}).then(r=>r.body?.cancel()).catch(()=>{});
}
const withFlag=(flags:string[],flag:string,on:boolean)=>{const set=new Set(flags||[]);if(on)set.add(flag);else set.delete(flag);return [...set];};

// One event's picture: download, check, store; or clear it. Returns what happened.
async function syncImage(row:any,url:string|null,now:string){
 if(!url){
  await removeFiles([row.image_path]);
  await q("events?id=eq."+row.id,{method:"PATCH",body:JSON.stringify({image_path:null,image_width:null,image_height:null,
   image_source:null,image_source_url:null,image_checked_at:now,quality_flags:withFlag(row.quality_flags,"image_rejected",false)})});
  return "removed";
 }
 let check:any;
 if(!allowedImageUrl(url))check={ok:false,reason:"host"};
 else{
  try{const got=await readImage(url,MAX_IMAGE_BYTES);check={...checkImage(got),bytes:got.bytes};}
  catch{check={ok:false,reason:"fetch"};}
 }
 // A network failure or a server error is tried again next night; anything else is final
 // for this address.
 if(!check.ok&&(check.reason==="fetch"||check.reason==="http_429"||/^http_5/.test(check.reason)))return "retry:"+check.reason;
 if(!check.ok){
  await removeFiles([row.image_path]);
  await q("events?id=eq."+row.id,{method:"PATCH",body:JSON.stringify({image_path:null,image_width:null,image_height:null,
   image_source:"fienta",image_source_url:url,image_checked_at:now,quality_flags:withFlag(row.quality_flags,"image_rejected",true)})});
  return "rejected:"+check.reason;
 }
 const path=imagePath(row.id,hex(await crypto.subtle.digest("SHA-256",check.bytes)),check.ext);
 if(path!==row.image_path){
  const up=await fetch(STORAGE+BUCKET+"/"+path,{method:"POST",headers:{"apikey":SKEY,"Authorization":"Bearer "+SKEY,
   "Content-Type":check.mime,"Cache-Control":"max-age=31536000","x-upsert":"true"},body:check.bytes});
  const text=await up.text();
  if(!up.ok)throw new Error("Bildes saglabāšana neizdevās: "+up.status+" "+text.slice(0,200));
  await removeFiles([row.image_path]);
 }
 await q("events?id=eq."+row.id,{method:"PATCH",body:JSON.stringify({image_path:path,image_width:check.width,image_height:check.height,
  image_source:"fienta",image_source_url:url,image_checked_at:now,quality_flags:withFlag(row.quality_flags,"image_rejected",false)})});
 return "stored";
}

// Pictures that changed (new event, new address, picture gone), nearest events first, and
// the files of events that were archived or ended more than 30 days ago.
async function syncImages(feedId:number,today:string,items:any[]){
 const rows=await q("events?import_key=like."+encodeURIComponent("fienta:"+feedId+":*")
  +"&or=(date_to.gte."+today+",and(date_to.is.null,date_from.gte."+today+"))"
  +"&select=id,import_key,status,quality_flags,image_path,image_source_url");
 const byKey=new Map<string,any>((rows||[]).map((r:any)=>[r.import_key,r]));
 const todo=items.map(i=>({item:i,row:byKey.get(i.key)}))
  .filter(x=>x.row&&!["archived","cancelled"].includes(x.row.status)&&(x.item.imageUrl||null)!==(x.row.image_source_url||null));
 const out:Record<string,number>={};
 const now=new Date().toISOString();
 await inBatches(todo.slice(0,IMAGE_LIMIT),4,async({item,row}:any)=>{
  const k=await syncImage(row,item.imageUrl,now);
  out[k]=(out[k]||0)+1;
 });
 const cutoff=new Date(Date.parse(today+"T12:00:00Z")-30*864e5).toISOString().slice(0,10);
 const old=await q("events?image_source=eq.fienta&image_path=not.is.null"
  +"&or=(status.in.(archived,cancelled),date_to.lt."+cutoff+",and(date_to.is.null,date_from.lt."+cutoff+"))&select=id,image_path&limit="+IMAGE_LIMIT);
 for(const r of old||[]){
  await removeFiles([r.image_path]);
  // The address goes too, so an event shown again (tickets back) downloads its picture anew.
  await q("events?id=eq."+r.id,{method:"PATCH",body:JSON.stringify({image_path:null,image_width:null,image_height:null,image_source_url:null})});
 }
 return {...out,deferred:Math.max(0,todo.length-IMAGE_LIMIT),cleaned:(old||[]).length};
}

// Dry run: the sizes of up to 40 pictures from their first 64 KB, by how the cards
// would show them (lib/cover-fit.js), and why some would be refused.
async function probeImages(items:any[]){
 const out:any={probed:0,cover:0,contain:0,rejected:{},ratios:{}};
 const bucket=(r:number)=>r<0.75?"poster (<0.75)":r<1.25?"square (0.75–1.25)":r<1.6?"4:3 (1.25–1.6)":r<2.2?"16:9 (1.6–2.2)":r<=4?"wide (2.2–4)":"banner (>4)";
 for(const i of items.filter(x=>x.imageUrl).slice(0,40)){
  out.probed++;
  let reason="";
  try{
   if(!allowedImageUrl(i.imageUrl))reason="host";
   else{
    const got=await readImage(i.imageUrl,65535);
    const dims=imageSize(got.bytes);
    const full=checkImage(got);
    if(!full.ok)reason=full.reason;
    if(dims){const r=dims.width/dims.height;out.ratios[bucket(r)]=(out.ratios[bucket(r)]||0)+1;
     if(!reason)out[cardFit(dims.width,dims.height)]++;}
   }
  }catch{reason="fetch";}
  if(reason)out.rejected[reason]=(out.rejected[reason]||0)+1;
 }
 return out;
}

async function patchMany(ids:string[],body:(id:string)=>any){
 for(const id of ids)await q("events?id=eq."+id,{method:"PATCH",body:JSON.stringify(body(id))});
}

Deno.serve(async(req)=>{
 let rid:string|null=null,feed:any=null;
 const body=await req.json().catch(()=>({}));
 const dry=wantsDry(req)||body?.dryRun===true;
 try{
  feed=await rpc("meets_fienta_feed",{p_feed_id:Number(body?.feedId)||null});
  if(!feed?.id)throw new Error("Fienta plūsma nav atrasta (meets_private.calendar_feeds)");
  if(!dry&&!feed.active)return Response.json({ok:false,error:"Fienta plūsma ir izslēgta: atļauta tikai sausā palaišana (?dry=1)."},{status:409});
  const today=rigaToday(),windowTo=addMonthsIso(today,3),country=feedCountry(feed.url);
  const read=await readAll(windowTo,country);
  const r=classify(read.events,{feedId:feed.id,today,windowTo,country});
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
   feed:{id:feed.id,label:feed.label,country,active:feed.active,source_visible:feed.source_visible},window:{from:today,to:windowTo},
   read:{pages:read.pages,last_page:read.lastPage,events:read.events.length,total:read.total},
   items:r.items.length,skipped:r.skipped,skipped_total:skippedTotal,
   attendance:r.items.reduce((a:any,i:any)=>{a[i.attendance]=(a[i.attendance]||0)+1;return a;},{}),
   with_image:r.items.filter(i=>i.imageUrl).length,uncategorised:unmapped,
   plan:{create:fresh.length,update:changed.length-fresh.length,unchanged:r.items.length-changed.length,
    deferred:Math.max(0,changed.length-WRITE_LIMIT),hide_sold_out:soldOut.length,cancel:cancelled.length,
    missing:missing.gone.length,missing_trusted:missing.trusted,possible_duplicates:duplicates.length}
  };
  if(dry)return Response.json({ok:true,dry:true,...summary,values:r.values,images:await probeImages(r.items),
   duplicates:duplicates.slice(0,20).map(d=>({key:d.item.key,title:d.item.title,date:d.item.dateFrom,other_event:d.other})),
   sample:r.items.slice(0,10).map(sampleOf)});

  const run=await q("import_runs",{method:"POST",headers:{"Prefer":"return=representation"},body:JSON.stringify({
   source_key:"fienta-"+feed.id+"-"+new Date().toISOString().replace(/[:.]/g,"-"),source_commit:COMMIT,snapshot_date:today,
   status:"loading",expected_count:todo.length,imported_count:0})});
  rid=run[0].id;
  const ctx={stored,others,rid,today,country,tz:COUNTRY_RULES[country].tz,sourceId:feed.source_id,visible:feed.source_visible===true};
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
  // Pictures after the events, so a failing picture never stops the events.
  let images:any={};
  try{images=await syncImages(feed.id,today,r.items);}catch(e){images={error:String(e).slice(0,300)};}
  const created=(counts.created||0)+(counts.created_duplicate||0);
  const updated=(counts.updated||0)+(counts.restored||0);
  const reasons={...r.skipped,...(counts.protected?{protected:counts.protected}:{})};
  await q("import_runs?id=eq."+rid,{method:"PATCH",body:JSON.stringify({status:"complete",imported_count:todo.length,added_count:created,
   updated_count:updated,skipped_count:skippedTotal+(counts.protected||0),completed_at:now,error_text:null})});
  await rpc("meets_calendar_feed_finished",{p_feed_id:feed.id,p_status:"success",p_found:r.items.length,p_created:created,p_error:null,
   p_source_id:feed.source_id,p_updated:updated,p_skipped:skippedTotal+(counts.protected||0),p_format:"fienta",
   p_feed_items:read.events.length,p_skip_reasons:reasons});
  return Response.json({ok:true,run_id:rid,...summary,written:counts,images,offered_for_publishing:offered,archived_sold_out:soldOut.length,cancelled:cancelled.length,
   archived_missing:gone.length});
 }catch(e){
  const error=String(e).replace(/^Error: /,"").slice(0,500);
  console.error("sync_fienta_failed",error);
  if(rid){try{await q("import_runs?id=eq."+rid,{method:"PATCH",body:JSON.stringify({status:"failed",completed_at:new Date().toISOString(),error_text:error})});}catch{}}
  if(!dry&&feed?.id){try{await rpc("meets_calendar_feed_finished",{p_feed_id:feed.id,p_status:"failed",p_found:null,p_created:null,p_error:error,p_source_id:null});}catch{}}
  return Response.json({ok:false,error},{status:500});
 }
});
