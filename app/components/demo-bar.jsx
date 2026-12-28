'use client';
import '../../lib/demo/gate.js';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useAccountSession} from '../../lib/account-store.js';
import {isEmbedPath} from '../../lib/nav-sections.js';
import {isDemoSession,leaveDemo,readDemo,writeDemo} from '../../lib/demo/state.js';
import './demo-bar.css';

// Shown on every page while the test account is open, so it is never taken for a real one.
export default function DemoBar(){
 const {session}=useAccountSession(),pathname=usePathname()||'';
 if(!isDemoSession(session)||isEmbedPath(pathname))return null;
 async function restart(){
  if(!window.confirm('Izdzēst visu, ko testa kontā ievadīji, un ielikt paraugus no jauna?'))return;
  const {freshDb}=await import('../../lib/demo/backend.js');
  try{
   const drafts=Object.keys(localStorage).filter(key=>/^meets_(tournament|event|venue)_draft/.test(key));
   writeDemo(localStorage,{...readDemo(localStorage),db:freshDb()});
   drafts.forEach(key=>localStorage.removeItem(key));
  }catch{}
  window.location.assign('/izmeginat');
 }
 function leave(){try{leaveDemo(localStorage);}catch{}window.location.assign('/izmeginat');}
 return <aside className="demo-bar" lang="lv" aria-label="Testa konts"><p><strong>Testa konts.</strong> Ierakstus redzi tikai tu šajā pārlūkā. Naktī tie izdzēšas.</p>
  <div><Link href="/izmeginat">Paraugi</Link><button type="button" onClick={restart}>Sākt no jauna</button><button type="button" onClick={leave}>Iziet</button></div></aside>;
}
