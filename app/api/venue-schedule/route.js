import {NextResponse} from 'next/server';
import {cleanSchedule,hasEntries,readSchedule} from '../../../lib/venue-schedule.js';

// The organizer's side of a venue's class schedule (meets_venue_schedules). Runs as the
// signed-in user: the database checks the rights and keeps private contacts out of the
// published copy. Visitors read it on /vietas/[id] (lib/public-venues.js).
export const dynamic='force-dynamic';
const BASE=()=>process.env.SUPABASE_URL;
const KEY=()=>process.env.SUPABASE_PUBLISHABLE_KEY;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FAILED='Darbība neizdevās. Pārbaudi ievadītos datus un piekļuves tiesības.';
const fail=(error,status=400)=>NextResponse.json({error},{status});

async function call(path,token,body=null){
 const res=await fetch(BASE()+'/rest/v1/'+path,{method:body?'POST':'GET',headers:{apikey:KEY(),Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store'});
 const raw=await res.text();
 if(!res.ok){
  let message='';try{message=JSON.parse(raw).message||'';}catch{}
  console.error('venue_schedule_rest_failed',{path:path.split('?')[0],status:res.status,details:raw.slice(0,240)});
  // The database functions raise readable messages in Latvian.
  throw Object.assign(new Error(/^[A-ZĀČĒĢĪĶĻŅŠŪŽ][^\n]{3,120}$/.test(message)?message:FAILED),{status:[401,403,409].includes(res.status)?res.status:400});
 }
 return raw?JSON.parse(raw):null;
}

export async function POST(request){
 try{
  if(!BASE()||!KEY())return fail('Nav savienojuma ar kontu servisu.',503);
  const data=await request.json().catch(()=>null);
  const {action,token,venue_id:venue}=data||{};
  if(typeof token!=='string'||!token)return fail('Lūdzu, pieslēdzies.',401);
  if(!UUID.test(venue||''))return fail('Nederīga norises vieta.');

  if(action==='get'){
   const [venues,rows]=await Promise.all([
    call('meets_venues?select=id,organization_id,name,address,is_public&id=eq.'+venue,token),
    call('meets_venue_schedules?select=draft,revision,published_revision,published_at&venue_id=eq.'+venue,token)
   ]);
   const found=venues?.[0];
   const edit=found?await call('rpc/meets_org_can_edit',token,{p_org:found.organization_id}):false;
   // A public venue can be read by anyone, its schedule is edited by its own team.
   if(!found||edit!==true)return fail('Vieta nav atrasta vai tev nav tiesību to labot.',404);
   const row=rows?.[0];
   return NextResponse.json({venue:found,schedule:readSchedule(row?.draft),revision:row?.revision||0,published_revision:row?.published_revision||0,published_at:row?.published_at||null});
  }

  const revision=Number(data.revision);
  if(!Number.isInteger(revision)||revision<0)return fail('Nederīga grafika versija.');

  if(action==='save'){
   let clean;try{clean=cleanSchedule(data.schedule);}catch(error){return fail(error.message);}
   const saved=await call('rpc/meets_venue_schedule_save',token,{p_venue:venue,p_draft:clean,p_revision:revision});
   return NextResponse.json({revision:saved.revision});
  }
  if(action==='publish'){
   const rows=await call('meets_venue_schedules?select=draft&venue_id=eq.'+venue,token);
   if(!hasEntries(readSchedule(rows?.[0]?.draft)))return fail('Grafikā vēl nav neviena ieraksta. Pievieno pirmo un tad publicē.');
   return NextResponse.json(await call('rpc/meets_venue_schedule_publish',token,{p_venue:venue,p_revision:revision}));
  }
  if(action==='unpublish')return NextResponse.json(await call('rpc/meets_venue_schedule_publish',token,{p_venue:venue,p_revision:revision,p_publish:false}));
  return fail('Nezināma darbība.');
 }catch(error){
  if(error.status)return fail(error.message,error.status);
  console.error('venue_schedule_failed',{message:error?.message});
  return fail(FAILED,502);
 }
}
