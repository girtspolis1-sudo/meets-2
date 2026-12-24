'use client';
import Icon from '../../components/line-icon.jsx';
import {useEffect,useState} from 'react';
// hasSchedule: the venue has a published class schedule, which can be shown instead of the events.
export default function CopyVenueEmbed({id,title,hasSchedule=false}){
 const [base,setBase]=useState('https://meets.lv'),[copied,setCopied]=useState(false),[view,setView]=useState('pasakumi');
 const schedule=hasSchedule&&view==='grafiks';
 useEffect(()=>{setBase(window.location.origin);},[]);
 const code='<iframe src="'+base+'/iegult-vietu/'+id+(schedule?'?skats=grafiks':'')+'" title="'+(title+(schedule?': nodarbību grafiks':'')).replaceAll('"','&quot;')+'" width="100%" height="700" loading="lazy" style="border:0;border-radius:12px"></iframe>\n<p style="font-size:13px;margin:6px 0 0"><a href="'+base+'/vietas/'+id+'">'+(schedule?'Nodarbību grafiks':'Pasākumi')+': meets.lv</a></p>';
 return <div style={{display:'grid',gap:8}}>
  <strong>Iegult šo kalendāru savā mājaslapā</strong>
  {hasSchedule&&<div className="catalog-view-switch vs-embed-view" role="group" aria-label="Ko iegult">
   {[['pasakumi','Pasākumi'],['grafiks','Nodarbību grafiks']].map(([key,label])=><button key={key} type="button" aria-pressed={view===key} onClick={()=>{setView(key);setCopied(false);}}>{label}</button>)}
  </div>}
  <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',fontSize:12,background:'#f3f6f9',padding:12,borderRadius:10}}>{code}</pre>
  <button className="button" type="button" onClick={async()=>{try{await navigator.clipboard.writeText(code);setCopied(true);}catch{setCopied(false);}}}>{copied?<><Icon name="check" size={16}/> iframe kods nokopēts</>:'Kopēt iframe kodu'}</button>
 </div>;
}
