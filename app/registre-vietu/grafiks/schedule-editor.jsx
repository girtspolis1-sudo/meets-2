'use client';
// The organizer's editor of a venue's class schedule: /registre-vietu/grafiks?venue=<id>.
// Every change is kept as a draft by itself; visitors see it after "Publicēt grafiku".
// A wide screen shows the settings, the week and the entry together, a phone one of them
// at a time (data-screen). The rules are in lib/venue-schedule.js.
import {useCallback,useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import Icon from '../../components/line-icon.jsx';
import Authentication from '../../components/account-auth-flow.jsx';
import VenueSchedule from '../../components/venue-schedule.jsx';
import {accountRequest,saveSession,useAccountSession} from '../../../lib/account-store.js';
import {rigaTodayIso} from '../../../lib/event-date.js';
import {cleanSchedule,emptySchedule,hasEntries,publicSchedule} from '../../../lib/venue-schedule.js';
import ScheduleSettings from './schedule-settings.jsx';
import ScheduleWeek from './schedule-week.jsx';
import VenueStart from './venue-start.jsx';
import ScheduleEntry from './schedule-entry.jsx';
import './schedule-editor.css';

const API='/api/venue-schedule';
const SAVE_DELAY=900;
const when=iso=>new Intl.DateTimeFormat('lv-LV',{timeZone:'Europe/Riga',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}).format(new Date(iso));

export default function ScheduleEditor(){
 const venueId=useSearchParams().get('venue')||'';
 const {session,ready}=useAccountSession();
 const [venue,setVenue]=useState(null),[schedule,setSchedule]=useState(null),[hall,setHall]=useState('');
 const [form,setForm]=useState(null),[screen,setScreen]=useState('week'),[preview,setPreview]=useState(false);
 const [published,setPublished]=useState({revision:0,at:null}),[revision,setRevision]=useState(0);
 // saving: '' | 'waiting' | 'saving' | 'saved' | 'failed' | 'conflict'
 const [saving,setSaving]=useState(''),[error,setError]=useState(''),[loadError,setLoadError]=useState(''),[busy,setBusy]=useState(false);
 const latest=useRef(null),kept=useRef(null),rev=useRef(0),running=useRef(null),timer=useRef(null);

 const load=useCallback(async()=>{
  setLoadError('');
  try{
   const data=await accountRequest(API,'get',{venue_id:venueId});
   const next=data.schedule||emptySchedule();
   latest.current=kept.current=next;rev.current=data.revision;
   setVenue(data.venue);setSchedule(next);setHall(h=>next.halls.some(x=>x.key===h)?h:next.halls[0].key);
   setRevision(data.revision);setPublished({revision:data.published_revision,at:data.published_at});setForm(null);setSaving('');setError('');
  }catch(e){setLoadError(e.message);}
 },[venueId]);
 useEffect(()=>{if(session?.access_token&&venueId)load();},[session?.user?.id,venueId,load]);

 // Saves one after another; a change made while one is on its way goes with the next.
 const flush=useCallback(()=>{
  clearTimeout(timer.current);
  if(running.current)return running.current;
  if(latest.current===kept.current)return Promise.resolve(true);
  running.current=(async()=>{
   // Never finishes before running.current is set: finally below would clear it too early.
   await null;
   try{
    while(latest.current!==kept.current){
     const next=latest.current;setSaving('saving');
     const {revision:saved}=await accountRequest(API,'save',{venue_id:venueId,revision:rev.current,schedule:next});
     kept.current=next;rev.current=saved;setRevision(saved);setSaving('saved');setError('');
    }
    return true;
   }catch(e){setSaving(e.status===409?'conflict':'failed');setError(e.message);return false;}
   finally{running.current=null;}
  })();
  return running.current;
 },[venueId]);
 function change(next){
  // Checked before it is kept, so a half-typed setting is never sent.
  try{cleanSchedule(next);}catch(e){setError(e.message);return false;}
  latest.current=next;setSchedule(next);setError('');setSaving('waiting');
  clearTimeout(timer.current);timer.current=setTimeout(flush,SAVE_DELAY);
  return true;
 }
 useEffect(()=>{
  const warn=e=>{if(latest.current!==kept.current){e.preventDefault();e.returnValue='';}};
  window.addEventListener('beforeunload',warn);
  return()=>{window.removeEventListener('beforeunload',warn);if(latest.current!==kept.current)flush();};
 },[flush]);

 async function publish(on){
  setBusy(true);
  try{
   if(!await flush())return;
   const result=await accountRequest(API,on?'publish':'unpublish',{venue_id:venueId,revision:rev.current});
   setPublished({revision:result.published_revision||0,at:result.published_at});setError('');
  }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 // A phone shows the week, the settings or one entry: each opens from its top, and closing
 // goes back to the same place in the week.
 const weekTop=useRef(0),shown=useRef('week');
 useEffect(()=>{
  if(shown.current===screen)return;
  shown.current=screen;
  if(window.matchMedia('(max-width:900px)').matches)window.scrollTo({top:screen==='week'?weekTop.current:0,behavior:'instant'});
 },[screen]);
 function show(next){if(screen==='week')weekTop.current=window.scrollY;setScreen(next);}
 function open(next){setForm(next);show('entry');}
 function close(){setForm(null);setScreen('week');}
 function chooseHall(key){setHall(key);setForm(null);}

 if(!ready)return <p role="status">Ielādē grafiku…</p>;
 if(!session)return <section className="quick-flow"><div className="quick-flow-card vse-start"><h1>Nodarbību grafiks</h1><p>{venueId?'Pieslēdzies, lai labotu savas vietas grafiku.':'Grafiks glabājas tavā kontā. Pēc pieslēgšanās pietiks ar vietas nosaukumu un adresi.'}</p>
  {!venueId&&<p>Gribi vispirms pamēģināt? <Link className="vse-link" href="/izmeginat">Atver testa kontu</Link></p>}<Authentication title={null} onSuccess={value=>saveSession(value)}/></div></section>;
 if(!venueId)return <VenueStart/>;
 if(loadError)return <section className="quick-flow"><div className="quick-flow-card"><h1>Nodarbību grafiks</h1><p role="alert">{loadError}</p>
  <div className="quick-flow-actions"><button type="button" className="button primary" onClick={load}>Mēģināt vēlreiz</button><Link className="button" href="/organizators">Manas norises vietas</Link></div></div></section>;
 if(!schedule)return <p role="status">Ielādē grafiku…</p>;

 const venues='/organizators?org='+venue.organization_id+'&panel=venues',isPublished=Boolean(published.at),changed=!isPublished||published.revision!==revision||saving==='waiting'||saving==='saving';
 const status=saving==='saving'||saving==='waiting'?'Saglabā…':saving==='failed'||saving==='conflict'?'Nav saglabāts':isPublished?(changed?'Ir nepublicētas izmaiņas':'Publicēts '+when(published.at)):revision?'Melnraksts saglabāts, redzi tikai tu':'';
 return <section className="vse" data-screen={preview?'preview':screen}>
  <header className="vse-head">
   <div><Link className="vse-back" href={venues}><Icon name="chevron-down" size={18}/> Manas norises vietas</Link><h1>Nodarbību grafiks</h1><p>{venue.name} · atkārtojas katru nedēļu</p></div>
   <div className="vse-head-actions"><span className={'vse-status'+(saving==='failed'||saving==='conflict'?' is-bad':isPublished&&!changed?' is-live':'')} role="status">{status}</span>
    <button type="button" className="button" onClick={()=>setPreview(!preview)}><Icon name={preview?'edit':'eye'} size={18}/> {preview?'Atpakaļ uz labošanu':'Priekšskatīt'}</button>
    <button type="button" className="button primary" disabled={busy||!changed||!venue.is_public||!hasEntries(schedule)} onClick={()=>publish(true)}>{busy?'Publicē…':isPublished?'Publicēt izmaiņas':'Publicēt grafiku'}</button></div>
  </header>
  {error&&<p className="meets-inline-error" role="alert">{error} {saving==='conflict'?<button type="button" className="vse-link" onClick={load}>Ielādēt jaunāko</button>:saving==='failed'&&<button type="button" className="vse-link" onClick={flush}>Mēģināt vēlreiz</button>}</p>}
  {!venue.is_public&&<p className="vse-note">Šī vieta ir privāta, tāpēc tai nav publiskas lapas. Lai publicētu grafiku, <Link href={'/registre-vietu?org='+venue.organization_id+'&edit='+venue.id}>publisko vietas profilu</Link>.</p>}
  {isPublished&&venue.is_public&&<p className="vse-note"><Link href={'/vietas/'+venue.id} target="_blank">Atvērt vietas lapu ↗</Link> <Link href={'/vietas/'+venue.id+'/druka'} target="_blank">Drukāt grafiku ↗</Link> <button type="button" className="vse-link" disabled={busy} onClick={()=>publish(false)}>Noņemt grafiku no lapas</button></p>}
  {preview?<div className="vse-preview"><p className="vse-note">Tā grafiku redzēs apmeklētāji pēc publicēšanas.</p>{hasEntries(schedule)?<VenueSchedule schedule={publicSchedule(schedule)} today={rigaTodayIso()} place={venue}/>:<p className="vse-empty">Grafikā vēl nav ierakstu.</p>}</div>:<>
   <ScheduleSettings schedule={schedule} onChange={change} onDone={()=>setScreen('week')}/>
   <div className="vse-cols">
    <ScheduleWeek schedule={schedule} hall={hall} onHall={chooseHall} form={form} onChange={change} onOpen={open} onSettings={()=>show('settings')}/>
    <ScheduleEntry key={form?form.stamp:'none'} schedule={schedule} form={form} onForm={setForm} onChange={change} onClose={close} onHall={setHall}/>
   </div></>}
 </section>;
}
