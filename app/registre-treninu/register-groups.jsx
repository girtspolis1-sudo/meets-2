'use client';
import {useState} from 'react';
import Icon from '../components/line-icon.jsx';
import {LIMITS,clashOf,count,membersOf} from '../../lib/training-register.js';
import {DAY_NAMES,DAY_SHORT,WEEK} from '../../lib/venue-schedule.js';
import {EntryHead} from './register-sheet.jsx';

export function GroupList({register,open,onOpen}){
 return <><div className="trn-bar"><h2>Grupas</h2><button type="button" className="button primary" onClick={()=>onOpen('')}><Icon name="plus" size={18}/> Pievienot grupu</button></div>
  {register.groups.length?<ul className="trn-card trn-list">{register.groups.map(g=><li key={g.id}><button type="button" className="trn-row is-group" aria-pressed={open?.kind==='group'&&open.id===g.id} onClick={()=>onOpen(g.id)}>
   <i className={'trn-c'+g.colour}/><span><strong>{g.name}</strong><small>{g.coach||'Treneris nav norādīts'}</small></span><span><b>{g.hall}</b><small>{g.place}</small></span>
   <span><b>{g.days.map(d=>DAY_SHORT[d]).join(', ')}</b><small>{g.from}–{g.to}</small></span><span><small>{count(membersOf(register,g.id).length,'dalībnieks','dalībnieki')}</small></span></button></li>)}</ul>
  :<p className="trn-card trn-none">Vēl nav nevienas grupas. Pievieno pirmo, un tā parādīsies kalendārā.</p>}
  <p className="vse-hint is-shown">Grupa kalendārā atkārtojas katru nedēļu. Svētku dienās treniņu nav.</p></>;
}
const NEW={name:'',place:'',hall:'',description:'',coach:'',days:[],from:'17:00',to:'18:00'};
const Options=({id,values})=><datalist id={id}>{[...new Set(values.filter(Boolean))].map(v=><option key={v} value={v}/>)}</datalist>;
export function GroupForm({register,id,onSave,onDelete,onClose}){
 const [form,setForm]=useState(()=>({...NEW,...register.groups.find(g=>g.id===id),id})),[error,setError]=useState('');
 const edit=patch=>{setForm(f=>({...f,...patch}));setError('');},field=key=>({value:form[key],onChange:e=>edit({[key]:e.target.value})}),clash=clashOf(register,form);
 async function save(e){e.preventDefault();try{await onSave(id,form);}catch(problem){setError(problem.message);}}
 async function remove(){if(window.confirm('Dzēst grupu «'+form.name+'» kopā ar tās apmeklējuma vēsturi?'))try{await onDelete(id);}catch(problem){setError(problem.message);}}
 const title=id?'Labot grupu':'Jauna grupa';
 return <aside className="vse-form" aria-label={title}><form onSubmit={save} noValidate><div className="vse-form-body"><EntryHead title={title} onClose={onClose}/>
   <label className="vse-field">Nosaukums<input {...field('name')} maxLength={LIMITS.name} placeholder="Piemēram, Futbols U10"/></label>
   <label className="vse-field">Lokācija<input {...field('place')} maxLength={LIMITS.place} list="trn-places" autoComplete="off" placeholder="Vieta un adrese"/></label><Options id="trn-places" values={register.groups.map(g=>g.place)}/>
   <label className="vse-field">Objekts<input {...field('hall')} maxLength={LIMITS.hall} list="trn-hall-names" autoComplete="off" placeholder="Zāle, laukums, baseins"/></label><Options id="trn-hall-names" values={register.groups.map(g=>g.hall)}/>
   <label className="vse-field"><span>Apraksts<small>nav obligāts</small></span><textarea rows={2} {...field('description')} maxLength={LIMITS.description} placeholder="Kam domāts, ko ņemt līdzi"/></label>
   <div className="vse-field"><span>Katru nedēļu</span><div className="vse-daybuttons" role="group" aria-label="Dienas">{WEEK.map(d=><button key={d} type="button" aria-label={DAY_NAMES[d]} aria-pressed={form.days.includes(d)} onClick={()=>edit({days:form.days.includes(d)?form.days.filter(x=>x!==d):[...form.days,d].sort()})}>{DAY_SHORT[d]}</button>)}</div></div>
   <div className="vse-times"><label className="vse-field">No<input type="time" {...field('from')}/></label><label className="vse-field">Līdz<input type="time" {...field('to')}/></label></div>
   <label className="vse-field"><span>Treneris<small>nav obligāts</small></span><input {...field('coach')} maxLength={LIMITS.coach} list="trn-coaches" autoComplete="off"/></label><Options id="trn-coaches" values={register.groups.map(g=>g.coach)}/>
   {clash&&<p className="vse-warning" role="status"><Icon name="alert" size={18}/><span>Objekts šajā laikā jau ir aizņemts: «{clash.name}», {clash.days.map(d=>DAY_SHORT[d]).join(', ')} {clash.from}–{clash.to}.</span></p>}
   {error&&<p className="meets-inline-error" role="alert">{error}</p>}
   {id&&<button type="button" className="button is-danger" onClick={remove}>Dzēst grupu</button>}
  </div><div className="vse-form-foot"><button className="button primary">Saglabāt un rādīt kalendārā</button></div></form></aside>;
}
