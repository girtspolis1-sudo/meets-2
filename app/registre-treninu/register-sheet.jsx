'use client';
import {useState} from 'react';
import Icon from '../components/line-icon.jsx';
import {EFFORT,LIMITS,REASONS,STATUSES,markOf,membersOf} from '../../lib/training-register.js';
import {DAY_NAMES,dateLabel,weekday} from '../../lib/venue-schedule.js';

// Heading of an entry: a back row on a phone, a title with "×" on a wide screen.
export function EntryHead({title,onClose,back='Atpakaļ'}){
 return <><div className="vse-phonebar"><button type="button" onClick={onClose} aria-label={back}><Icon name="chevron-down" size={22}/></button><strong>{title}</strong></div>
  <div className="vse-form-head"><h2>{title}</h2><button type="button" className="vse-close" aria-label="Aizvērt" onClick={onClose}><Icon name="close" size={18}/></button></div></>;
}
function Person({member,mark,onMark}){
 const [note,setNote]=useState(mark.note),[writing,setWriting]=useState(Boolean(mark.note));
 const set=patch=>onMark(member.id,{...mark,note,...patch});
 return <li><div className="trn-person"><strong>{member.name}</strong>{!writing&&<button type="button" className="vse-link" onClick={()=>setWriting(true)}>Komentārs</button>}</div>
  <div className="trn-status" role="group" aria-label={'Apmeklējums: '+member.name}>{STATUSES.map(([key,label])=><button key={key} type="button" data-status={key} aria-pressed={mark.status===key} onClick={()=>set({status:mark.status===key?'':key})}>{label}</button>)}</div>
  {mark.status==='away'&&<div className="vse-chips is-small" role="group" aria-label="Iemesls">{REASONS.map(r=><button key={r} type="button" aria-pressed={mark.reason===r} onClick={()=>set({reason:mark.reason===r?'':r})}>{r}</button>)}</div>}
  {mark.status&&mark.status!=='away'&&<div className="trn-effort"><div role="group" aria-label={'Attieksme: '+member.name}>{[1,2,3,4,5].map(n=><button key={n} type="button" className={n<=mark.effort?'is-on':undefined} aria-pressed={mark.effort===n} aria-label={n+', '+EFFORT[n]} onClick={()=>set({effort:mark.effort===n?0:n})}>{n}</button>)}</div><span>{EFFORT[mark.effort]||'Attieksme'}</span></div>}
  {writing&&<input value={note} maxLength={LIMITS.note} autoFocus={!mark.note} placeholder="Komentārs par treniņu" aria-label={'Komentārs: '+member.name} onChange={e=>setNote(e.target.value)} onBlur={()=>{if(note!==mark.note)set({});}}/>}
 </li>;
}
export default function RegisterSheet({register,group:id,date,today,onMark,onClose,onMembers}){
 const group=register.groups.find(g=>g.id===id);
 if(!group)return null;
 const list=membersOf(register,id),marks=list.map(m=>markOf(register,id,date,m.id)),of=s=>marks.filter(m=>m.status===s).length,left=of(''),future=date>today;
 const save=(member,mark)=>onMark([{group:id,date,member,mark}]);
 const others=()=>onMark(list.filter((m,i)=>!marks[i].status).map(m=>({group:id,date,member:m.id,mark:{...markOf(register,id,date,m.id),status:'here'}})));
 return <aside className="vse-form trn-sheet" aria-label={'Treniņš: '+group.name}>
  <div className="vse-form-body"><EntryHead title={group.name} onClose={onClose} back="Atpakaļ uz kalendāru"/>
   <div className="trn-when"><p><strong>{DAY_NAMES[weekday(date)]}, {dateLabel(date)}, {group.from}–{group.to}</strong></p><p>{group.hall} · {group.place}</p>{group.description&&<p>{group.description}</p>}
    {!future&&list.length>0&&<p className="trn-sum"><span data-status="here">{of('here')} bija</span><span data-status="late">{of('late')} kavēja</span><span data-status="away">{of('away')} nebija</span>{left>0&&<span>{left} neatzīmēti</span>}</p>}</div>
   {!list.length?<div className="trn-none"><p>Grupā vēl nav dalībnieku.</p><button type="button" className="button" onClick={onMembers}>Pievienot dalībniekus</button></div>
   :future?<p className="trn-none">Šis treniņš vēl nav bijis. Apmeklējumu varēs atzīmēt {dateLabel(date)}. Grupā: {list.map(m=>m.name).join(', ')}.</p>
   :<ul className="trn-people">{list.map((m,i)=><Person key={m.id} member={m} mark={marks[i]} onMark={save}/>)}</ul>}
  </div>
  {!future&&list.length>0&&<div className="vse-form-foot trn-foot">{left>0&&<button type="button" className="button" onClick={others}>Pārējie bija</button>}<button type="button" className="button primary" onClick={onClose}>Gatavs</button></div>}
 </aside>;
}
