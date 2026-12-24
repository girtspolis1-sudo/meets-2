'use client';
import {useState} from 'react';
import {EN} from '../../../../lib/en/texts.js';
import {CONTROLLER} from '../../../../lib/legal.js';

// "Something wrong? Report it": the English form of "Ziņot par kļūdu", sent to the same
// /api/event-report. No account, name or e-mail is asked for and no e-mail is sent.
export default function EnReport({id}){
 const R=EN.report;
 const [kind,setKind]=useState(''),[text,setText]=useState(''),[website,setWebsite]=useState('');
 const [state,setState]=useState('edit'),[error,setError]=useState('');
 async function send(e){
  e.preventDefault();
  if(!kind){setError(R.choose);return;}
  if(kind==='other'&&!text.trim()){setError(R.needText);return;}
  setError('');setState('sending');
  try{
   const r=await fetch('/api/event-report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event_id:id,kind,message:text.trim(),website})});
   if(!r.ok)throw Error();
   setState('sent');
  }catch{setState('edit');setError('failed');}
 }
 if(state==='sent')return <p className="en-report" role="status">{R.thanks}</p>;
 return <details className="en-report"><summary>{R.question} <span>{R.open}</span></summary>
  <form onSubmit={send}>
   <fieldset><legend>{R.what}</legend>
    {Object.entries(R.kinds).map(([key,label])=><label key={key}><input type="radio" name="kind" value={key} checked={kind===key} onChange={()=>setKind(key)}/> {label}</label>)}
   </fieldset>
   <label className="en-report-text">{R.right}<textarea rows={3} maxLength={500} value={text} onChange={e=>setText(e.target.value)}/><small>{R.privacy}</small></label>
   <label className="en-report-trap" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></label>
   {error&&<p role="alert">{error==='failed'?<>{R.failed} <a href={'mailto:'+CONTROLLER.email}>{CONTROLLER.email}</a>.</>:error}</p>}
   <button type="submit" className="button primary" disabled={state==='sending'}>{state==='sending'?R.sending:R.send}</button>
  </form>
 </details>;
}
