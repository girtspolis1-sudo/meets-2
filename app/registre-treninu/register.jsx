'use client';
// Treniņu reģistrs: /registre-treninu?org=<id>. A trial, open only in the test account:
// everything is answered in the browser (lib/demo/backend.js) over invented data. The rules
// are in lib/training-register.js; the look is the class schedule editor's (schedule-editor.css).
// A wide screen shows the section and the open entry together, a phone one of them (data-screen).
import {useCallback,useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import Icon from '../components/line-icon.jsx';
import {accountRequest,useAccountSession} from '../../lib/account-store.js';
import {isDemoSession} from '../../lib/demo/state.js';
import {rigaTodayIso} from '../../lib/event-date.js';
import {weekStart,weekday} from '../../lib/venue-schedule.js';
import RegisterCalendar from './register-calendar.jsx';
import RegisterGoals from './register-goals.jsx';
import {GroupForm,GroupList} from './register-groups.jsx';
import {MemberForm,MemberList} from './register-members.jsx';
import RegisterSheet from './register-sheet.jsx';
import RegisterStatistics from './register-statistics.jsx';
import '../registre-vietu/grafiks/schedule-editor.css';
import './register.css';

const API='/api/training-register';
const TABS=[['goals','Mērķi'],['calendar','Kalendārs'],['groups','Grupas'],['members','Dalībnieki'],['statistics','Statistika']];
const EMPTY={
 calendar:['Izvēlies treniņu','Spied uz treniņa kalendārā, lai atzīmētu, kas bija, un pierakstītu attieksmi.'],
 groups:['Izvēlies grupu','Vai pievieno jaunu: lokācija, objekts, apraksts un laiks. Pēc saglabāšanas tā parādās kalendārā.'],
 members:['Izvēlies dalībnieku','Redzēsi apmeklējumu, iemeslus un komentārus.']
};

function Closed({signedIn}){
 return <section className="quick-flow"><div className="quick-flow-card vse-start"><h1>Treniņu reģistrs</h1>
  <p>Grupas, dalībnieki, apmeklējums un statistika vienā privātā vietā. Šī sadaļa vēl top, un tagad to var izmēģināt testa kontā ar izdomātiem datiem.</p>
  {signedIn&&<p>Tu esi pieslēdzies ar savu kontu. Testa kontu vari atvērt privātajā logā vai pēc iziešanas no sava konta.</p>}
  <Link className="button primary" href="/izmeginat">Uz testa kontu</Link></div></section>;
}
export default function Register(){
 const orgId=useSearchParams().get('org')||'';
 const {session,ready}=useAccountSession(),trial=isDemoSession(session);
 const [data,setData]=useState(null),[error,setError]=useState(''),[said,setSaid]=useState('');
 const [today]=useState(rigaTodayIso);
 const [tab,setTab]=useState('goals'),[open,setOpen]=useState(null); // {kind:'sheet'|'group'|'member',…}
 const [week,setWeek]=useState(weekStart(today)),[day,setDay]=useState(weekday(today)),[hall,setHall]=useState('');
 const [filter,setFilter]=useState({group:'',period:'30',sort:'percent',query:''});
 const pageTop=useRef(0),timer=useRef(null),stamp=useRef(0);

 const request=useCallback(async(action,fields)=>{
  const next=await accountRequest(API,action,{organization_id:orgId,...fields});
  setData(next);setError('');return next.register;
 },[orgId]);
 useEffect(()=>{if(trial)request('get').catch(e=>setError(e.message));},[trial,request]);
 useEffect(()=>()=>clearTimeout(timer.current),[]);

 const phone=()=>window.matchMedia('(max-width:900px)').matches;
 // On a phone an entry opens from its top, and closing goes back to the same place.
 const isOpen=Boolean(open),was=useRef(false);
 useEffect(()=>{
  if(was.current===isOpen)return;
  was.current=isOpen;
  if(phone())window.scrollTo({top:isOpen?0:pageTop.current,behavior:'instant'});
 },[isOpen]);
 function show(entry){if(!open)pageTop.current=window.scrollY;setSaid('');setOpen({...entry,stamp:++stamp.current});}
 function close(){setOpen(null);}
 function go(next,patch){pageTop.current=0;setOpen(null);setSaid('');setTab(next);if(patch)setFilter(f=>({...f,...patch}));}
 function say(text){setSaid(text);clearTimeout(timer.current);timer.current=setTimeout(()=>setSaid(''),4000);}
 // Shows a date in the calendar with its training open.
 function openTraining(group,date){setTab('calendar');setHall('');setWeek(weekStart(date));setDay(weekday(date));show({kind:'sheet',group,date});}
 async function mark(marks){try{return await request('mark',{marks});}catch(e){setError(e.message);return null;}}
 useEffect(()=>{
  // A comment is kept when its field is left, so Escape leaves it first.
  const key=e=>{if(e.key==='Escape'&&isOpen){document.activeElement?.blur?.();setOpen(null);}};
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[isOpen]);

 if(!ready)return <p role="status">Ielādē reģistru…</p>;
 if(!trial)return <Closed signedIn={Boolean(session)}/>;
 if(!data)return error?<section className="quick-flow"><div className="quick-flow-card vse-start"><h1>Treniņu reģistrs</h1><p role="alert">{error}</p><Link className="button" href="/organizators">Uz rīkotāja vidi</Link></div></section>:<p role="status">Ielādē reģistru…</p>;

 const {register,organization}=data,common={register,today,filter,onFilter:patch=>setFilter(f=>({...f,...patch}))};
 const openGroup=id=>show({kind:'group',id}),openMember=id=>show({kind:'member',id});
 const wide=!open&&!EMPTY[tab];
 return <section className="vse trn" data-screen={open?'entry':'week'}>
  <header className="vse-head">
   <div><Link className="vse-back" href={'/organizators?org='+organization.id}><Icon name="chevron-down" size={18}/> Rīkotāja vide</Link><h1>Treniņu reģistrs</h1><p>{organization.name} · redz tikai rīkotāja komanda</p></div>
   <p className="trn-trial"><strong>Izmēģinājums.</strong> Dati ir izdomāti. Neraksti īstus vārdus.</p>
  </header>
  <nav className="trn-tabs" aria-label="Reģistra sadaļas">{TABS.map(([key,label])=><button key={key} type="button" aria-current={tab===key?'page':undefined} onClick={()=>go(key)}>{label}</button>)}</nav>
  {error&&<p className="meets-inline-error" role="alert">{error}</p>}
  <p className="trn-said" role="status">{said&&<><Icon name="check" size={18}/> {said}</>}</p>
  <div className={'vse-cols'+(wide?' is-wide':'')}>
   <div className="vse-week trn-main">
    {tab==='goals'&&<RegisterGoals register={register} today={today} onTraining={openTraining} onGo={go} onMember={openMember} onHalls={()=>{go('calendar');setHall('');setWeek(weekStart(today));}}/>}
    {tab==='calendar'&&<RegisterCalendar register={register} today={today} week={week} onWeek={w=>{setWeek(w);close();}} day={day} onDay={setDay} hall={hall} onHall={setHall} open={open} onOpen={(group,date)=>show({kind:'sheet',group,date})}/>}
    {tab==='groups'&&<GroupList register={register} open={open} onOpen={openGroup}/>}
    {tab==='members'&&<MemberList {...common} open={open} onOpen={openMember}/>}
    {tab==='statistics'&&<RegisterStatistics {...common} open={open} onMember={openMember} onSay={say}/>}
   </div>
   {open?.kind==='sheet'?<RegisterSheet key={open.stamp} register={register} group={open.group} date={open.date} today={today} onMark={mark} onClose={close} onMembers={()=>go('members',{group:open.group})}/>
   :open?.kind==='group'?<GroupForm key={open.stamp} register={register} id={open.id} onClose={close}
     onSave={async(id,group)=>{const next=await request('saveGroup',{id,group}),saved=id?next.groups.find(g=>g.id===id):next.groups.at(-1);
      go('calendar');setHall('');setWeek(weekStart(today));setDay(saved.days.find(d=>d>=weekday(today))||saved.days[0]);say('Grupa «'+saved.name+'» saglabāta kalendārā.');}}
     onDelete={async id=>{await request('deleteGroup',{id});setFilter(f=>({...f,group:f.group===id?'':f.group}));setHall('');close();say('Grupa izdzēsta.');}}/>
   :open?.kind==='member'?<MemberForm key={open.stamp} register={register} id={open.id} group={filter.group} onClose={close}
     onSave={async(id,member)=>{await request('saveMember',{id,member});close();say('Dalībnieks saglabāts.');}}
     onDelete={async id=>{await request('deleteMember',{id});close();say('Dalībnieks un viņa vēsture izdzēsta.');}}/>
   :EMPTY[tab]&&<aside className="vse-form is-empty"><h2>{EMPTY[tab][0]}</h2><p>{EMPTY[tab][1]}</p></aside>}
  </div>
 </section>;
}
