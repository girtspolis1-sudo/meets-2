'use client';
import {useEffect,useRef,useState} from 'react';

// "Nodarbību grafiks" and "Pasākumi" of a venue. Both panels are in the page; the
// address keeps the chosen one (#pasakumi), so a link can open either.
const TABS=[['grafiks','Nodarbību grafiks'],['pasakumi','Pasākumi']];
export default function VenueTabs({schedule,events}){
 const [tab,setTab]=useState('grafiks'),refs=useRef({});
 useEffect(()=>{
  const read=()=>{const hash=window.location.hash.slice(1);if(TABS.some(([key])=>key===hash))setTab(hash);};
  read();window.addEventListener('hashchange',read);
  return()=>window.removeEventListener('hashchange',read);
 },[]);
 function choose(key){setTab(key);window.history.replaceState(null,'','#'+key);}
 function arrows(e){
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();const next=TABS.find(([key])=>key!==tab)[0];choose(next);refs.current[next]?.focus();
 }
 return <div className="venue-tabs">
  <div role="tablist" aria-label="Vietas saturs" onKeyDown={arrows}>{TABS.map(([key,label])=><button key={key} ref={el=>{refs.current[key]=el;}} type="button" role="tab" id={'tab-'+key} aria-controls={'panel-'+key} aria-selected={tab===key} tabIndex={tab===key?0:-1} onClick={()=>choose(key)}>{label}</button>)}</div>
  <div role="tabpanel" id="panel-grafiks" aria-labelledby="tab-grafiks" hidden={tab!=='grafiks'}>{schedule}</div>
  <div role="tabpanel" id="panel-pasakumi" aria-labelledby="tab-pasakumi" hidden={tab!=='pasakumi'}>{events}</div>
 </div>;
}
