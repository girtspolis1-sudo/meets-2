'use client';
// Nodarbību grafiks: the weekly class schedule of a venue, as visitors see it.
//   * wide screen  one hall for a week, the chosen class with its contacts beside it
//   * phone        one day in all halls as a list; a class opens in a sheet
//   * "Nodarbības" every class with its times, the person in charge and a search
// Both calendar forms are in the page and CSS shows one (venue-schedule.css), so the
// server's answer fits any screen. The rules are in lib/venue-schedule.js.
import {useEffect,useMemo,useState} from 'react';
import Icon from './line-icon.jsx';
import BottomSheet from './bottom-sheet.jsx';
import {saveIcs} from './event-quick-actions.jsx';
import {addIsoDays,rigaClockMinutes,rigaTodayIso} from '../../lib/event-date.js';
import {DAY_NAMES,DAY_ON,DAY_SHORT,activities,closedOn,dateLabel,entriesOn,firstEntry,hallName,itemTitle,lanes,otherTimes,personOf,personWork,timeAxis,toMinutes,weekLabel,weekStart,weekday} from '../../lib/venue-schedule.js';
import './venue-schedule.css';

const HOUR=60,FOLD=34,WEEKS_AHEAD=26;
const hour=h=>String(h).padStart(2,'0')+':00';
const tone=(schedule,key)=>'vs-tone-'+Math.max(0,schedule.halls.findIndex(h=>h.key===key))%5;

// Today and the time in Riga; the time is known only in the browser.
function useClock(firstDay){
 const [clock,setClock]=useState({today:firstDay,now:null});
 useEffect(()=>{
  const tick=()=>setClock({today:rigaTodayIso(),now:rigaClockMinutes()});
  tick();const timer=setInterval(tick,30000);
  return()=>clearInterval(timer);
 },[]);
 return clock;
}

function Contacts({person,big=false}){
 if(!person?.phone&&!person?.email)return null;
 return <div className={'vs-contacts'+(big?' is-big':'')}>
  {person.phone&&<a className="vs-contact is-main" href={'tel:'+person.phone.replace(/[^+0-9]/g,'')} aria-label={'Zvanīt: '+person.name+', '+person.phone}><Icon name="phone" size={18}/>{big?'Zvanīt':person.phone}</a>}
  {person.email&&<a className="vs-contact" href={'mailto:'+person.email} aria-label={'Rakstīt e-pastu: '+person.name+', '+person.email}><Icon name="mail" size={18}/><span>{big?'Rakstīt':person.email}</span></a>}
 </div>;
}

function EntryDetails({schedule,item,date,place,big=false}){
 const person=personOf(schedule,item),day=weekday(date),others=otherTimes(schedule,item,day);
 const [note,setNote]=useState('');
 function calendar(){
  const saved=saveIcs({id:'grafiks-'+(place?.id||'vieta')+'-'+item.key+'-'+date,title:item.title+(place?.name?' · '+place.name:''),date_from:date,time_from:item.from,time_to:item.to,
   venue_name:place?.name||'',address_raw:place?.address||'',description:[item.description,hallName(schedule,item.hall),person?.name].filter(Boolean).join('\n')});
  setNote(saved?'':'Kalendāra ierakstu neizdevās izveidot.');
 }
 return <>
  <span className="vs-when">{DAY_NAMES[day]}, {dateLabel(date)} · <time>{item.from}–{item.to}</time></span>
  <h2>{item.title}</h2>
  {schedule.halls.length>1&&<span className={'vs-hall '+tone(schedule,item.hall)}>{hallName(schedule,item.hall)}</span>}
  {item.description&&<p>{item.description}</p>}
  {person&&<div className="vs-person"><strong>{person.name}</strong><span>{personWork(schedule,person.key)}</span><Contacts person={person} big={big}/></div>}
  {others.length>0&&<div className="vs-others"><strong>Citi laiki nedēļā</strong><ul>{others.map(o=><li key={o.day+o.key}>{DAY_SHORT[o.day]} <time>{o.from}</time></li>)}</ul></div>}
  <button type="button" className="button vs-calendar" onClick={calendar}><Icon name="calendar-add" size={18}/> Pievienot kalendāram</button>
  {note&&<p role="alert">{note}</p>}
 </>;
}

function EntrySheet({schedule,picked,place,onClose}){
 return <BottomSheet open={Boolean(picked)} onClose={onClose} label={picked?.item.title||'Nodarbība'} className="vs-sheet">
  {picked&&<><button type="button" className="msheet-close" onClick={onClose} aria-label="Aizvērt"><Icon name="close" size={22}/></button>
   <div className="vs-sheet-body"><EntryDetails schedule={schedule} item={picked.item} date={picked.date} place={place} big/></div></>}
 </BottomSheet>;
}

function HallChips({schedule,value,onChange,all=false}){
 if(schedule.halls.length<2)return null;
 return <div className="vs-chips" role="group" aria-label="Zāle">
  {[...(all?[{key:'',name:'Visas'}]:[]),...schedule.halls].map(h=><button key={h.key||'all'} type="button" aria-pressed={value===h.key} onClick={()=>onChange(h.key)}>{h.name}</button>)}
 </div>;
}

// Wide screens: one hall, Monday to Friday and the weekend days it is used on.
function WeekView({schedule,clock,place}){
 const thisWeek=weekStart(clock.today);
 const [hall,setHall]=useState(()=>(schedule.halls.find(h=>schedule.days.some(d=>entriesOn(schedule,d,h.key).length))||schedule.halls[0]).key);
 const [week,setWeek]=useState(0),[who,setWho]=useState(''),[sheet,setSheet]=useState(false);
 const [picked,setPicked]=useState(()=>firstEntry(schedule,hall,clock.today));
 const start=addIsoDays(thisWeek,week*7);
 const days=schedule.days.filter(d=>d<6||entriesOn(schedule,d,hall).length);
 const axis=useMemo(()=>timeAxis(schedule.days.flatMap(d=>entriesOn(schedule,d,hall)),{hour:HOUR,fold:FOLD}),[schedule,hall]);
 const people=schedule.people.filter(p=>schedule.items.some(i=>i.hall===hall&&i.person===p.key));
 const item=picked&&schedule.items.find(i=>i.key===picked.item.key);
 // Where the details are not beside the week (venue-schedule.css, 1080 px) they open in a sheet.
 function choose(next){setPicked(next);setSheet(window.matchMedia('(max-width:1080px)').matches);}
 function chooseHall(key){setHall(key);setWho('');setPicked(firstEntry(schedule,key,clock.today));}
 function chooseWho(key){
  if(who===key){setWho('');return;}
  setWho(key);
  const day=days.find(d=>entriesOn(schedule,d,hall).some(i=>i.person===key));
  if(day)setPicked({item:entriesOn(schedule,day,hall).find(i=>i.person===key),date:addIsoDays(start,day-1)});
 }
 return <div className="vs-week">
  <div className="vs-bar"><HallChips schedule={schedule} value={hall} onChange={chooseHall}/>
   <div className="vs-weeks"><button type="button" aria-label="Iepriekšējā nedēļa" disabled={week===0} onClick={()=>setWeek(week-1)}><Icon name="chevron-down" size={20}/></button>
    <strong aria-live="polite">{weekLabel(start)}</strong>
    <button type="button" aria-label="Nākamā nedēļa" disabled={week>=WEEKS_AHEAD} onClick={()=>setWeek(week+1)}><Icon name="chevron-down" size={20}/></button></div></div>
  <div className="vs-cols">
   <section className="vs-grid-card" aria-label={'Nedēļas grafiks: '+hallName(schedule,hall)}>
    {axis.rows.length?<div className="vs-grid">
     <div className="vs-heads">{days.map(d=>{const date=addIsoDays(start,d-1);return <div key={d} className={date===clock.today?'is-today':''}><span>{DAY_NAMES[d]}</span><b>{Number(date.slice(8,10))}</b></div>;})}</div>
     <div className="vs-body" style={{height:axis.height}}>
      {axis.rows.map((r,i)=><div key={r.from} className={'vs-hour'+(r.folded?' is-folded':'')+(i?'':' is-first')} style={{top:r.top,height:r.height}}>{r.folded?<span>{hour(r.from)}–{hour(r.to)} nodarbību nav</span>:<time>{hour(r.from)}</time>}</div>)}
      <div className="vs-days">{days.map(d=>{
       const date=addIsoDays(start,d-1),closed=closedOn(schedule,date);
       if(closed)return <div key={d}><div className="vs-closed"><span>{closed!=='Slēgts'&&<>{closed}<br/></>}Slēgts</span></div></div>;
       return <div key={d}>{lanes(entriesOn(schedule,d,hall)).map(({item:e,lane,lanes:n})=>{
        const top=axis.y(toMinutes(e.from))+1.5,style={top,height:Math.max(20,axis.y(toMinutes(e.to))-top-1.5),left:lane/n*100+'%',width:100/n+'%'};
        const person=personOf(schedule,e);
        if(e.reserved)return <div key={e.key} className={'vs-block is-reserved'+(who?' is-faded':'')} style={style}><strong>{itemTitle(e)}</strong><span>{e.from}–{e.to}</span></div>;
        const on=item?.key===e.key&&picked.date===date;
        return <button key={e.key} type="button" aria-pressed={on} className={'vs-block '+tone(schedule,e.hall)+(who&&who!==e.person&&!on?' is-faded':'')} style={style}
         aria-label={e.title+', '+DAY_ON[d]+' '+e.from+'–'+e.to+(person?', '+person.name:'')} onClick={()=>choose({item:e,date})}><strong>{e.title}</strong><span>{e.from}{person?' · '+person.name:''}</span></button>;
       })}</div>;
      })}</div>
     </div>
    </div>:<p className="vs-empty">Šajā zālē nodarbību pagaidām nav.</p>}
   </section>
   <aside className="vs-side">
    {item&&<section className="vs-picked" aria-live="polite" aria-label="Izvēlētā nodarbība"><EntryDetails key={item.key+picked.date} schedule={schedule} item={item} date={picked.date} place={place}/></section>}
    {people.length>1&&<section className="vs-people" aria-label="Atbildīgie"><div><strong>Atbildīgie</strong>{who&&<button type="button" className="vs-link" onClick={()=>setWho('')}>Rādīt visus</button>}</div>
     {people.map(p=><button key={p.key} type="button" aria-pressed={who===p.key} onClick={()=>chooseWho(p.key)}><b>{p.name}</b><span>{personWork(schedule,p.key)}</span></button>)}</section>}
   </aside>
  </div>
  <EntrySheet schedule={schedule} picked={sheet?picked:null} place={place} onClose={()=>setSheet(false)}/>
 </div>;
}

// Phones: seven days from today, every hall together unless one is chosen.
function DayView({schedule,clock,place}){
 const [chosen,setChosen]=useState(''),[hall,setHall]=useState(''),[early,setEarly]=useState(false),[picked,setPicked]=useState(null);
 const week=Array.from({length:7},(_,i)=>addIsoDays(clock.today,i));
 const date=week.includes(chosen)?chosen:week.find(d=>!closedOn(schedule,d)&&entriesOn(schedule,weekday(d)).length)||week[0];
 const closed=closedOn(schedule,date),today=date===clock.today,now=today?clock.now:null;
 const entries=closed?[]:entriesOn(schedule,weekday(date),hall).filter(i=>!i.reserved);
 const past=now===null?[]:entries.filter(i=>toMinutes(i.to)<=now),live=now===null?[]:entries.filter(i=>toMinutes(i.from)<=now&&toMinutes(i.to)>now);
 const later=entries.filter(i=>!past.includes(i)&&!live.includes(i));
 const groups=[[early&&past.length?'Agrāk šodien':'',past],['Notiek tagad',live],[now!==null&&(past.length||live.length)?'Vēlāk šodien':(today?'Šodien':DAY_NAMES[weekday(date)])+', '+dateLabel(date),later]].filter(([name,list])=>name&&list.length);
 return <div className="vs-day">
  <div className="vs-strip" role="group" aria-label="Diena">{week.map(d=>{const off=Boolean(closedOn(schedule,d))||!entriesOn(schedule,weekday(d)).length;
   return <button key={d} type="button" aria-pressed={d===date} className={off?'is-off':''} aria-label={(d===clock.today?'Šodien, ':'')+DAY_NAMES[weekday(d)]+', '+dateLabel(d)} onClick={()=>{setChosen(d);setEarly(false);}}><span>{DAY_SHORT[weekday(d)]}</span><b>{Number(d.slice(8,10))}</b></button>;})}</div>
  <HallChips schedule={schedule} value={hall} onChange={setHall} all/>
  {past.length>0&&!early&&<button type="button" className="vs-link" onClick={()=>setEarly(true)}>Rādīt agrākās ({past.length})</button>}
  {groups.map(([name,list])=><section key={name} className={'vs-group'+(list===live?' is-live':'')}><h2>{name}</h2><ul>{list.map(e=><li key={e.key}>
   <button type="button" onClick={()=>setPicked({item:e,date})}><span className="vs-time"><b>{e.from}</b><span>{e.to}</span></span>
    <span className="vs-row"><strong>{e.title}</strong><span>{schedule.halls.length>1&&<em className={'vs-hall '+tone(schedule,e.hall)}>{hallName(schedule,e.hall)}</em>}{personOf(schedule,e)?.name}</span></span><Icon name="chevron-down" size={18}/></button></li>)}</ul></section>)}
  {!entries.length&&<p className="vs-empty">{closed?(closed==='Slēgts'?'Šajā dienā ir slēgts.':closed+': slēgts.'):hall?'Šajā dienā šajā zālē nodarbību nav.':'Šajā dienā nodarbību nav.'} Izvēlies citu dienu.</p>}
  {entries.length>0&&!groups.length&&<p className="vs-empty">Šodien vairāk nodarbību nav. Izvēlies citu dienu.</p>}
  <EntrySheet schedule={schedule} picked={picked} place={place} onClose={()=>setPicked(null)}/>
 </div>;
}

// Every class once, with its times by weekday.
function ListView({schedule,today}){
 const [query,setQuery]=useState('');
 const groups=activities(schedule,query),days=schedule.days.filter(d=>entriesOn(schedule,d).some(i=>!i.reserved)),now=weekday(today);
 return <div className="vs-list" style={{'--vs-days':days.length}}>
  <label className="vs-search"><span className="sr-only">Meklēt nodarbību vai atbildīgo</span><Icon name="search" size={18}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Meklē nodarbību vai vārdu"/></label>
  <div className="vs-table">
   <div className="vs-table-head" aria-hidden="true"><span/>{days.map(d=><span key={d} className={d===now?'is-today':''}>{DAY_NAMES[d]}</span>)}<span>Atbildīgais</span></div>
   {groups.map(({hall,rows})=><section key={hall.key} aria-label={hall.name}>{schedule.halls.length>1&&<h2>{hall.name}</h2>}<ul>{rows.map(r=><li key={r.key}>
    <div className="vs-name"><strong>{r.title}</strong>{r.description&&<p>{r.description}</p>}</div>
    {days.map(d=><div key={d} className={'vs-cell'+(r.times[d]?'':' is-empty')+(d===now?' is-today':'')}>{r.times[d]&&<><span className="vs-cell-day">{DAY_NAMES[d]}</span><span className="vs-cell-times">{r.times[d].map((t,i)=><time key={i} className={tone(schedule,hall.key)}>{t.from}–{t.to}</time>)}</span></>}</div>)}
    <div className="vs-cell-person">{r.person&&<><strong>{r.person.name}</strong>{r.person.phone&&<a href={'tel:'+r.person.phone.replace(/[^+0-9]/g,'')}>{r.person.phone}</a>}{r.person.email&&<a href={'mailto:'+r.person.email}>{r.person.email}</a>}</>}</div>
   </li>)}</ul></section>)}
   {!groups.length&&<p className="vs-empty">Nekas neatbilst meklētajam. Pamēģini nodarbības nosaukumu vai vārdu.</p>}
  </div>
 </div>;
}

export default function VenueSchedule({schedule,today,place}){
 const clock=useClock(today),[view,setView]=useState('calendar');
 return <div className="vs">
  <div className="vs-top"><p>Grafiks atkārtojas katru nedēļu.</p>
   <div className="catalog-view-switch" role="group" aria-label="Skats">
    <button type="button" aria-pressed={view==='calendar'} onClick={()=>setView('calendar')}><span className="vs-only-wide">Nedēļa</span><span className="vs-only-phone">Diena</span></button>
    <button type="button" aria-pressed={view==='list'} onClick={()=>setView('list')}>Nodarbības</button>
   </div></div>
  {view==='calendar'?<><WeekView schedule={schedule} clock={clock} place={place}/><DayView schedule={schedule} clock={clock} place={place}/></>:<ListView schedule={schedule} today={clock.today}/>}
 </div>;
}
