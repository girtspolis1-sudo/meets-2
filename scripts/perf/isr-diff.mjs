// Which ISR pages change when they are rebuilt on the same data an hour later? Every change
// is an ISR write on Vercel (it stores only changed pages). Compares two servers on the same
// mock data, one with its clock moved (clock-shift.mjs), page by page: HTML and RSC sizes and
// the first differing text.
//
//   node scripts/perf/isr-diff.mjs --a http://127.0.0.1:3010 --b http://127.0.0.1:3011 \
//        --mock http://127.0.0.1:54330 --repo . [--pages 40]
import path from 'node:path';
const arg=(name,fallback)=>{const i=process.argv.indexOf('--'+name);return i>0?process.argv[i+1]:fallback;};
const A=arg('a'),B=arg('b'),MOCK=arg('mock'),REPO=path.resolve(arg('repo','.')),PAGES=Number(arg('pages',40));
const {eventPath}=await import(path.join(REPO,'lib/seo.js'));
const {catalog}=await (await fetch(MOCK+'/__catalog')).json();
const events=catalog.events;
const paths=['/','/pasakumi','/pasakumi/riga','/pasakumi/riga/sodien','/pasakumi/riga/rit','/pasakumi/riga/brivdienas','/pasakumi/k/sports','/pasakumi/k/muzika','/pasakumi/k/sports/riga','/pasakumi/sports','/sitemap.xml']
 .concat(events.filter((_,i)=>i%Math.floor(events.length/PAGES)===0).slice(0,PAGES).map(eventPath));
// RSC: the payload a client navigation reads (Next answers ?_rsc with it).
const get=async(base,p,rsc)=>{const r=await fetch(base+p+(rsc?'?_rsc':''),{redirect:'manual',headers:rsc?{RSC:'1'}:{}});return {status:r.status,text:await r.text()};};
const strip=h=>h.replace(/<script[\s\S]*?<\/script>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
function first(x,y){let i=0;while(i<x.length&&x[i]===y[i])i++;return i>=x.length&&i>=y.length?null:{at:i,a:x.slice(Math.max(0,i-80),i+80),b:y.slice(Math.max(0,i-80),i+80)};}
let changed=0,rscChanged=0;const rows=[];
for(const p of paths){
 const [ha,hb,ra,rb]=await Promise.all([get(A,p),get(B,p),get(A,p,true),get(B,p,true)]);
 const dh=first(ha.text,hb.text),dr=first(ra.text,rb.text);
 if(dh)changed++;if(dr)rscChanged++;
 rows.push({p,status:ha.status,html:ha.text.length,rsc:ra.text.length,htmlSame:!dh,rscSame:!dr,visible:dh?first(strip(ha.text),strip(hb.text)):null});
}
for(const r of rows)console.log(`${r.htmlSame&&r.rscSame?'same   ':'CHANGES'} ${String(r.status).padEnd(4)} html ${(r.html/1e3).toFixed(0).padStart(4)} KB rsc ${(r.rsc/1e3).toFixed(0).padStart(4)} KB ${r.p}`+(r.visible?`\n          text A: …${r.visible.a}…\n          text B: …${r.visible.b}…`:''));
console.log(`${changed} of ${paths.length} pages change their HTML, ${rscChanged} their RSC, on the same data`);
