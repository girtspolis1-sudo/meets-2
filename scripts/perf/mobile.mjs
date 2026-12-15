// A visitor on a phone (Pixel 5, 4x CPU slowdown, 150 ms latency): home → map → list, three
// sessions. Counts same-origin requests and bytes and the time until the list data arrived.
//
//   CHROME=/usr/bin/google-chrome node scripts/perf/mobile.mjs --app http://127.0.0.1:3000 --label branch
import {chromium,devices} from 'playwright-core';
const arg=(name,fallback)=>{const i=process.argv.indexOf('--'+name);return i>0?process.argv[i+1]:fallback;};
const BASE=arg('app','http://127.0.0.1:3000'),label=arg('label','run');
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-proxy-server']});
const results=[];
for(let run=0;run<3;run++){
 const ctx=await browser.newContext({...devices['Pixel 5']});
 await ctx.addInitScript(()=>{try{localStorage.setItem('meets_location_choice_v1',JSON.stringify({lat:56.9496,lon:24.1052,label:'Rīga',source:'place'}));}catch{}});
 const page=await ctx.newPage();
 const cdp=await ctx.newCDPSession(page);
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 await cdp.send('Network.enable');
 await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1.6*1024*1024/8*4,uploadThroughput:750*1024/8});
 let api=0,apiBytes=0,all=0,bytes=0;const urls=new Map();
 cdp.on('Network.responseReceived',e=>urls.set(e.requestId,e.response.url));
 cdp.on('Network.loadingFinished',e=>{bytes+=e.encodedDataLength;if(String(urls.get(e.requestId)).startsWith(BASE+'/api/'))apiBytes+=e.encodedDataLength;});
 page.on('request',r=>{if(r.url().startsWith(BASE)){all++;if(r.url().includes('/api/'))api++;}});
 const timing={};
 for(const path of ['/','/karte','/pasakumi']){
  const t0=Date.now();
  const wait=page.waitForResponse(r=>r.url().startsWith(BASE+'/api/events')&&r.status()<400,{timeout:60000}).catch(()=>null);
  await page.goto(BASE+path,{waitUntil:'domcontentloaded'});
  const dcl=Date.now()-t0;
  // Until the whole list answer has arrived (not just its headers), then let its byte count in.
  const got=await Promise.race([wait.then(async r=>{if(r)await r.finished().catch(()=>{});return r;}),new Promise(r=>setTimeout(()=>r(null),20000))]);
  timing[path]={dcl,data:got?Date.now()-t0:null};
  await new Promise(r=>setTimeout(r,300));
 }
 results.push({timing,requests:all,apiRequests:api,apiMB:+(apiBytes/1e6).toFixed(3),transferMB:+(bytes/1e6).toFixed(2)});
 await ctx.close();
}
await browser.close();
const med=f=>{const v=results.map(f).filter(x=>x!=null).sort((a,b)=>a-b);return v[Math.floor(v.length/2)];};
console.log(label,JSON.stringify({requests:med(r=>r.requests),apiRequests:med(r=>r.apiRequests),apiMB:med(r=>r.apiMB),transferMB:med(r=>r.transferMB),
 home:{dcl:med(r=>r.timing['/'].dcl),data:med(r=>r.timing['/'].data)},map:{dcl:med(r=>r.timing['/karte'].dcl),data:med(r=>r.timing['/karte'].data)},list:{dcl:med(r=>r.timing['/pasakumi'].dcl),data:med(r=>r.timing['/pasakumi'].data)}}));
