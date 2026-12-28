'use client';
import Link from 'next/link';
import {useState} from 'react';
import Icon from '../components/line-icon.jsx';
import {trackStep} from '../../lib/analytics.js';
import {useAccountSession} from '../../lib/account-store.js';
import {demoActive,enterDemo,isDemoSession} from '../../lib/demo/state.js';

const CARDS=[
 {door:'turniri',icon:'trophy',title:'Turnīrs',items:['Ziemas kauss: notiek šodien, ievadi rezultātus','Mazo kauss: bērnu turnīrs, vēl melnraksts','Pagalma futbola kauss: jau beidzies'],href:s=>'/organizators?panel=tournaments&org='+s.DEMO_ORG},
 {door:'rikotajiem',icon:'calendar',title:'Pasākumi',items:['Publicēts, pārbaudē, labojams un privāts pasākums','Melnraksts, ko pabeigt un iesniegt','Komanda ar dažādām lomām'],href:s=>'/organizators?panel=events&org='+s.DEMO_ORG},
 {door:'vietam',icon:'pin',title:'Nodarbību grafiks',items:['Lielā zāle un baseins ar nedēļas nodarbībām','Rezervēts laiks, ko apmeklētājs neredz','Labojumi un publicēšana'],href:s=>'/registre-vietu/grafiks?venue='+s.DEMO_VENUE},
 {key:'trenini',door:'rikotajiem',action:'demo_trainings',icon:'list',title:'Treniņu reģistrs',soon:true,items:['Grupas ar lokāciju un objektu nedēļas kalendārā','Apmeklējums, iemesli, komentāri un attieksme','Statistika un reitings par desmit nedēļām'],href:s=>'/registre-treninu?org='+s.DEMO_ORG}
];
export default function DemoStart(){
 const {session}=useAccountSession();
 const [busy,setBusy]=useState(''),[error,setError]=useState('');
 const own=Boolean(session)&&!isDemoSession(session);
 async function open(card){
  setBusy(card.key||card.door);setError('');
  try{
   const [{freshDb},seed,{rigaDate}]=await Promise.all([import('../../lib/demo/backend.js'),import('../../lib/demo/seed.js'),import('../../lib/meets-personal.js')]);
   if(!demoActive(localStorage)){
    trackStep('door_start',{door:card.door,action:card.action||'demo'});
    const result=enterDemo(localStorage,rigaDate(),freshDb());
    if(result!=='ok')throw Error(result==='signed-in'?'Tu esi pieslēdzies ar savu kontu. Vispirms no tā izej.':'Pārlūks neļauj saglabāt testa ierakstus. Izslēdz privāto režīmu un mēģini vēlreiz.');
   }
   // A full load: every part of the page starts with the test account.
   window.location.assign(card.href(seed));
  }catch(e){setError(e.name==='Error'?e.message:'Pārlūks neļauj saglabāt testa ierakstus. Mēģini citā pārlūkā vai logā.');setBusy('');}
 }
 return <>
  {own&&<p role="status">Tu esi pieslēdzies ar savu kontu. Lai atvērtu testa kontu, vispirms no tā izej vai izmanto privāto logu. <Link href="/profils">Uz profilu</Link></p>}
  {error&&<p className="meets-inline-error" role="alert">{error}</p>}
  <ul className="demo-cards">{CARDS.map(card=><li key={card.key||card.door}><Icon name={card.icon} size={28}/><h2>{card.title}{card.soon&&<small>Vēl top</small>}</h2><ul>{card.items.map(x=><li key={x}>{x}</li>)}</ul>
   <button type="button" className="button primary" disabled={own||Boolean(busy)} onClick={()=>open(card)}>{busy===(card.key||card.door)?'Atver…':'Atvērt paraugu'}</button></li>)}</ul>
 </>;
}
