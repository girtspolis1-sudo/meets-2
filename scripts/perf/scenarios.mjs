// Request sequences against a local `next start` with mock-supabase.mjs behind it. Prints
// and returns the Supabase calls and bytes of every step.
//
//   node scripts/perf/scenarios.mjs <scenario> --app http://127.0.0.1:3000 --mock http://127.0.0.1:54321
//
// Scenarios (each expects the server state named):
//   session     fresh server: event page, /api/events, detail, 5 event pages, 5 share images,
//               10 health checks, Excel export
//   change      warm server: 5 events change and 1 leaves, wait past the 1-minute
//               freshness, ask the list (twice)
//   noop        warm server: a change row without a content change, then the same
//   burst-pages fresh server: 20 event pages (a crawler)
//   burst-ended fresh server: 10 pages of ended events
//   burst-og    fresh server: 20 share images
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url));
const arg=(name,fallback)=>{const i=process.argv.indexOf('--'+name);return i>0?process.argv[i+1]:fallback;};
const scenario=process.argv[2]||'session';
const APP=arg('app','http://127.0.0.1:3000'),MOCK=arg('mock','http://127.0.0.1:54321');
const REPO=arg('repo',path.resolve(here,'../..'));
const OUT=arg('out','');

const {eventPath}=await import(path.join(REPO,'lib/seo.js'));
const {catalog,ended}=await (await fetch(MOCK+'/__catalog')).json();
const events=catalog.events;
const stats=async()=>(await fetch(MOCK+'/__stats')).json();
const reset=()=>fetch(MOCK+'/__reset');
// Supabase only: "cdn:" entries are the CDN stand-in (shown, not added).
const total=s=>Object.entries(s).filter(([k])=>!k.startsWith('cdn:')).map(([,v])=>v).reduce((a,v)=>({calls:a.calls+v.calls,bytes:a.bytes+v.bytes}),{calls:0,bytes:0});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(p){
 const r=await fetch(APP+p,{redirect:'manual'});
 const body=Buffer.from(await r.arrayBuffer());
 return {path:p,status:r.status,bytes:body.length};
}
const steps=[];
async function step(name,fn){
 await reset();
 const t0=Date.now();
 const pages=await fn();
 await sleep(400);
 const s=await stats(),t=total(s);
 steps.push({name,ms:Date.now()-t0,calls:t.calls,bytes:t.bytes,byRpc:s,pages});
 console.log(name.padEnd(44),String(t.calls).padStart(4),'calls',(t.bytes/1e6).toFixed(3).padStart(9),'MB ',
  Object.entries(s).map(([k,v])=>k.replace('meets_public_','')+'×'+v.calls).join(' '));
}
const pageOf=i=>eventPath(events[i]);
const statuses=list=>Object.entries(list.reduce((a,p)=>(a[p.status]=(a[p.status]||0)+1,a),{})).map(([k,v])=>k+'×'+v).join(' ');

if(scenario==='session'){
 await step('cold: first event page',async()=>[await get(pageOf(10))]);
 await step('warm: /api/events (list)',async()=>[await get('/api/events')]);
 await step('warm: /api/events/[id] (detail view)',async()=>[await get('/api/events/'+events[11].id)]);
 await step('warm: 5 other event pages',async()=>{const a=[];for(const i of [20,30,40,50,60])a.push(await get(pageOf(i)));return a;});
 await step('warm: 5 share images',async()=>{const a=[];for(const i of [70,80,90,100,110])a.push(await get('/og/'+events[i].id));return a;});
 await step('warm: /api/health x10',async()=>{const a=[];for(let i=0;i<10;i++)a.push(await get('/api/health'));return a.slice(0,1);});
 await step('warm: Excel export /api/events?full=1',async()=>[await get('/api/events?full=1')]);
}
if(scenario==='change'||scenario==='noop'){
 await get('/api/events');
 await step(scenario==='change'?'warm: after a change (5 changed, 1 left)':'warm: after a rebuild without changes',async()=>{
  const v=await (await fetch(MOCK+(scenario==='change'?'/__mutate?n=5&drop=1':'/__touch'))).json();
  await sleep(62000);
  await get('/api/events');
  await sleep(4000);
  const list=await (await fetch(APP+'/api/events')).json();
  return [{version:v.version,events:list.rows.length,changedTitles:list.rows.filter(r=>String(r[list.fields.indexOf('title')]).endsWith('(mainīts)')).length}];
 });
}
if(scenario==='burst-pages')await step('fresh: 20 event pages (crawler)',async()=>{const a=[];for(let i=2000;i<2020;i++)a.push(await get(pageOf(i)));return [{statuses:statuses(a),bytes:a.reduce((s,p)=>s+p.bytes,0)}];});
if(scenario==='burst-ended')await step('fresh: 10 ended event pages',async()=>{const a=[];for(const e of ended.slice(0,10))a.push(await get(eventPath(e)));return [{statuses:statuses(a)}];});
if(scenario==='burst-og')await step('fresh: 20 share images',async()=>{const a=[];for(let i=1000;i<1020;i++)a.push(await get('/og/'+events[i].id));return [{statuses:statuses(a)}];});

if(OUT){
 const all=fs.existsSync(OUT)?JSON.parse(fs.readFileSync(OUT,'utf8')):[];
 fs.writeFileSync(OUT,JSON.stringify([...all,...steps],null,1));
}
