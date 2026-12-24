// A stand-in for Supabase's REST API for local measurements: an in-memory Postgres
// (PGlite) with stub catalogue objects, the repo's own catalogue migrations applied on
// top, and synthetic events sized like production. Every RPC call and its response
// bytes are counted (GET /__stats, GET /__reset).
//
//   REPO=<repo dir> PORT=54321 node scripts/perf/mock-supabase.mjs
//
// Env: REPO (repo whose supabase/migrations are applied; default: this repo), PORT,
// N (current events, default 4350), ENDED (ended events, default 300), SEED.
// Control endpoints: /__stats, /__reset, /__catalog (ids and fields for scenarios, not
// counted), /__mutate?n=5&drop=1 (a real change), /__touch (a change row, same content),
// /__site-index?from=<app> and GET /api/site-index (the CDN copy of the site index),
// GET /api/catalogue-light (the CDN copy of the light catalogue) and /__cdn-reset.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PGlite} from '@electric-sql/pglite';

const here=path.dirname(fileURLToPath(import.meta.url));
const REPO=process.env.REPO||path.resolve(here,'../..');
const PORT=Number(process.env.PORT||54321),N=Number(process.env.N||4350),ENDED=Number(process.env.ENDED||300);
let seed=Number(process.env.SEED||42);

const db=new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role;
create schema meets_private;
create table meets_private.public_catalog_snapshot(id smallint primary key, data jsonb not null, built_at timestamptz not null);
create table meets_private.public_catalog_changes(id bigserial primary key, at timestamptz default now());
create table meets_private.public_catalog_events(id uuid primary key, date_from date, end_date date, map_visible boolean, event jsonb);
create table public.sports_competitions(id serial primary key, competition_key text, name text, season text, governing_body text, sport_format text, competition_type text, source_url text, active boolean default true);
-- As in production (20261127164551 and later): current events only.
create or replace function meets_private.build_public_catalog() returns jsonb language sql stable security definer set search_path to '' as $f$
  select jsonb_build_object('fetchedAt', now(),
    'competitions', (select coalesce(jsonb_agg(jsonb_build_object('competition_key', sc.competition_key,'name', sc.name,'season', sc.season,'governing_body', sc.governing_body,'sport_format', sc.sport_format,'competition_type', sc.competition_type,'source_url', sc.source_url) order by sc.name), '[]'::jsonb) from public.sports_competitions sc where sc.active = true),
    'events', (select coalesce(jsonb_agg(pe.event order by pe.date_from, pe.id), '[]'::jsonb) from meets_private.public_catalog_events pe where pe.end_date >= (now() at time zone 'Europe/Riga')::date))
$f$;
create or replace function public.meets_public_catalog() returns jsonb language sql stable security definer set search_path to '' as $f$
  select coalesce((select data from meets_private.public_catalog_snapshot where id = 1), meets_private.build_public_catalog()) $f$;
create or replace function public.meets_public_catalog_version() returns timestamptz language sql stable security definer set search_path to '' as $f$
  select built_at from meets_private.public_catalog_snapshot where id = 1 $f$;
-- Simplified stand-in: an event that ended in the last six months, by full id or first 8 characters.
create or replace function public.meets_public_ended_event(p_key text) returns jsonb language sql stable security definer set search_path to '' as $f$
  select pe.event from meets_private.public_catalog_events pe
  where (pe.id::text = lower(p_key) or left(pe.id::text, 8) = lower(p_key))
    and pe.end_date < (now() at time zone 'Europe/Riga')::date
    and pe.end_date >= ((now() at time zone 'Europe/Riga')::date - interval '6 months')::date
  order by pe.date_from, pe.id limit 1 $f$;
-- A linked tournament for every event whose id starts with 0 (about one in sixteen), so pages show one.
create or replace function public.meets_event_tournaments(p_event_id uuid default null, p_submission_id uuid default null) returns jsonb language sql stable as $f$
  select case when left(p_event_id::text, 1) = '0' then jsonb_build_array(jsonb_build_object('title', 'Kausa turnīrs', 'sport', 'football',
    'share_token', '00000000-0000-4000-8000-' || right(replace(p_event_id::text, '-', ''), 12))) else '[]'::jsonb end $f$;
create or replace function public.meets_public_sitemap_entries() returns jsonb language sql stable as $f$ select '{"venues":[],"organizers":[]}'::jsonb $f$;`);

const today=(await db.query(`select (now() at time zone 'Europe/Riga')::date::text d`)).rows[0].d;
const add=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
const pick=a=>a[Math.floor(rnd()*a.length)];
const towns=[['Rīgas valstspilsēta','Rīga',56.9496,24.1052],['Jūrmalas valstspilsēta','Jūrmala',56.968,23.77],['Siguldas novads','Sigulda',57.153,24.853],['Cēsu novads','Cēsis',57.312,25.274],['Valmieras novads','Valmiera',57.541,25.427],['Liepājas valstspilsēta','Liepāja',56.511,21.013],['Ventspils valstspilsēta','Ventspils',57.394,21.564],['Daugavpils valstspilsēta','Daugavpils',55.874,26.536],['Jelgavas valstspilsēta','Jelgava',56.652,23.721],['Kuldīgas novads','Kuldīga',56.968,21.97],['Ogres novads','Ogre',56.816,24.604],['Rēzeknes valstspilsēta','Rēzekne',56.51,27.33],['Mārupes novads','Mārupe',56.906,24.05],['Tukuma novads','Tukums',56.967,23.155],['Talsu novads','Talsi',57.245,22.588]];
const leagues=[['Optibet hokeja līga','ohl','LHF','ice_hockey','senior'],['Pafbet Latvijas–Igaunijas basketbola līga','estlat-bl','LBS','basketball','senior'],['LJBL U16 zēni','ljbl','LBS','basketball','youth'],['Latvijas volejbola čempionāts','lvf','LVF','volleyball','senior'],['LFF jaunatnes telpu futbola čempionāts','lff-youth','LFF','futsal','youth'],['Latvijas handbola virslīga','handball','LHF','handball','senior']];
const words='koncerts izstāde ģimenēm bērniem pasākums vakars muzikāls programma ieeja bezmaksas biļetes pieejamas kultūras namā bibliotēkā rīko pašvaldība tradicionāls svētki ziemassvētku tirdziņš darbnīca meistarklase'.split(' ');
const sentence=n=>Array.from({length:n},()=>pick(words)).join(' ');
const teams=Array.from({length:240},(_,i)=>'Komanda '+(i+1));
function makeEvent(i,dayOffset){
 const t=pick(towns),match=rnd()<0.6,lg=pick(leagues),long=!match&&rnd()<0.25,noTown=rnd()<0.13;
 // Unique first 8 characters (the event address uses them).
 const id=((i+1)*2654435761>>>0).toString(16).padStart(8,'0')+'-'+[4,4,4,12].map(k=>Array.from({length:k},()=>'0123456789abcdef'[Math.floor(rnd()*16)]).join('')).join('-');
 const type=match?'sports_match':pick(['concert','exhibition','community','performance','workshop','market',null]);
 const e={id,title:match?`${pick(teams)} – ${pick(teams)}`:(rnd()<0.02?'Novada domes sēde':sentence(4)),
  description:match?null:(long?sentence(220):(rnd()<0.85?sentence(4):null)),date_from:add(today,dayOffset),date_to:add(today,dayOffset+(rnd()<0.05?20:0)),
  time_from:'18:00:00',time_to:rnd()<0.12?'20:00:00':null,timezone:'Europe/Riga',schedule_type:'single_day',time_type:'start_only',attendance_mode:'in_person',record_type:'event',
  event_type:type,primary_category:match?'Sports':pick(['Koncerts','Izstāde','Svētki','Teātris','Darbnīca','Domes sēde']),
  status:'published',price_status:pick(['free','paid','unknown']),price_text:rnd()<0.2?'5–12 €':null,price_min:rnd()<0.1?5:null,price_max:null,currency:'EUR',terms:rnd()<0.01?'Noteikumi':null,
  venue_name:t[1]+' '+pick(['kultūras nams','sporta halle','Olimpiskais centrs','bibliotēka']),address_raw:pick(['Brīvības iela','Rīgas iela','Pils iela','Skolas iela'])+' '+Math.floor(rnd()*90)+', '+t[1]+', LV-'+(1000+Math.floor(rnd()*4000)),
  alternative_address:null,location_precision:pick(['verified','venue','municipality_center']),location_note:'Vieta noteikta automātiski pēc adreses reģistra ('+pick(words)+')',
  municipality:noTown?null:t[0],settlement:rnd()<0.35?t[1]:null,country_code:'LV',latitude:+(t[2]+(rnd()-.5)*0.05).toFixed(6),longitude:+(t[3]+(rnd()-.5)*0.05).toFixed(6),
  updated_at:'2026-12-0'+(1+Math.floor(rnd()*9))+'T10:00:00.123456+00:00',
  governing_body:match?lg[2]:null,competition_key:match?lg[1]:null,competition_name:match?lg[0]:null,competition_season:match?'2026/2027':null,competition_type:match?'league':null,
  sport_format:match?lg[3]:null,competition_stage:null,competition_group:match&&rnd()<0.2?'A grupa':null,age_group:match&&lg[4]==='youth'?'U16':null,sport_level:match?lg[4]:null,
  home_team:match?pick(teams):null,away_team:match?pick(teams):null,source_match_id:match?String(100000+i):null,
  cover_image_path:rnd()<0.07?`imports/fienta/${id}/${id.slice(0,12)}.jpg`:null,cover_width:null,cover_height:null,organization_id:null,organizer_name:null,online_url:null,map_visible:true,
  tags:[match?'Sports':pick(['Koncerts','Izstāde','Svētki'])],
  sources:[{source:match?pick(['basket.lv','lff.lv','hokejs.lv','volejbols.lv']):t[1].toLowerCase()+'.lv',url:match?`https://www.example-federation.lv/sacensibas/kalendars/${lg[1]}/2026-2027/spele/${100000+i}?skats=pilns`:`https://www.${t[1].toLowerCase()}.lv/lv/notikums/${id.slice(0,8)}`}]};
 if(e.cover_image_path){e.cover_width=1200;e.cover_height=800;}
 return e;
}
const events=[];
for(let i=0;i<N;i++)events.push(makeEvent(i,Math.floor(rnd()*88)));
for(let i=0;i<ENDED;i++)events.push(makeEvent(N+i,-1-Math.floor(rnd()*150)));
await db.query(`insert into meets_private.public_catalog_events(id,date_from,end_date,map_visible,event)
 select (x->>'id')::uuid,(x->>'date_from')::date,coalesce(x->>'date_to',x->>'date_from')::date,true,x from jsonb_array_elements($1::jsonb) x`,[JSON.stringify(events)]);
for(const l of leagues)await db.query(`insert into public.sports_competitions(competition_key,name,governing_body,sport_format) values ($1,$2,$3,$4)`,[l[1],l[0],l[2],l[3]]);
await db.exec(`insert into meets_private.public_catalog_snapshot(id,data,built_at) values (1, meets_private.build_public_catalog(), now())`);

// The repo's catalogue migrations from the compact form (#209) on, in order. Those that only
// pause or resume the publishing job (cron.alter_job) have nothing here to change.
const dir=path.join(REPO,'supabase/migrations');
const applied=fs.readdirSync(dir).filter(f=>f>='20261205054820'&&/public_catalog|event_context|event_page/.test(f)
 &&!/\bcron\./.test(fs.readFileSync(path.join(dir,f),'utf8'))).sort();
for(const f of applied)await db.exec(fs.readFileSync(path.join(dir,f),'utf8'));

// Every public function by name, with its argument names and types, called like PostgREST does.
async function functions(){
 const rows=(await db.query(`select p.proname name, coalesce(p.proargnames,'{}') args,
   array(select format_type(t,null) from unnest(p.proargtypes::oid[]) t) types
   from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'`)).rows;
 return new Map(rows.map(r=>[r.name,r]));
}
let FN=await functions();
let stats={};
let siteIndex=null,cdnCatalogue=null;
const note=(name,bytes)=>{const s=stats[name]??={calls:0,bytes:0};s.calls++;s.bytes+=bytes;};
const send=(res,status,body)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(body);};
const current=async()=>(await db.query(`select built_at::text b from meets_private.public_catalog_snapshot`)).rows[0].b;

http.createServer((req,res)=>{
 let raw='';req.on('data',c=>raw+=c);req.on('end',async()=>{
  try{
   const url=new URL(req.url,'http://x');
   if(url.pathname==='/__stats')return send(res,200,JSON.stringify(stats));
   if(url.pathname==='/__reset'){stats={};return send(res,200,'{}');}
   if(url.pathname==='/__catalog'){
    const data=(await db.query(`select public.meets_public_catalog()::text r`)).rows[0].r;
    const ended=(await db.query(`select coalesce(jsonb_agg(event order by date_from desc),'[]')::text r from meets_private.public_catalog_events
      where end_date < (now() at time zone 'Europe/Riga')::date and end_date >= ((now() at time zone 'Europe/Riga')::date - interval '6 months')::date`)).rows[0].r;
    return send(res,200,JSON.stringify({catalog:JSON.parse(data),ended:JSON.parse(ended)}));
   }
   if(url.pathname==='/__mutate'){
    const n=Number(url.searchParams.get('n')||5),drop=Number(url.searchParams.get('drop')||0);
    await db.query(`update meets_private.public_catalog_events set event=jsonb_set(event,'{title}',to_jsonb((event->>'title')||' (mainīts)'))
      where id in (select id from meets_private.public_catalog_events where end_date >= (now() at time zone 'Europe/Riga')::date order by id limit $1)`,[n]);
    if(drop)await db.query(`delete from meets_private.public_catalog_events where id in (select id from meets_private.public_catalog_events where end_date >= (now() at time zone 'Europe/Riga')::date order by id desc limit $1)`,[drop]);
    await db.exec(`insert into meets_private.public_catalog_changes default values; select meets_private.refresh_public_catalog();`);
    return send(res,200,JSON.stringify({version:await current()}));
   }
   // /__bump: only updated_at of every current event changes (what an import that rewrites
   // unchanged rows did): a catalogue version whose visible content is the same.
   if(url.pathname==='/__bump'){
    await db.query(`update meets_private.public_catalog_events set event=jsonb_set(event,'{updated_at}',to_jsonb(to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"+00:00"')))
      where end_date >= (now() at time zone 'Europe/Riga')::date`);
    await db.exec(`insert into meets_private.public_catalog_changes default values; select meets_private.refresh_public_catalog();`);
    return send(res,200,JSON.stringify({version:await current()}));
   }
   // A stand-in for the CDN in front of the site's /api/site-index (cached for an hour in
   // production): /__site-index?from=<app> reads it once from a warm app, then
   // GET /api/site-index serves that copy. Counted apart from Supabase as "cdn:".
   if(url.pathname==='/__site-index'){
    const r=await fetch(url.searchParams.get('from')+'/api/site-index');
    siteIndex=r.ok?await r.text():null;
    return send(res,r.ok?200:502,JSON.stringify({bytes:siteIndex?.length||0}));
   }
   if(url.pathname==='/api/site-index'){
    note('cdn:site-index',siteIndex?Buffer.byteLength(siteIndex):0);
    return siteIndex?send(res,200,siteIndex):send(res,404,'{}');
   }
   // A stand-in for the CDN in front of the site's /api/catalogue-light (six hours in
   // production): the first request fills it with the light catalogue of that moment,
   // counted as a Supabase read; the next ones are served from the copy ("cdn:") until
   // /__cdn-reset (the copy expired).
   if(url.pathname==='/api/catalogue-light'){
    if(url.search){note('cdn:catalogue-light (query, 404)',0);return send(res,404,'{}');}
    if(!cdnCatalogue){
     cdnCatalogue=(await db.query(`select to_json(public.meets_public_catalog_light_v2())::text r`)).rows[0].r;
     note('meets_public_catalog_light_v2 (cdn fill)',Buffer.byteLength(cdnCatalogue));
    }
    note('cdn:catalogue-light',Buffer.byteLength(cdnCatalogue));
    return send(res,200,cdnCatalogue);
   }
   if(url.pathname==='/__cdn-reset'){cdnCatalogue=null;return send(res,200,'{}');}
   if(url.pathname==='/__touch'){
    await db.exec(`insert into meets_private.public_catalog_changes default values; select meets_private.refresh_public_catalog();`);
    return send(res,200,JSON.stringify({version:await current()}));
   }
   const name=(url.pathname.match(/rpc\/([a-z_0-9]+)/)||[])[1];
   const fn=name&&FN.get(name);
   if(!fn){note((name||url.pathname)+' (404)',0);return send(res,404,'{"code":"PGRST202"}');}
   const body=raw?JSON.parse(raw):{};
   const given=fn.args.filter(a=>a in body);
   const call=`select to_json(public.${name}(${given.map((a,i)=>`${a} => $${i+1}::${fn.types[fn.args.indexOf(a)]}`).join(', ')}))::text r`;
   const value=given.map(a=>{const v=body[a];return v!==null&&typeof v==='object'?JSON.stringify(v).replace(/^\[/,'{').replace(/\]$/,'}'):v;});
   const out=(await db.query(call,value)).rows[0].r??'null';
   note(name,Buffer.byteLength(out));
   send(res,200,out);
  }catch(e){console.error(e?.message||e);send(res,500,JSON.stringify({message:String(e?.message||e)}));}
 });
}).listen(PORT,()=>console.log(`mock Supabase on ${PORT}: ${N} current + ${ENDED} ended events, migrations: ${applied.join(', ')}`));
