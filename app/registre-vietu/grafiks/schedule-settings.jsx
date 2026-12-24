'use client';
import {useState} from 'react';
import Icon from '../../components/line-icon.jsx';
import {addIsoDays,rigaTodayIso} from '../../../lib/event-date.js';
import {DAY_NAMES,DAY_SHORT,STEPS,WEEK,dateLabel,hoursOf,nextHolidays} from '../../../lib/venue-schedule.js';

export function Segment({label,options,value,onChoose}){
 return <div className="vse-segment" role="group" aria-label={label}>{options.map(([key,name])=><button key={key} type="button" aria-pressed={value===key} onClick={()=>onChoose(key)}>{name}</button>)}</div>;
}
export function DayButtons({label,days,value,onToggle}){
 return <div className="vse-daybuttons" role="group" aria-label={label}>{days.map(d=><button key={d} type="button" aria-pressed={value.includes(d)} aria-label={DAY_NAMES[d]} onClick={()=>onToggle(d)}>{DAY_SHORT[d]}</button>)}</div>;
}
// A pair of times. Both are given on only when they make sense (from before to).
export function HourRange({value,onChange,label}){
 const [draft,setDraft]=useState(value),[seen,setSeen]=useState(value.join());
 if(seen!==value.join()){setSeen(value.join());setDraft(value);}
 function edit(i,v){const next=draft.map((x,j)=>j===i?v:x);setDraft(next);if(next[0]&&next[1]&&next[0]<next[1])onChange(next);}
 const bad=draft[0]&&draft[1]&&draft[0]>=draft[1];
 return <div className={'vse-range'+(bad?' is-bad':'')}>
  <input type="time" value={draft[0]} aria-label={label+', no'} aria-invalid={bad||undefined} onChange={e=>edit(0,e.target.value)}/><span aria-hidden="true">–</span>
  <input type="time" value={draft[1]} aria-label={label+', līdz'} aria-invalid={bad||undefined} onChange={e=>edit(1,e.target.value)}/>
 </div>;
}

// Laika solis, dienas, aktīvās stundas un slēgtās dienas.
export default function ScheduleSettings({schedule,onChange,onDone}){
 const [date,setDate]=useState('');
 const today=rigaTodayIso(),hours=schedule.hours,off=WEEK.filter(d=>!schedule.days.includes(d));
 const hidden=schedule.items.filter(i=>!i.days.some(d=>schedule.days.includes(d))).length;
 const closed=schedule.closed.filter(d=>d>=today),holidays=nextHolidays(schedule,today,3);
 function toggleDay(d){
  const days=schedule.days.includes(d)?schedule.days.filter(x=>x!==d):[...schedule.days,d].sort((a,b)=>a-b);
  onChange({...schedule,days});
 }
 function setMode(mode){
  // Own hours start from the common ones, so nothing jumps when switching.
  const each=mode==='each'?Object.fromEntries(WEEK.map(d=>[d,hours.each[d]||hours.all])):hours.each;
  onChange({...schedule,hours:{...hours,mode,each}});
 }
 function addDate(){
  if(!date)return;
  // Dates of the past year are not needed any more.
  onChange({...schedule,closed:[...new Set([...schedule.closed.filter(d=>d>addIsoDays(today,-31)),date])].sort()});setDate('');
 }
 return <section className="vse-settings" aria-label="Grafika iestatījumi">
  <div className="vse-phonebar"><button type="button" onClick={onDone} aria-label="Atpakaļ uz grafiku"><Icon name="chevron-down" size={22}/></button><strong>Grafika iestatījumi</strong></div>
  <div className="vse-setting"><h2>Laika solis</h2><Segment label="Laika solis" options={STEPS.map(s=>[s,s+' min'])} value={schedule.step} onChoose={step=>onChange({...schedule,step})}/><p>Cik gara ir viena rindiņa grafikā.</p></div>
  <div className="vse-setting"><h2>Dienas</h2><DayButtons label="Atvērtās dienas" days={WEEK} value={schedule.days} onToggle={toggleDay}/>
   <p>{off.length?'Izslēgts: '+off.map(d=>DAY_NAMES[d].toLocaleLowerCase('lv')).join(', ')+'.':'Atvērts visas dienas.'}{hidden>0&&<b> {hidden===1?'Viens ieraksts':hidden+' ieraksti'} izslēgtajās dienās nav redzami.</b>}</p></div>
  <div className="vse-setting"><h2>Aktīvās stundas</h2><Segment label="Aktīvās stundas" options={[['all','Visām dienām'],['each','Katrai dienai']]} value={hours.mode} onChoose={setMode}/>
   {hours.mode==='all'?<HourRange label="Aktīvās stundas" value={hours.all} onChange={all=>onChange({...schedule,hours:{...hours,all}})}/>:
    <ul className="vse-each">{schedule.days.map(d=><li key={d}><span>{DAY_NAMES[d]}</span><HourRange label={DAY_NAMES[d]} value={hoursOf(schedule,d)} onChange={range=>onChange({...schedule,hours:{...hours,each:{...hours.each,[d]:range}}})}/></li>)}</ul>}</div>
  <div className="vse-setting"><h2>Slēgtās dienas</h2>
   <label className="vse-check"><input type="checkbox" checked={schedule.holidays} onChange={e=>onChange({...schedule,holidays:e.target.checked})}/>Slēgts valsts svētkos</label>
   {schedule.holidays&&holidays.length>0&&<p>Tuvākie: {holidays.map(h=>dateLabel(h.iso)).join(', ')}.</p>}
   {closed.length>0&&<ul className="vse-dates">{closed.map(d=><li key={d}>{dateLabel(d)}<button type="button" aria-label={'Noņemt '+dateLabel(d)} onClick={()=>onChange({...schedule,closed:schedule.closed.filter(x=>x!==d)})}><Icon name="close" size={14}/></button></li>)}</ul>}
   <div className="vse-adddate"><input type="date" min={today} value={date} aria-label="Slēgta diena" onChange={e=>setDate(e.target.value)}/><button type="button" className="button" disabled={!date} onClick={addDate}><Icon name="plus" size={16}/> Pievienot</button></div></div>
  <div className="vse-phonefoot"><button type="button" className="button primary" onClick={onDone}>Tālāk uz ierakstiem</button></div>
 </section>;
}
