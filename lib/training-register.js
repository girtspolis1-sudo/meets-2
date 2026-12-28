// Treniņu reģistrs: an organizer's private register of groups, participants and attendance.
// A trial: it exists only in the test account (/izmeginat), whose entries stay in the
// visitor's browser (lib/demo/backend.js). There is no table and no API route for it yet;
// what must be decided before real names are kept is in claude/plan_treninu_registrs.md.
// Pure rules, shared by the page (/registre-treninu) and the test account.
//
//   groups   [{id,name,place,hall,description,coach,days,from,to,colour,start}], every week
//            from the date `start`; days are ISO numbers 1 = Monday … 7 = Sunday
//   members  [{id,name,birth_year,contact,note,groups:[group id]}]
//   marks    {'<group>|<date>|<member>': {status,reason,effort,note}}
//            status 'here' | 'late' | 'away';  effort 1–5, 0 = not marked
// Statistics count marks, not the timetable: a changed timetable keeps the history.
import {addIsoDays} from './event-date.js';
import {closedOn,isTime,toMinutes,weekStart,weekday} from './venue-schedule.js';

export const STATUSES=[['here','Bija'],['late','Kavēja'],['away','Nebija']];
export const STATUS_LABEL=Object.fromEntries(STATUSES);
export const NO_WORD='Bez ziņas';
// No "Slimība" on purpose: it would be health data. "Pieteica iepriekš" is enough to know.
export const REASONS=['Pieteica iepriekš','Skola vai darbs','Ģimene','Sacensības',NO_WORD];
export const EFFORT=['','Nepiedalās','Negribīgi','Piedalās','Cenšas','Ļoti cenšas'];
export const COLOURS=5;
export const LIMITS={groups:40,members:400,name:80,place:120,hall:60,description:160,coach:80,contact:60,note:160};
const DATE=/^\d{4}-\d{2}-\d{2}$/;
const HOURS=[8*60,21*60]; // what the occupancy of a hall is counted against

const fail=message=>{throw new Error(message);};
const text=(value,max)=>String(value??'').replace(/\s+/g,' ').trim().slice(0,max);
const byName=(a,b)=>a.name.localeCompare(b.name,'lv');

export const emptyRegister=()=>({groups:[],members:[],marks:{}});
export const holidayOn=iso=>closedOn({closed:[],holidays:true},iso);
export const count=(n,one,many)=>n+' '+(n%10===1&&n%100!==11?one:many);

export function cleanGroup(input){
 const g=input||{},days=[...new Set((Array.isArray(g.days)?g.days:[]).map(Number))].filter(d=>d>=1&&d<=7).sort();
 const name=text(g.name,LIMITS.name),place=text(g.place,LIMITS.place),hall=text(g.hall,LIMITS.hall);
 if(!name)fail('Ieraksti grupas nosaukumu.');
 if(!place)fail('Ieraksti lokāciju.');
 if(!hall)fail('Ieraksti objektu, piemēram, zāli vai laukumu.');
 if(!days.length)fail('Izvēlies vismaz vienu dienu.');
 if(!isTime(g.from)||!isTime(g.to))fail('Norādi sākuma un beigu laiku.');
 if(g.to<=g.from)fail('Beigām jābūt pēc sākuma.');
 return {name,place,hall,description:text(g.description,LIMITS.description),coach:text(g.coach,LIMITS.coach),days,from:g.from,to:g.to};
}
export function cleanMember(input,groups,today){
 const m=input||{},name=text(m.name,LIMITS.name),year=text(m.birth_year,8);
 const known=new Set(groups.map(g=>g.id)),mine=[...new Set(Array.isArray(m.groups)?m.groups:[])].filter(id=>known.has(id));
 if(!name)fail('Ieraksti vārdu.');
 if(year&&(!/^\d{4}$/.test(year)||Number(year)<1900||Number(year)>Number(today.slice(0,4))))fail('Dzimšanas gadam vajag četrus ciparus.');
 if(!mine.length)fail('Izvēlies vismaz vienu grupu.');
 return {name,birth_year:year?Number(year):null,contact:text(m.contact,LIMITS.contact),note:text(m.note,LIMITS.note),groups:mine};
}
// An absence has a reason and no effort, a presence the other way round. null: nothing left to keep.
export function cleanMark(input){
 const m=input||{},status=STATUS_LABEL[m.status]?m.status:'',note=text(m.note,LIMITS.note),effort=Number(m.effort);
 if(!status&&!note)return null;
 return {status,reason:status==='away'&&REASONS.includes(m.reason)?m.reason:'',effort:status&&status!=='away'&&Number.isInteger(effort)&&effort>=1&&effort<=5?effort:0,note};
}

export const markKey=(group,date,member)=>group+'|'+date+'|'+member;
const NOTHING={status:'',reason:'',effort:0,note:''};
export const markOf=(register,group,date,member)=>register.marks[markKey(group,date,member)]||NOTHING;
export const membersOf=(register,group)=>register.members.filter(m=>m.groups.includes(group)).sort(byName);
export const sortedMembers=register=>[...register.members].sort(byName);

// ---- changes: each returns a new register
export function saveGroup(register,id,input,{newId,today}){
 const clean=cleanGroup(input),old=register.groups.find(g=>g.id===id);
 if(id&&!old)fail('Grupa vairs nav atrodama.');
 if(old)return {...register,groups:register.groups.map(g=>g===old?{...g,...clean}:g)};
 if(register.groups.length>=LIMITS.groups)fail('Reģistrā var būt līdz '+LIMITS.groups+' grupām.');
 return {...register,groups:[...register.groups,{id:newId,...clean,colour:register.groups.length%COLOURS,start:weekStart(today)}]};
}
const dropMarks=(marks,part,id)=>Object.fromEntries(Object.entries(marks).filter(([key])=>key.split('|')[part]!==id));
export function removeGroup(register,id){
 return {groups:register.groups.filter(g=>g.id!==id),members:register.members.map(m=>({...m,groups:m.groups.filter(g=>g!==id)})),marks:dropMarks(register.marks,0,id)};
}
export function saveMember(register,id,input,{newId,today}){
 const clean=cleanMember(input,register.groups,today),old=register.members.find(m=>m.id===id);
 if(id&&!old)fail('Dalībnieks vairs nav atrodams.');
 if(old)return {...register,members:register.members.map(m=>m===old?{...m,...clean}:m)};
 if(register.members.length>=LIMITS.members)fail('Reģistrā var būt līdz '+LIMITS.members+' dalībniekiem.');
 return {...register,members:[...register.members,{id:newId,...clean}]};
}
// A deleted participant takes the whole history along.
export function removeMember(register,id){
 return {...register,members:register.members.filter(m=>m.id!==id),marks:dropMarks(register.marks,2,id)};
}
export function setMark(register,{group,date,member,mark},today){
 const g=register.groups.find(x=>x.id===group),m=register.members.find(x=>x.id===member);
 if(!g||!m||!m.groups.includes(group)||!DATE.test(date||''))fail('Treniņš vai dalībnieks vairs nav atrodams.');
 if(date>today)fail('Treniņš vēl nav bijis.');
 const marks={...register.marks},clean=cleanMark(mark),key=markKey(group,date,member);
 if(clean)marks[key]=clean;else delete marks[key];
 return {...register,marks};
}

// ---- calendar
export const runsOn=(group,iso)=>iso>=group.start&&group.days.includes(weekday(iso))&&!holidayOn(iso);
export const hallKey=group=>group.place+'|'+group.hall;
export function hallsOf(register){
 return [...new Map(register.groups.map(g=>[hallKey(g),{key:hallKey(g),hall:g.hall,place:g.place}])).values()].sort((a,b)=>a.hall.localeCompare(b.hall,'lv'));
}
export function sessionsOn(register,iso,hall=''){
 return register.groups.filter(g=>runsOn(g,iso)&&(!hall||hallKey(g)===hall)).sort((a,b)=>a.from.localeCompare(b.from)||byName(a,b));
}
export function progress(register,group,iso){
 const list=membersOf(register,group.id);
 return {done:list.filter(m=>markOf(register,group.id,iso,m.id).status).length,total:list.length};
}
// The latest training up to today where someone is not marked yet: {group,date} or null.
export function nextToMark(register,today,days=21){
 for(let i=0;i<days;i++){
  const date=addIsoDays(today,-i),open=sessionsOn(register,date).filter(g=>{const p=progress(register,g,date);return p.done<p.total;});
  if(open.length)return {group:open[0],date};
 }
 return null;
}
export const weekDays=start=>Array.from({length:7},(_,i)=>addIsoDays(start,i));
// Minutes each hall is taken in a week, against 8.00–21.00 on its open days.
export function occupancy(register,start){
 const days=weekDays(start),open=days.filter(d=>!holidayOn(d)).length*(HOURS[1]-HOURS[0]);
 return hallsOf(register).map(h=>{
  const minutes=days.reduce((sum,d)=>sum+sessionsOn(register,d,h.key).reduce((n,g)=>n+toMinutes(g.to)-toMinutes(g.from),0),0);
  return {...h,minutes,open,percent:open?Math.min(100,Math.round(minutes/open*100)):0};
 });
}
// Another group in the same hall at the same time.
export function clashOf(register,form){
 if(!form.place||!form.hall||!form.from||!form.to)return null;
 return register.groups.find(g=>g.id!==form.id&&hallKey(g)===text(form.place,LIMITS.place)+'|'+text(form.hall,LIMITS.hall)&&g.days.some(d=>form.days.includes(d))&&g.from<form.to&&form.from<g.to)||null;
}

// ---- statistics
const percent=(part,all)=>all?Math.round(part/all*100):null;
const mean=list=>list.length?list.reduce((a,b)=>a+b,0)/list.length:null;
export function records(register,{group='',member='',from='',to='9999-12-31'}={}){
 const out=[];
 for(const [key,mark] of Object.entries(register.marks)){
  const [g,date,m]=key.split('|');
  if(mark.status&&(!group||g===group)&&(!member||m===member)&&date>=from&&date<=to)out.push({group:g,date,member:m,...mark});
 }
 return out.sort((a,b)=>b.date.localeCompare(a.date));
}
function tally(list){
 const t={here:0,late:0,away:0,total:list.length,reasons:{}};
 for(const r of list){t[r.status]++;if(r.status==='away'){const why=r.reason||'Nav norādīts';t.reasons[why]=(t.reasons[why]||0)+1;}}
 return {...t,percent:percent(t.here+t.late,t.total),effort:mean(list.filter(r=>r.effort).map(r=>r.effort))};
}
const TREND=5,TREND_STEP=.8;
// One participant: totals, how many trainings in a row were missed, where the effort goes.
export function memberStats(list){
 const efforts=list.filter(r=>r.effort).map(r=>r.effort);
 const now=mean(efforts.slice(0,TREND)),before=efforts.length>=TREND*2?mean(efforts.slice(TREND,TREND*2)):null;
 const first=list.findIndex(r=>r.status!=='away');
 return {...tally(list),last:list,missed:first<0?list.length:first,trend:before===null?'':now-before>=TREND_STEP?'up':before-now>=TREND_STEP?'down':''};
}
export const SORTS=[['percent','Apmeklējums'],['effort','Attieksme'],['name','Vārds']];
export function statistics(register,{group='',from='',to='9999-12-31',sort='percent'}={}){
 const list=records(register,{group,from,to}),people=new Map(),weeks=new Map(),slots=new Map();
 const put=(map,key,r)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(r);};
 for(const r of list){put(people,r.member,r);put(weeks,weekStart(r.date),r);put(slots,r.group+'|'+weekday(r.date),r);}
 const rows=register.members.filter(m=>people.has(m.id)).map(member=>({member,stats:memberStats(people.get(member.id))}));
 const by={percent:(a,b)=>b.stats.percent-a.stats.percent||(b.stats.effort||0)-(a.stats.effort||0),effort:(a,b)=>(b.stats.effort||0)-(a.stats.effort||0)||b.stats.percent-a.stats.percent,name:()=>0}[sort];
 return {...tally(list),
  rows:rows.sort((a,b)=>by(a,b)||byName(a.member,b.member)),
  weeks:[...weeks].map(([week,l])=>({week,percent:tally(l).percent})).sort((a,b)=>a.week.localeCompare(b.week)),
  slots:[...slots].map(([key,l])=>{const [id,day]=key.split('|');return {group:register.groups.find(g=>g.id===id),day:Number(day),percent:tally(l).percent};}).filter(s=>s.group)
   .sort((a,b)=>byName(a.group,b.group)||a.day-b.day)};
}
// What deserves a look, in words; '' when nothing does.
export function attention(stats){
 if(stats.missed>=2)return 'nebija '+stats.missed+'× pēc kārtas';
 if(stats.total>=4&&stats.percent<65)return 'reti nāk';
 return '';
}
// The journal of one group: its dates with marks, oldest first.
export function journal(register,group,{from='',to='9999-12-31'}={}){
 return [...new Set(records(register,{group,from,to}).map(r=>r.date))].sort();
}
// A cell that starts like a formula is made text: the table is pasted into Excel or Sheets.
const cell=value=>{const v=String(value).replace(/[\t\r\n]+/g,' ');return /^[=+\-@]/.test(v)?"'"+v:v;};
export function journalTable(register,group,range){
 const dates=journal(register,group,range);
 return [['Dalībnieks',...dates],...membersOf(register,group).map(m=>[m.name,...dates.map(d=>{
  const x=markOf(register,group,d,m.id);
  return [STATUS_LABEL[x.status]||'',x.effort||'',x.reason&&'('+x.reason+')'].filter(Boolean).join(' ');
 })])].map(row=>row.map(cell).join('\t')).join('\n');
}
