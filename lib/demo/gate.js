// Loaded by every page (app/components/demo-bar.jsx) and before any account request
// (lib/account-store.js). Without a test account it only looks into localStorage once.
// With one, every request that would write something is answered in this browser.
import {DEMO_KEY,SESSION_KEY,demoActive,endOldDemo} from './state.js';

const PASS=['/api/client-error'];
const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Riga'}).format(new Date());
function storage(){try{return window.localStorage;}catch{return null;}}

// Local requests the test account must not send: everything but reading public data.
export function demoRequest(input,init,origin){
 let url;try{url=new URL(typeof input==='string'?input:input?.url||String(input),origin);}catch{return null;}
 if(url.origin!==origin||!url.pathname.startsWith('/api/')||PASS.includes(url.pathname))return null;
 const method=String(init?.method||input?.method||'GET').toUpperCase();
 const byLink=url.pathname==='/api/tournaments'&&(url.searchParams.has('share')||url.searchParams.has('scorer'));
 return method==='GET'&&!byLink?null:{url,method};
}
function install(){
 const original=window.fetch.bind(window);
 window.fetch=async(input,init)=>{
  const local=storage();
  if(!local||!demoActive(local))return original(input,init);
  const request=demoRequest(input,init,window.location.origin);
  if(!request)return original(input,init);
  const {answerDemo}=await import('./backend.js');
  const answer=answerDemo(local,request.url,request.method,init?.body);
  // A tournament link that is not from the test account is a real public page.
  if(!answer)return original(input,init);
  return new Response(JSON.stringify(answer.body),{status:answer.status,headers:{'Content-Type':'application/json'}});
 };
}
let open=false;
function sweep(){
 const local=storage();
 if(!local)return;
 let ended=false;try{ended=endOldDemo(local,day());}catch{}
 if(ended){window.dispatchEvent(new Event('meets-user-changed'));window.dispatchEvent(new Event('meets-favorites-changed'));}
 // This page was showing the test account and it is over (midnight, or left in another tab):
 // what is on the screen no longer exists.
 const now=demoActive(local);
 if(open&&!now&&!local.getItem(SESSION_KEY))window.location.assign('/izmeginat');
 open=now;
}
if(typeof window!=='undefined'&&!window.__meetsDemoGate){
 window.__meetsDemoGate=true;
 install();sweep();
 window.addEventListener('meets-user-changed',sweep);
 window.addEventListener('storage',e=>{if(e.key===SESSION_KEY||e.key===DEMO_KEY)sweep();});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')sweep();});
 setInterval(sweep,60000);
}
