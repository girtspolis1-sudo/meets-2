// ISR write units per route. Requests a sample of every ISR page type on a fresh `next start`,
// then reads what the server stored for each page (.next/server/route-cache/** since Next.js
// 16.5, .next/server/app/** before: .html, .rsc, .meta and .segments/*) and sizes it the way
// Vercel bills ISR Writes: compressed, in 8 KB units.
// Vercel does not document the compressor or whether units are rounded per file, so both
// gzip and brotli sizes are shown, units per file (rounded up each) and for the whole write.
//
//   node scripts/perf/isr-units.mjs --app http://127.0.0.1:3020 --repo . [--per 40] [--out file.json]
//
// The server must be fresh (no stored pages under .next/server/route-cache), as run.sh's
// `fresh` leaves it: only files written after this script starts are counted.
import {readdir,stat,readFile,writeFile} from 'node:fs/promises';
import {join,relative} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';

const arg=(name,fallback)=>{const i=process.argv.indexOf('--'+name);return i>0?process.argv[i+1]:fallback;};
const APP=arg('app','http://127.0.0.1:3020'),REPO=arg('repo','.'),PER=Number(arg('per',40)),OUT=arg('out','');
const UNIT=8192;
const {parseEventParam,TIME_SLUGS,CATEGORY_SLUGS}=await import(pathToFileURL(join(REPO,'lib/seo.js')).href);

const TIMES=Object.keys(TIME_SLUGS),CATS=new Set(Object.values(CATEGORY_SLUGS));
function kindOf(path){
 if(path==='/')return 'home';
 if(path==='/pasakumi')return 'pasakumi';
 if(path==='/sitemap.xml')return 'sitemap';
 const p=path.split('/').filter(Boolean).map(decodeURIComponent);
 if(p[0]==='en')return p.length===2&&p[1]!=='weekend'?'en town':'en';
 if(p[0]!=='pasakumi')return 'other';
 if(p[1]==='k')return p.length===3?'category':'category×town';
 if(p[1]==='sports'&&p.length===3)return 'league';
 if(p.length===3&&TIMES.includes(p[2]))return 'town×time';
 if(p.length===2)return parseEventParam(p[1]).kind==='other'?'town':'event';
 return 'other';
}

// Every path in the sitemap, plus the non-indexable combinations a crawler reaches from
// listing pages (every time for a town, every category for a town).
const xml=await (await fetch(APP+'/sitemap.xml')).text();
const sitemap=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
const byKind={};
for(const path of sitemap)(byKind[kindOf(path)]||=[]).push(path);
const towns=(byKind.town||[]).map(p=>p.split('/')[2]);
const extra={'town×time':[],'category×town':[]};
for(const t of towns){for(const s of TIMES)extra['town×time'].push(`/pasakumi/${t}/${s}`);for(const c of CATS)extra['category×town'].push(`/pasakumi/k/${c}/${t}`);}
const reachable={};
for(const k of new Set([...Object.keys(byKind),...Object.keys(extra)]))reachable[k]=[...new Set([...(byKind[k]||[]),...(extra[k]||[])])];

// Spread the sample over the list (not just its start).
const sample=list=>{if(list.length<=PER)return list;const step=list.length/PER;return Array.from({length:PER},(_,i)=>list[Math.floor(i*step)]);};
const started=Date.now()-1000;
const asked={};
for(const [kind,list] of Object.entries(reachable)){
 if(kind==='other')continue;
 asked[kind]=[];
 for(const path of sample(list)){
  const r=await fetch(APP+path,{redirect:'manual'});await r.arrayBuffer();
  asked[kind].push({path,status:r.status});
 }
}
await fetch(APP+'/');await fetch(APP+'/pasakumi');
await new Promise(r=>setTimeout(r,1500));   // the server writes the cache entry after responding

// Town pages are stored under the address next.config.mjs rewrites them to.
const storedAs=path=>path.replace(/^\/en\/(?!weekend$)/,'/en/places/').replace(/^\/pasakumi\/([a-z0-9-]+-novads|[a-z0-9-]+-valstspilseta|[a-z]+)$/,'/pasakumi/novads/$1');

// What the server stored since `started` (/en and /en/weekend are made by the build).
const root=join(REPO,'.next/server/app'),routeCache=join(REPO,'.next/server/route-cache/APP_PAGE');
async function walk(dir,out=[]){
 for(const e of await readdir(dir,{withFileTypes:true}).catch(()=>[])){
  const full=join(dir,e.name);
  if(e.isDirectory())await walk(full,out);
  else if((await stat(full)).mtimeMs>=started||/\/app\/en(\.|\/)/.test(full))out.push(full);
 }
 return out;
}
const files=[...await walk(root),...await walk(routeCache)];
const pages={};
for(const f of files){
 // route-cache/APP_PAGE/<build key>/$/<page>.html, or app/<page>.html
 const path=f.startsWith(routeCache)?relative(routeCache,f).replace(/^[^/]+\/\$\//,''):relative(root,f);
 const rel='/'+path.split('\\').join('/');
 const m=rel.match(/^(.*?)(\.segments\/.*|\.html|\.rsc|\.meta|\.body)$/);
 if(!m)continue;
 const page=m[1]==='/index'?'/':m[1];
 const buf=await readFile(f);
 const gz=gzipSync(buf,{level:6}).length,br=brotliCompressSync(buf,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}).length;
 // A page made by the build and stored again since is in both folders: the later one counts.
 (pages[page]||={})[m[2]]={file:m[2].startsWith('.segments')?'.segments':m[2],raw:buf.length,gz,br};
}
for(const page of Object.keys(pages))pages[page]=Object.values(pages[page]);

const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:0;};
const rows=[];
for(const [kind,list] of Object.entries(asked)){
 const stored=list.map(x=>({...x,parts:pages[decodeURIComponent(x.path)]||pages[x.path]||pages[storedAs(x.path)]})).filter(x=>x.parts);
 if(!stored.length){rows.push({kind,reachable:reachable[kind].length,asked:list.length,stored:0,statuses:[...new Set(list.map(x=>x.status))].join(',')});continue;}
 const per=stored.map(({parts})=>{
  const html=parts.filter(p=>p.file==='.html'),rsc=parts.filter(p=>p.file==='.rsc'),seg=parts.filter(p=>p.file==='.segments');
  return {
   html:sum(html,p=>p.raw),rsc:sum(rsc,p=>p.raw),segRaw:sum(seg,p=>p.raw),segFiles:seg.length,
   gz:sum(parts,p=>p.gz),br:sum(parts,p=>p.br),
   unitsFileGz:sum(parts,p=>Math.max(1,Math.ceil(p.gz/UNIT))),
   unitsTotalGz:Math.max(1,Math.ceil(sum(parts,p=>p.gz)/UNIT)),
   unitsFileBr:sum(parts,p=>Math.max(1,Math.ceil(p.br/UNIT))),
   unitsHtmlRscGz:sum(parts.filter(p=>p.file==='.html'||p.file==='.rsc'),p=>Math.max(1,Math.ceil(p.gz/UNIT)))
  };
 });
 const kb=n=>Math.round(n/102.4)/10;
 rows.push({kind,reachable:reachable[kind].length,asked:list.length,stored:stored.length,
  statuses:[...new Set(list.map(x=>x.status))].join(','),
  htmlKB:kb(median(per.map(p=>p.html))),rscKB:kb(median(per.map(p=>p.rsc))),segKB:kb(median(per.map(p=>p.segRaw))),segFiles:median(per.map(p=>p.segFiles)),
  gzKB:kb(median(per.map(p=>p.gz))),brKB:kb(median(per.map(p=>p.br))),
  unitsFileGz:median(per.map(p=>p.unitsFileGz)),unitsTotalGz:median(per.map(p=>p.unitsTotalGz)),unitsFileBr:median(per.map(p=>p.unitsFileBr)),unitsHtmlRscGz:median(per.map(p=>p.unitsHtmlRscGz))});
}
console.table(rows);
if(OUT)await writeFile(OUT,JSON.stringify({app:APP,rows,pages},null,1));
