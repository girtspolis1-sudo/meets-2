'use client';
import {useId,useState} from 'react';
import BottomSheet from './bottom-sheet.jsx';
import Icon from './line-icon.jsx';
import {REPORTED_KEY,REPORT_KINDS,REPORT_TEXT_MAX,addReported,reportedKinds} from '../../lib/event-report.js';
import './event-report.css';

function stored(){try{return localStorage.getItem(REPORTED_KEY)||'';}catch{return '';}}
function remember(id,kind){try{localStorage.setItem(REPORTED_KEY,addReported(stored(),id,kind));}catch{}}

// "Kaut kas nav pareizi? Ziņot par kļūdu" at the end of an event page. Needs no account
// and asks for no name or address (app/api/event-report/route.js).
export default function EventReport({id}){
 const [open,setOpen]=useState(false),[kind,setKind]=useState(''),[message,setMessage]=useState(''),[website,setWebsite]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false),[sent,setSent]=useState([]);
 const field=useId();
 function show(){setSent(reportedKinds(stored(),id));setKind('');setMessage('');setError('');setDone(false);setOpen(true);}
 async function submit(event){
  event.preventDefault();
  if(!kind){setError('Izvēlies, kas nav pareizi.');return;}
  if(kind==='other'&&!message.trim()){setError('Uzraksti, kas nav pareizi.');return;}
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/event-report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event_id:id,kind,message,website})});
   const body=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(body.error||'Ziņojumu neizdevās nosūtīt. Pamēģini vēlreiz.');
   remember(id,kind);setDone(true);
  }catch(problem){setError(problem.message==='Failed to fetch'?'Nav savienojuma. Pamēģini vēlreiz.':problem.message);}
  finally{setBusy(false);}
 }
 return <div className="event-report">
  <span>Kaut kas nav pareizi?</span>
  <button type="button" className="event-report-open" onClick={show}>Ziņot par kļūdu</button>
  <BottomSheet open={open} onClose={()=>setOpen(false)} label="Ziņot par kļūdu" className="event-report-sheet">
   <div className="msheet-head"><strong>Ziņot par kļūdu</strong><button type="button" className="msheet-close" onClick={()=>setOpen(false)} aria-label="Aizvērt"><Icon name="close" size={22}/></button></div>
   {done?<div className="event-report-body" role="status">
     <p className="event-report-thanks">Paldies. Ziņojums ir nodots pārbaudei.</p>
     <button type="button" className="button primary" onClick={()=>setOpen(false)}>Aizvērt</button>
    </div>
   :<form className="event-report-body" onSubmit={submit} noValidate>
     <fieldset><legend>Kas nav pareizi?</legend>
      {REPORT_KINDS.map(k=>{const already=sent.includes(k.key);return <label key={k.key} className={already?'is-sent':''}>
       <input type="radio" name={field+'kind'} value={k.key} checked={kind===k.key} disabled={already} onChange={()=>{setKind(k.key);setError('');}}/>
       <span>{k.label}{already&&<small> · jau paziņots</small>}</span></label>;})}
     </fieldset>
     <label className="event-report-text" htmlFor={field+'text'}>Kas būtu pareizi?{kind==='other'?'':' (nav obligāti)'}</label>
     <textarea id={field+'text'} rows={3} maxLength={REPORT_TEXT_MAX} value={message} aria-describedby={field+'hint'} onChange={e=>setMessage(e.target.value)}/>
     <small id={field+'hint'}>Neraksti personas datus.</small>
     {/* Not for people: robots fill every field they find. */}
     <div className="event-report-extra" aria-hidden="true"><label>Mājaslapa<input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></label></div>
     {error&&<p className="event-report-error" role="alert">{error}</p>}
     <button type="submit" className="button primary" disabled={busy}>{busy?'Nosūta…':'Nosūtīt'}</button>
    </form>}
  </BottomSheet>
 </div>;
}
