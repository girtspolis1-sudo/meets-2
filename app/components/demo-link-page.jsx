'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useEffect,useState} from 'react';
import {useAccountSession} from '../../lib/account-store.js';
import {isDemoSession,readDemo} from '../../lib/demo/state.js';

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
 return <>{children}<p className="demo-missing" role="status">Testa kontā publiskās lapas citiem nav redzamas. <Link href="/izmeginat">Uz paraugiem</Link></p></>;
}
