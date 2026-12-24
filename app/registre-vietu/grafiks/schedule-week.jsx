'use client';
import {useState} from 'react';
import Icon from '../../components/line-icon.jsx';
import {DAY_NAMES,DAY_ON,DAY_SHORT,LIMITS,entriesOn,freeGaps,fromMinutes,hallName,hoursOf,itemTitle,lanes,nextKey,personOf,removeHall,toMinutes} from '../../../lib/venue-schedule.js';
import {entryForm} from './schedule-entry.jsx';

const PX=1.15; // pixels per minute: a 45-minute class has room for two lines

function Halls({schedule,hall,onHall,onChange}){
 const [edit,setEdit]=useState(null); // {key?,name}
 const busy=edit?.key?schedule.items.filter(i=>i.hall===edit.key).length:0;
 function save(e){
  e.preventDefault();
  const name=edit.name.trim();if(!name)return;
  const key=edit.key||nextKey(schedule.halls,'h');
  const halls=edit.key?schedule.halls.map(h=>h.key===key?{key,name}:h):[...schedule.halls,{key,name}];
  if(onChange({...schedule,halls})){if(!edit.key)onHall(key);setEdit(null);}
 }
 function remove(){
  if(busy&&!window.confirm('Dzēst zāli «'+edit.name+'» kopā ar tās ierakstiem ('+busy+')?'))return;
  const next=removeHall(schedule,edit.key);
  if(onChange(next)){onHall(next.halls[0].key);setEdit(null);}
 }
 return <div className="vse-halls"><div className="vse-chips" role="group" aria-label="Zāle">
   {schedule.halls.map(h=><button key={h.key} type="button" aria-pressed={h.key===hall} onClick={()=>onHall(h.key)}>{h.name}</button>)}
   <button type="button" className="is-tool" aria-label={'Labot zāli: '+hallName(schedule,hall)} onClick={()=>setEdit({key:hall,name:hallName(schedule,hall)})}><Icon name="edit" size={16}/></button>
   {schedule.halls.length<LIMITS.halls&&<button type="button" className="is-tool" onClick={()=>setEdit({name:''})}><Icon name="plus" size={16}/> Pievienot zāli</button>}</div>
  {edit&&<form className="vse-halledit" onSubmit={save}><label>{edit.key?'Zāles nosaukums':'Jaunas zāles nosaukums'}<input autoFocus value={edit.name} maxLength={LIMITS.hall} placeholder="Piemēram, Baseins" onChange={e=>setEdit({...edit,name:e.target.value})}/></label>
   <button className="button primary" type="submit" disabled={!edit.name.trim()}>Saglabāt</button>{edit.key&&schedule.halls.length>1&&<button type="button" className="button is-danger" onClick={remove}>Dzēst zāli</button>}<button type="button" className="button" onClick={()=>setEdit(null)}>Atcelt</button></form>}
 </div>;
}

export default function ScheduleWeek({schedule,hall,onHall,form,onChange,onOpen,onSettings}){
 const [day,setDay]=useState(schedule.days[0]);
 const step=schedule.step,days=schedule.days,active=days.includes(day)?day:days[0];
 const list=days.flatMap(d=>entriesOn(schedule,d,hall));
 const from=Math.min(...days.map(d=>toMinutes(hoursOf(schedule,d)[0])),...list.map(i=>toMinutes(i.from)));
 const to=Math.max(...days.map(d=>toMinutes(hoursOf(schedule,d)[1])),...list.map(i=>toMinutes(i.to)));
 const rows=[];for(let t=from;t<to;t+=step)rows.push(t);
 const y=minutes=>(minutes-from)*PX;
 const add=(d,start,end)=>onOpen(entryForm(schedule,null,{hall,days:[d],from:fromMinutes(start),to:fromMinutes(Math.min(end,23*60+59))}));
 // A new class not saved yet is drawn where it will be.
 const ghost=form&&!form.key&&form.hall===hall&&form.from<form.to?form:null;
 return <section className="vse-week" aria-label="Nedēļas grafiks">
  <div className="vse-phonebar is-week"><strong>Ieraksti</strong><button type="button" className="vse-link" onClick={onSettings}>Iestatījumi</button></div>
  <Halls schedule={schedule} hall={hall} onHall={onHall} onChange={onChange}/>
  <p className="vse-hint">Spied uz brīva laika, lai pievienotu ierakstu.</p>
  <div className="vse-card"><div className="vse-grid">
   <div className="vse-heads">{days.map(d=><strong key={d}>{DAY_NAMES[d]}</strong>)}</div>
   <div className="vse-body" style={{height:(to-from)*PX}}>
    {rows.map((t,i)=><div key={t} className={'vse-line'+(i?'':' is-first')} style={{top:y(t)}}>{(step*PX>=22||(t-from)%60===0)&&<time>{fromMinutes(t)}</time>}</div>)}
    <div className="vse-days">{days.map(d=>{
     const [open,close]=hoursOf(schedule,d).map(toMinutes),cells=[];
     for(let t=open;t+15<=close;t+=step)cells.push(t);
     return <div key={d}>
      {open>from&&<i className="vse-off" style={{top:0,height:y(open)}}/>}{close<to&&<i className="vse-off" style={{top:y(close),bottom:0}}/>}
      {cells.map(t=><button key={t} type="button" className="vse-cell" tabIndex={-1} aria-label={'Pievienot '+DAY_ON[d]+' '+fromMinutes(t)} style={{top:y(t),height:Math.min(step,close-t)*PX}} onClick={()=>add(d,t,t+Math.max(step,step<45?60:step))}>+</button>)}
      {lanes(entriesOn(schedule,d,hall)).map(({item:e,lane,lanes:n})=><button key={e.key} type="button" aria-pressed={form?.key===e.key} className={'vse-block'+(e.reserved?' is-reserved':'')}
       style={{top:y(toMinutes(e.from))+1,height:Math.max(18,(toMinutes(e.to)-toMinutes(e.from))*PX-2),left:lane/n*100+'%',width:100/n+'%'}} onClick={()=>onOpen(entryForm(schedule,e))}
       aria-label={itemTitle(e)+', '+DAY_ON[d]+' '+e.from+'–'+e.to}><strong>{itemTitle(e)}</strong><span>{e.from}–{e.to}{personOf(schedule,e)?' · '+personOf(schedule,e).name:e.reserved&&e.title?' · '+e.title:''}</span></button>)}
      {ghost?.days.includes(d)&&<div className="vse-block is-new" style={{top:y(toMinutes(ghost.from))+1,height:(toMinutes(ghost.to)-toMinutes(ghost.from))*PX-2,left:0,width:'100%'}}><strong>{ghost.title||'Jauns ieraksts'}</strong><span>{ghost.from}–{ghost.to}</span></div>}
     </div>;
    })}</div>
   </div>
  </div></div>
  <button type="button" className="button vse-addentry" onClick={()=>add(active,toMinutes(hoursOf(schedule,active)[0]),toMinutes(hoursOf(schedule,active)[0])+60)}><Icon name="plus" size={16}/> Pievienot ierakstu</button>

  <div className="vse-agenda">
   <div className="vse-strip" role="group" aria-label="Diena">{days.map(d=><button key={d} type="button" aria-pressed={d===active} aria-label={DAY_NAMES[d]} onClick={()=>setDay(d)}>{DAY_SHORT[d]}</button>)}</div>
   <h2>{DAY_NAMES[active]}</h2>
   <ul>{[...entriesOn(schedule,active,hall).map(e=>({at:e.from,e})),...freeGaps(schedule,active,hall).map(g=>({at:g.from,g}))].sort((a,b)=>a.at.localeCompare(b.at)||(a.e?-1:1)).map(({e,g})=>e?
     <li key={e.key}><button type="button" className={'vse-entry'+(e.reserved?' is-reserved':'')} onClick={()=>onOpen(entryForm(schedule,e))}><span><b>{e.from}</b>{e.to}</span><span><strong>{itemTitle(e)}</strong>{personOf(schedule,e)?.name||(e.reserved&&e.title)||''}</span><Icon name="chevron-down" size={18}/></button></li>:
     <li key={'g'+g.from}><button type="button" className="vse-gap" onClick={()=>add(active,toMinutes(g.from),Math.min(toMinutes(g.from)+60,toMinutes(g.to)))}><span>{g.from}–{g.to} brīvs</span><b><Icon name="plus" size={16}/> Pievienot</b></button></li>)}</ul>
  </div>
 </section>;
}
