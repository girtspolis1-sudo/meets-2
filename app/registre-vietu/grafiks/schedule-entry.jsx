'use client';
import {useState} from 'react';
import Icon from '../../components/line-icon.jsx';
import {DAY_ON,LIMITS,WEEK,findPerson,fromMinutes,isTime,itemTitle,overlap,personOf,removeEntry,saveEntry,toMinutes} from '../../../lib/venue-schedule.js';
import {DayButtons,Segment} from './schedule-settings.jsx';

let stamp=0;
const NOBODY={name:'',phone:'',email:'',phone_public:true,email_public:false};
// What the form edits: a copy of an entry and of its person's contacts, or a new entry.
export function entryForm(schedule,item,more={}){
 const {key:_,...contact}=(item&&personOf(schedule,item))||{key:'',...NOBODY};
 return {key:'',hall:'',days:[],from:'',to:'',title:'',description:'',reserved:false,...(item||{}),...more,contact,stamp:++stamp};
}

export default function ScheduleEntry({schedule,form,onForm,onChange,onClose,onHall}){
 const [error,setError]=useState('');
 if(!form)return <aside className="vse-form is-empty"><h2>Izvēlies ierakstu</h2><p>Spied uz ieraksta, lai to labotu, vai uz brīva laika grafikā, lai pievienotu jaunu.</p></aside>;
 const edit=patch=>{onForm({...form,...patch,saved:false});setError('');};
 const editContact=patch=>edit({contact:{...form.contact,...patch}});
 function setName(name){
  // A known name brings its contacts; another name starts with empty ones.
  const known=findPerson(schedule,name),was=findPerson(schedule,form.contact.name);
  editContact(known?{...known,name}:was?{...NOBODY,name}:{name});
 }
 const clash=form.days.length?overlap(schedule,form):null;
 function save(e){
  e?.preventDefault();
  try{
   const {key:_,...contact}=form.contact;
   const next=saveEntry(schedule,form,contact);
   if(!onChange(next.schedule))return;
   const item=next.schedule.items.find(i=>i.key===next.key);
   onHall(item.hall);
   if(window.matchMedia('(max-width:900px)').matches)onClose();
   else onForm({...entryForm(next.schedule,item),stamp:form.stamp,saved:true});
  }catch(problem){setError(problem.message);}
 }
 function remove(){if(window.confirm('Dzēst ierakstu «'+itemTitle(form)+'»?')&&onChange(removeEntry(schedule,form.key)))onClose();}
 function duplicate(){
  const length=toMinutes(form.to)-toMinutes(form.from),from=toMinutes(form.to);
  onForm({...form,key:'',saved:false,from:form.to,to:fromMinutes(Math.min(from+length,23*60+59)),stamp:++stamp});
 }
 const contact=form.contact;
 return <aside className="vse-form" aria-label="Ieraksts"><form onSubmit={save} noValidate>
  <div className="vse-phonebar"><button type="button" onClick={onClose} aria-label="Atpakaļ uz grafiku"><Icon name="chevron-down" size={22}/></button><strong>{form.key?'Labot ierakstu':'Jauns ieraksts'}</strong></div>
  <div className="vse-form-body">
   <div className="vse-form-head"><h2>{form.key?'Labot ierakstu':'Jauns ieraksts'}</h2><button type="button" className="vse-close" aria-label="Aizvērt ierakstu" onClick={onClose}><Icon name="close" size={18}/></button></div>
   <Segment label="Ieraksta veids" options={[[false,'Nodarbība'],[true,'Rezervēts']]} value={form.reserved} onChoose={reserved=>edit({reserved})}/>
   <label className="vse-field">{form.reserved?'Kam rezervēts':'Nosaukums'}<input value={form.title} maxLength={LIMITS.title} placeholder={form.reserved?'Piemēram, skolas grupai':'Piemēram, Fit Pilates'} onChange={e=>edit({title:e.target.value})}/>
    {form.reserved&&<small>Redzi tikai tu. Apmeklētājs redz «Rezervēts».</small>}</label>
   {!form.reserved&&<label className="vse-field"><span>Īss apraksts<small>nav obligāts, vēl {LIMITS.description-form.description.length} zīmes</small></span><textarea rows={3} value={form.description} maxLength={LIMITS.description} placeholder="Kam domāts, ko ņemt līdzi, cena" onChange={e=>edit({description:e.target.value})}/></label>}
   {schedule.halls.length>1&&<div className="vse-field"><span>Kurā zālē</span><div className="vse-chips is-small" role="group" aria-label="Kurā zālē">{schedule.halls.map(h=><button key={h.key} type="button" aria-pressed={form.hall===h.key} onClick={()=>edit({hall:h.key})}>{h.name}</button>)}</div></div>}
   <div className="vse-field"><span>Katru nedēļu</span><DayButtons label="Dienas, kad notiek" days={WEEK} value={form.days} onToggle={d=>edit({days:form.days.includes(d)?form.days.filter(x=>x!==d):[...form.days,d].sort((a,b)=>a-b)})}/></div>
   <div className="vse-times"><label className="vse-field">No<input type="time" value={form.from} onChange={e=>edit({from:e.target.value})}/></label><label className="vse-field">Līdz<input type="time" value={form.to} onChange={e=>edit({to:e.target.value})}/></label></div>
   {clash&&<p className="vse-warning" role="status"><Icon name="alert" size={18}/><span>Pārklājas ar «{itemTitle(clash.other)}» {DAY_ON[clash.day]} {clash.other.from}–{clash.other.to}.</span></p>}
   {!form.reserved&&<div className="vse-person">
    <label className="vse-field"><span>Atbildīgais<small>nav obligāts</small></span><input list="vse-people" autoComplete="off" value={contact.name} maxLength={LIMITS.name} placeholder="Vārds" onChange={e=>setName(e.target.value)}/></label>
    <datalist id="vse-people">{schedule.people.map(p=><option key={p.key} value={p.name}/>)}</datalist>
    {contact.name.trim()&&<>
     <div className="vse-field"><div><label htmlFor="vse-phone">Telefons</label><label className="vse-check"><input type="checkbox" checked={contact.phone_public} aria-label="Rādīt telefonu lapā" onChange={e=>editContact({phone_public:e.target.checked})}/>Rādīt lapā</label></div><input id="vse-phone" type="tel" value={contact.phone} maxLength={30} placeholder="+371" onChange={e=>editContact({phone:e.target.value})}/></div>
     <div className="vse-field"><div><label htmlFor="vse-email">E-pasts</label><label className="vse-check"><input type="checkbox" checked={contact.email_public} aria-label="Rādīt e-pastu lapā" onChange={e=>editContact({email_public:e.target.checked})}/>Rādīt lapā</label></div><input id="vse-email" type="email" value={contact.email} maxLength={254} placeholder="vards@epasts.lv" onChange={e=>editContact({email:e.target.value})}/></div>
     <p>Vārds ir redzams grafikā, tāpēc saskaņo to ar cilvēku. Kontakti der visiem viņa ierakstiem, un meets.lv uz tiem neko nesūta automātiski.</p></>}
   </div>}
   {error&&<p className="meets-inline-error" role="alert">{error}</p>}
   {form.key&&<div className="vse-form-more"><button type="button" className="button" disabled={!isTime(form.from)||!isTime(form.to)} onClick={duplicate}>Dublēt</button><button type="button" className="button is-danger" onClick={remove}>Dzēst</button></div>}
  </div>
  <div className="vse-form-foot">{form.saved?<button type="button" className="button is-saved" onClick={onClose}><Icon name="check" size={18}/> <span role="status">Ieraksts saglabāts</span></button>:<button type="submit" className="button primary">Saglabāt ierakstu</button>}</div>
 </form></aside>;
}
