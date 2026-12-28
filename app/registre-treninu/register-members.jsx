'use client';
import {useState} from 'react';
import Icon from '../components/line-icon.jsx';
import {LIMITS,STATUS_LABEL,memberStats,records,sortedMembers} from '../../lib/training-register.js';
import {DAY_SHORT,dateLabel,weekday} from '../../lib/venue-schedule.js';
import {EntryHead} from './register-sheet.jsx';

export const effortText=n=>n==null?'–':n.toFixed(1).replace('.',',');
export const Percent=({value})=><span className="trn-percent"><b>{value==null?'–':value+'\u00a0%'}</b><i className="trn-track"><i style={{width:(value||0)+'%'}}/></i></span>;
export function GroupChips({register,value,onChange}){
 return <div className="vse-chips trn-scroll" role="group" aria-label="Grupa"><button type="button" aria-pressed={!value} onClick={()=>onChange('')}>Visas grupas</button>
  {register.groups.map(g=><button key={g.id} type="button" aria-pressed={value===g.id} onClick={()=>onChange(g.id)}>{g.name}</button>)}</div>;
}
export function MemberList({register,filter,onFilter,open,onOpen}){
 const query=filter.query.trim().toLocaleLowerCase('lv'),name=id=>register.groups.find(g=>g.id===id)?.name;
 const list=sortedMembers(register).filter(m=>(!filter.group||m.groups.includes(filter.group))&&m.name.toLocaleLowerCase('lv').includes(query));
 return <><div className="trn-bar"><h2>Dalībnieki</h2><button type="button" className="button primary" disabled={!register.groups.length} onClick={()=>onOpen('')}><Icon name="plus" size={18}/> Pievienot dalībnieku</button></div>
  {!register.groups.length?<p className="trn-card trn-none">Vispirms izveido grupu, kurai dalībniekus pievienot.</p>:<>
  <GroupChips register={register} value={filter.group} onChange={group=>onFilter({group})}/>
  <input type="search" value={filter.query} placeholder="Meklēt pēc vārda" aria-label="Meklēt dalībnieku" onChange={e=>onFilter({query:e.target.value})}/>
  {list.length?<ul className="trn-card trn-list">{list.map(m=>{const s=memberStats(records(register,{member:m.id}));return <li key={m.id}><button type="button" className="trn-row is-member" aria-pressed={open?.kind==='member'&&open.id===m.id} onClick={()=>onOpen(m.id)}>
   <span><strong>{m.name}</strong><small>{m.birth_year?m.birth_year+'. gads':'Gads nav norādīts'}</small></span><span><small>{m.groups.map(name).filter(Boolean).join(', ')||'Bez grupas'}</small></span><Percent value={s.percent}/><span><small>Attieksme {effortText(s.effort)}</small></span></button></li>;})}</ul>
  :<p className="trn-card trn-none">{query?'Neviens neatbilst meklētajam.':'Šeit vēl nav dalībnieku.'}</p>}</>}</>;
}
const TREND={up:'Pēdējos piecos treniņos attieksme ir augusi.',down:'Pēdējos piecos treniņos attieksme ir kritusies.'};
export function MemberForm({register,id,group,onSave,onDelete,onClose}){
 const member=register.members.find(m=>m.id===id);
 const [form,setForm]=useState(()=>({name:'',contact:'',note:'',groups:group?[group]:[],...member,birth_year:member?.birth_year||''})),[error,setError]=useState('');
 const edit=patch=>{setForm(f=>({...f,...patch}));setError('');},field=key=>({value:form[key],onChange:e=>edit({[key]:e.target.value})});
 const s=member&&memberStats(records(register,{member:id})),name=key=>register.groups.find(g=>g.id===key)?.name||'';
 async function save(e){e.preventDefault();try{await onSave(id,form);}catch(problem){setError(problem.message);}}
 async function remove(){if(window.confirm('Dzēst dalībnieku «'+member.name+'» kopā ar visu vēsturi?'))try{await onDelete(id);}catch(problem){setError(problem.message);}}
 return <aside className="vse-form" aria-label={member?.name||'Jauns dalībnieks'}><form onSubmit={save} noValidate><div className="vse-form-body"><EntryHead title={member?.name||'Jauns dalībnieks'} onClose={onClose}/>
   {s?.total>0&&<div className="trn-when"><p className="trn-sum"><span data-status="here">{s.here} bija</span><span data-status="late">{s.late} kavēja</span><span data-status="away">{s.away} nebija</span><span>Attieksme {effortText(s.effort)}</span></p>{s.trend&&<p>{TREND[s.trend]}</p>}</div>}
   <label className="vse-field"><span>Vārds<small>pietiek ar vārdu un iniciāli</small></span><input {...field('name')} maxLength={LIMITS.name} autoComplete="off"/></label>
   <div className="vse-times"><label className="vse-field">Dzimšanas gads<input {...field('birth_year')} inputMode="numeric" maxLength={4} autoComplete="off"/></label><label className="vse-field">Kontakts<input {...field('contact')} maxLength={LIMITS.contact} autoComplete="off" placeholder="Tālrunis"/></label></div>
   <div className="vse-field"><span>Grupas</span><div className="vse-chips is-small" role="group" aria-label="Grupas">{register.groups.map(g=><button key={g.id} type="button" aria-pressed={form.groups.includes(g.id)} onClick={()=>edit({groups:form.groups.includes(g.id)?form.groups.filter(x=>x!==g.id):[...form.groups,g.id]})}>{g.name}</button>)}</div></div>
   <label className="vse-field"><span>Piezīme<small>nav obligāta</small></span><textarea rows={2} {...field('note')} maxLength={LIMITS.note}/></label>
   {error&&<p className="meets-inline-error" role="alert">{error}</p>}
   {s?.total>0&&<div className="trn-history"><h3>Pēdējie treniņi</h3><ul>{s.last.slice(0,10).map(r=><li key={r.group+r.date}><strong><span>{DAY_SHORT[weekday(r.date)]}, {dateLabel(r.date)}</span><span>{STATUS_LABEL[r.status]}{r.effort?', attieksme '+r.effort:''}</span></strong><small>{[name(r.group),r.reason,r.note].filter(Boolean).join(' · ')}</small></li>)}</ul></div>}
   {member&&<button type="button" className="button is-danger" onClick={remove}>Dzēst dalībnieku</button>}
  </div><div className="vse-form-foot"><button className="button primary">Saglabāt</button></div></form></aside>;
}
