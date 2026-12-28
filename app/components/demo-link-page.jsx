'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useEffect,useState} from 'react';
import {useAccountSession} from '../../lib/account-store.js';
import {isDemoSession,readDemo} from '../../lib/demo/state.js';

// Pages an organizer opens from the test account; any other address is simply not found.
const PUBLIC_PAGES=['turniri','rezultati','ielugums','sludinajums','vietas','organizatori'];
const TournamentLive=dynamic(()=>import('../turniri/[token]/tournament-live.jsx'));
const ScorerBoard=dynamic(()=>import('../rezultati/[token]/scorer-board.jsx'));

// Links made in the test account (/turniri/<code>, /rezultati/<code>) are unknown to the
// server, so its "not found" page shows them from this browser. children: the usual page.
export default function DemoLinkPage({kind='',children}){
 const {session}=useAccountSession(),pathname=usePathname()||'';
 const demo=isDemoSession(session),token=pathname.split('/')[2]||'';
 const [found,setFound]=useState(null);
 useEffect(()=>{
  if(!demo||!kind)return;
  let alive=true;
  Promise.all([import('../../lib/demo/backend.js'),import('../../lib/qr-path.js')]).then(([{demoTournamentByLink},{qrPath}])=>{
   const db=readDemo(localStorage)?.db,data=db&&demoTournamentByLink(db,kind,token),link=window.location.origin+'/turniri/'+token;
   if(alive&&data)setFound({data,link,qr:qrPath(link)});
  }).catch(()=>{});
  return()=>{alive=false;};
 },[demo,kind,token]);
 if(!demo)return children;
 if(found)return kind==='share'?<TournamentLive token={token} initial={found.data} link={found.link} qr={found.qr}/>:<ScorerBoard token={token} initial={found.data}/>;
 if(!PUBLIC_PAGES.includes(pathname.split('/')[1]))return children;
 return <section className="section empty"><h1>Šo lapu testa kontā nerādām</h1>
  <p className="demo-missing" role="status">Testa kontā publiskās lapas citiem nav redzamas. Pasākuma, vietas un rīkotāja lapu redzēsi, kad to izveidosi savā kontā.</p>
  <nav className="actions not-found-links" aria-label="Kur doties tālāk"><Link className="button primary" href="/izmeginat">Uz paraugiem</Link><Link className="button" href="/organizators">Mani pasākumi</Link></nav></section>;
}
