// Do two servers give the same public output? Compares the list payload, detail records,
// event pages (visible text, links, JSON-LD), listing pages and the sitemap's URLs.
//
//   node scripts/perf/compare-pages.mjs --a http://127.0.0.1:3001 --b http://127.0.0.1:3000 \
//        --mock http://127.0.0.1:54321 [--pages 200] [--ended 30] [--warm-b] [--mock-a <url>]
//
// Both servers should read the same mock data. Event pages come first, so a fresh server A
// renders them without a catalogue copy; --warm-b loads B's copy first, --mock-a (A's own
// mock) reports which catalogue reads A made for them. Exit code 1 when anything differs.
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url));
const arg=(name,fallback)=>{const i=process.argv.indexOf('--'+name);return i>0?process.argv[i+1]:fallback;};
const A=arg('a','http://127.0.0.1:3001'),B=arg('b','http://127.0.0.1:3000'),MOCK=arg('mock','http://127.0.0.1:54321');
const PAGES=Number(arg('pages',200)),ENDED=Number(arg('ended',30)),REPO=arg('repo',path.resolve(here,'../..'));
const WARM_B=process.argv.includes('--warm-b'),MOCK_A=arg('mock-a','');
const {eventPath}=await import(path.join(REPO,'lib/seo.js'));
const {catalog,ended}=await (await fetch(MOCK+'/__catalog')).json();
const events=catalog.events;

const text=h=>h.replace(/<script[\s\S]*?<\/script>/g,'').replace(/<style[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,' ').replace(/&[a-z#0-9]+;/g,' ').replace(/\s+/g,' ').trim();
const hrefs=h=>[...h.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)].map(m=>m[1]).filter(u=>!u.startsWith('/_next/')).join('\n');
const jsonLd=h=>(h.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g)||[]).join('\n');
const page=async(base,p)=>{const r=await fetch(base+p,{redirect:'manual'});return {status:r.status,html:await r.text()};};
let problems=0;
function report(label,ok,detail=''){if(!ok){problems++;if(problems<=15)console.log('DIFFERS',label,detail);}}
function firstDiff(x,y){let i=0;while(i<x.length&&x[i]===y[i])i++;return '\n   A: …'+x.slice(Math.max(0,i-60),i+100)+'\n   B: …'+y.slice(Math.max(0,i-60),i+100);}

if(WARM_B)await fetch(B+'/api/events').then(r=>r.arrayBuffer());
if(MOCK_A)await fetch(MOCK_A+'/__reset');
// Event pages: a spread over the catalogue plus every kind worth checking.
const pick=new Set();
for(let i=0;i<events.length&&pick.size<PAGES;i+=Math.max(1,Math.floor(events.length/PAGES)))pick.add(i);
for(const [i,e] of events.entries()){
 if(pick.size>=PAGES+40)break;
 if(!e.municipality||e.date_to!==e.date_from||(e.description||'').length>400||e.event_type==='government'||/domes/i.test(e.title))pick.add(i);
}
const paths=[...pick].map(i=>eventPath(events[i])).concat(ended.slice(0,ENDED).map(e=>eventPath(e)));
let pagesSame=0;
for(const p of paths){
 const [x,y]=await Promise.all([page(A,p),page(B,p)]);
 const ok=x.status===y.status&&text(x.html)===text(y.html)&&hrefs(x.html)===hrefs(y.html)&&jsonLd(x.html)===jsonLd(y.html);
 if(ok)pagesSame++;
 else report(p,false,`status ${x.status}/${y.status}`+(text(x.html)!==text(y.html)?firstDiff(text(x.html),text(y.html)):hrefs(x.html)!==hrefs(y.html)?firstDiff(hrefs(x.html),hrefs(y.html)):firstDiff(jsonLd(x.html),jsonLd(y.html))));
}
console.log('event pages: identical',pagesSame,'of',paths.length,`(${ENDED} ended)`);
if(MOCK_A){
 const st=await (await fetch(MOCK_A+'/__stats')).json();
 console.log('server A reads for them:',Object.entries(st).map(([k,v])=>`${k.replace('meets_public_','')}×${v.calls} ${(v.bytes/1e3).toFixed(0)} kB`).join(', '));
}

// List and detail records.
const [la,lb]=await Promise.all([fetch(A+'/api/events').then(r=>r.json()),fetch(B+'/api/events').then(r=>r.json())]);
report('/api/events fields',JSON.stringify(la.fields)===JSON.stringify(lb.fields));
report('/api/events rows',JSON.stringify(la.rows)===JSON.stringify(lb.rows),`(${la.rows?.length} vs ${lb.rows?.length})`);
console.log('/api/events:',la.rows.length,'events, rows identical:',JSON.stringify(la.rows)===JSON.stringify(lb.rows));
let same=0;const idx=events.map((_,i)=>i).filter(i=>i%Math.max(1,Math.floor(events.length/60))===0);
for(const i of idx){const id=events[i].id;const [x,y]=await Promise.all([fetch(A+'/api/events/'+id).then(r=>r.text()),fetch(B+'/api/events/'+id).then(r=>r.text())]);if(x===y)same++;else report('/api/events/'+id,false);}
console.log('/api/events/[id]: identical',same,'of',idx.length);


// Listing pages and the sitemap.
const listings=['/','/pasakumi','/pasakumi/riga','/pasakumi/riga/sodien','/pasakumi/k/sports','/pasakumi/k/muzika','/pasakumi/sports'];
let listSame=0;
for(const p of listings){const [x,y]=await Promise.all([page(A,p),page(B,p)]);const ok=x.status===y.status&&text(x.html)===text(y.html)&&hrefs(x.html)===hrefs(y.html);if(ok)listSame++;else report(p,false,`status ${x.status}/${y.status}`+firstDiff(text(x.html),text(y.html)));}
console.log('listing pages: identical',listSame,'of',listings.length);
const urls=x=>[...x.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]).sort().join('\n');
const [sa,sb]=await Promise.all([fetch(A+'/sitemap.xml').then(r=>r.text()),fetch(B+'/sitemap.xml').then(r=>r.text())]);
report('sitemap URLs',urls(sa)===urls(sb));
console.log('sitemap: URLs',urls(sa).split('\n').length,'identical:',urls(sa)===urls(sb));
console.log(problems?`${problems} differences`:'no differences');
process.exit(problems?1:0);
