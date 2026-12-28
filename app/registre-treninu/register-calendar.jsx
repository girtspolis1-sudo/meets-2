'use client';
import Icon from '../components/line-icon.jsx';
import {count,hallsOf,holidayOn,membersOf,occupancy,progress,sessionsOn,weekDays} from '../../lib/training-register.js';
import {DAY_NAMES,DAY_SHORT,dateLabel,fromMinutes,lanes,toMinutes,weekLabel,weekStart} from '../../lib/venue-schedule.js';
import {addIsoDays} from '../../lib/event-date.js';

const PX=1.2;
const hours=minutes=>String(Math.round(minutes/6)/10).replace('.',',')+'\u00a0h';
function Marked({register,group,date,today}){
 if(date>today)return count(membersOf(register,group.id).length,'dalībnieks','dalībnieki');
 const {done,total}=progress(register,group,date);
 return !total?'Nav dalībnieku':done===total?'Atzīmēts':done?'Atzīmēti '+done+' no '+total:'Nav atzīmēts';
}
export default function RegisterCalendar({register,today,week,onWeek,day,onDay,hall,onHall,open,onOpen}){
 const days=weekDays(week),lists=days.map(d=>sessionsOn(register,d,hall)),all=lists.flat(),halls=hallsOf(register);
 const from=Math.floor(Math.min(16*60,...all.map(g=>toMinutes(g.from)))/60)*60,to=Math.ceil(Math.max(20*60,...all.map(g=>toMinutes(g.to)))/60)*60;
 const rows=[];for(let t=from;t<=to;t+=60)rows.push(t);
 const chosen=(g,d)=>open?.kind==='sheet'&&open.group===g.id&&open.date===d,date=days[day-1],list=lists[day-1];
 return <>
  <div className="trn-weekbar"><h2>{weekLabel(week)}</h2><div>
   <button type="button" className="button is-prev" aria-label="Iepriekšējā nedēļa" onClick={()=>onWeek(addIsoDays(week,-7))}><Icon name="chevron-down" size={20}/></button>
   <button type="button" className="button" onClick={()=>onWeek(weekStart(today))}>Šonedēļ</button>
   <button type="button" className="button is-next" aria-label="Nākamā nedēļa" onClick={()=>onWeek(addIsoDays(week,7))}><Icon name="chevron-down" size={20}/></button></div></div>
  {halls.length>1&&<div className="vse-chips trn-scroll" role="group" aria-label="Objekts"><button type="button" aria-pressed={!hall} onClick={()=>onHall('')}>Visi objekti</button>
   {halls.map(h=><button key={h.key} type="button" aria-pressed={hall===h.key} onClick={()=>onHall(h.key)}>{h.hall}</button>)}</div>}
  <div className="vse-card"><div className="vse-grid">
   <div className="vse-heads">{days.map((d,i)=><strong key={d} className={d===today?'is-today':undefined}>{DAY_NAMES[i+1]}<small>{d===today?'Šodien':dateLabel(d)}</small></strong>)}</div>
   <div className="vse-body" style={{height:(to-from)*PX}}>
    {rows.map((t,i)=><div key={t} className={'vse-line'+(i?'':' is-first')} style={{top:(t-from)*PX}}><time>{fromMinutes(t)}</time></div>)}
    <div className="vse-days">{days.map((d,i)=><div key={d}>{holidayOn(d)&&<span className="trn-holiday">{holidayOn(d)}</span>}
     {lanes(lists[i]).map(({item:g,lane,lanes:n})=><button key={g.id} type="button" title={g.name+', '+g.from+'–'+g.to+', '+g.hall} className={'vse-block trn-c'+g.colour} aria-pressed={chosen(g,d)} onClick={()=>onOpen(g.id,d)}
      style={{top:(toMinutes(g.from)-from)*PX+1,height:Math.max(44,(toMinutes(g.to)-toMinutes(g.from))*PX-2),left:lane/n*100+'%',width:100/n+'%'}}>
      <strong>{g.name}</strong><span>{g.from}–{g.to}</span><span>{g.hall}</span><span><Marked register={register} group={g} date={d} today={today}/></span></button>)}</div>)}</div>
   </div></div></div>
  <div className="vse-agenda">
   <div className="vse-strip" role="group" aria-label="Diena">{days.map((d,i)=><button key={d} type="button" aria-pressed={day===i+1} aria-label={DAY_NAMES[i+1]+', '+dateLabel(d)} onClick={()=>onDay(i+1)}>{DAY_SHORT[i+1]}<small>{Number(d.slice(8))}</small></button>)}</div>
   <h2>{DAY_NAMES[day]}{date===today?', šodien':''}</h2>
   {holidayOn(date)?<p className="vse-hint is-shown">{holidayOn(date)}. Treniņu nav.</p>:list.length?<ul>{list.map(g=><li key={g.id}><button type="button" className={'vse-entry trn-c'+g.colour} onClick={()=>onOpen(g.id,date)}>
    <span><b>{g.from}</b>{g.to}</span><span><strong>{g.name}</strong>{g.hall} · <Marked register={register} group={g} date={date} today={today}/></span><Icon name="chevron-down" size={18}/></button></li>)}</ul>
    :<p className="vse-hint is-shown">Šajā dienā treniņu nav.</p>}
  </div>
  <section className="trn-card trn-halls" aria-labelledby="trn-halls"><h2 id="trn-halls">Objektu noslodze šajā nedēļā</h2>
   {halls.length?<ul>{occupancy(register,week).map(h=><li key={h.key}><span>{h.hall}<small>{h.place}</small></span><i className="trn-track"><i style={{width:h.percent+'%'}}/></i><b>{hours(h.minutes)}</b></li>)}</ul>:<p>Pievieno pirmo grupu, un šeit redzēsi, cik objekts ir aizņemts.</p>}
   {halls.length>0&&<p>Pret {hours(occupancy(register,week)[0].open)}, ja objekts atvērts no 8.00 līdz 21.00 un brīvdienās slēgts.</p>}</section>
 </>;
}
