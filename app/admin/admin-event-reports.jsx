'use client';
import {useState} from 'react';
import {adminRpc} from '../../lib/admin-auth.js';
import {openReports,reportKindLabel} from '../../lib/event-report.js';

const DAY=new Intl.DateTimeFormat('lv-LV',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Europe/Riga'});
const dateText=value=>{if(!value)return '';try{return DAY.format(new Date(String(value).length===10?value+'T12:00:00':value));}catch{return String(value);}};
// Postgres errors come back as JSON text; the message is what the admin needs.
function errorText(error){try{return JSON.parse(error.message).message||error.message;}catch{return error?.message||'Darbība neizdevās.';}}

// "Ziņot par kļūdu" from event pages. The dashboard loads the list (its tab shows the
// count); an answer is kept here for 30 days. Nothing is sent to anyone.
export default function AdminEventReports({reports,events,onEditEvent,onReload,supabaseUrl,publishableKey}){
 const [notes,setNotes]=useState({}),[busy,setBusy]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState('');
 async function decide(report,status){
  setBusy(report.id);setError('');setMessage('');
  try{
   await adminRpc(supabaseUrl,publishableKey,'meets_admin_decide_event_report',{p_id:report.id,p_status:status,p_note:notes[report.id]||''});
   setMessage(status==='fixed'?'Atzīmēts kā izlabots.':'Atzīmēts, ka kļūdas nav.');
   await onReload();
  }catch(e){setError(errorText(e));}
  finally{setBusy('');}
 }
 const open=openReports(reports),answered=reports.filter(r=>r.status!=='new');
 if(!reports.length&&!error)return null;
 return <section className="admin-panel admin-event-claims" aria-labelledby="admin-reports-title">
  <header className="admin-panel-head">
   <h2 id="admin-reports-title">Ziņojumi par kļūdām <span className="admin-count">{open.length}</span></h2>
   <p className="meets-muted">Apmeklētāju ziņojumi no pasākumu lapām, tuvākie pasākumi vispirms. Vienāda kļūda vienam pasākumam ir viena rinda.</p>
  </header>
  {message&&<p className="admin-inline-ok" role="status">{message}</p>}
  {error&&<p className="meets-inline-error" role="alert">{error}</p>}
  {open.length?<ul className="admin-claim-list">{open.map(report=>{const event=events.find(e=>e.id===report.event_id);return <li key={report.id} className="admin-claim">
    <div className="admin-claim-main">
     <strong><a href={'/pasakumi/'+encodeURIComponent(report.event_id)} target="_blank" rel="noreferrer">{report.title}</a></strong>
     <small>{dateText(report.date_from)}{report.time_from?' '+String(report.time_from).slice(0,5):''}{report.venue_name?' · '+report.venue_name:''}{report.source_url&&<> · <a href={report.source_url} target="_blank" rel="noreferrer">avots ↗</a></>}</small>
     <p><strong>{reportKindLabel(report.kind)}</strong> · {report.reports===1?'1 ziņojums':report.reports+' ziņojumi'} · pēdējais {dateText(report.last_at)}{report.event_status!=='published'?' · pasākums vairs nav publicēts':''}</p>
     {(report.messages||[]).map((text,i)=><blockquote key={i}>{text}</blockquote>)}
    </div>
    <div className="admin-claim-actions">
     {event&&<button type="button" className="button compact" onClick={()=>onEditEvent(event)}>Labot pasākumu</button>}
     <label>Piezīme<input value={notes[report.id]||''} maxLength={1000} onChange={e=>setNotes(n=>({...n,[report.id]:e.target.value}))}/></label>
     <button type="button" className="button primary compact" disabled={busy===report.id} onClick={()=>decide(report,'fixed')}>Izlabots</button>
     <button type="button" className="button compact" disabled={busy===report.id} onClick={()=>decide(report,'dismissed')}>Nav kļūda</button>
    </div>
   </li>;})}</ul>:<p className="meets-muted">Neizskatītu ziņojumu nav.</p>}
  {answered.length>0&&<details className="admin-claims-history"><summary>Pēdējās 30 dienās izskatīti: {answered.length}</summary>
   <ul>{answered.map(r=><li key={r.id}>{r.status==='fixed'?'Izlabots':'Nav kļūda'} · {r.title} · {reportKindLabel(r.kind)} · {dateText(r.decided_at)}{r.admin_note?' · '+r.admin_note:''}</li>)}</ul>
  </details>}
 </section>;
}
