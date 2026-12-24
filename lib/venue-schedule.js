// Objekta nodarbību grafiks: the weekly class schedule of a venue. Pure rules shared
// by the editor (/registre-vietu/grafiks), /api/venue-schedule and the venue page.
//
// The document (meets_venue_schedules.draft):
//   step      minutes of one row in the editor's grid (15, 30, 45, 60)
//   days      open weekdays, ISO numbers 1 = Monday … 7 = Sunday
//   hours     {mode:'all'|'each', all:['08:00','21:00'], each:{'6':['10:00','14:00']}}
//             the active hours; an entry may still have its own time outside them
//   holidays  closed on public holidays;  closed  other closed dates (ISO)
//   halls     [{key,name}]
//   people    [{key,name,phone,email,phone_public,email_public}]
//   items     [{key,hall,days,from,to,title,description,person,reserved}], every week
// Times are Riga wall-clock 'HH:MM'. The public copy has the same shape without the
// private fields: meets_private.venue_schedule_public() and publicSchedule() below.
import {addIsoDays} from './event-date.js';

export const STEPS=[15,30,45,60];
export const WEEK=[1,2,3,4,5,6,7];
export const DAY_NAMES=['','Pirmdiena','Otrdiena','Trešdiena','Ceturtdiena','Piektdiena','Sestdiena','Svētdiena'];
export const DAY_ON=['','pirmdien','otrdien','trešdien','ceturtdien','piektdien','sestdien','svētdien'];
export const DAY_SHORT=['','Pr','Ot','Tr','Ce','Pk','Se','Sv'];
const MONTHS=['janvāris','februāris','marts','aprīlis','maijs','jūnijs','jūlijs','augusts','septembris','oktobris','novembris','decembris'];
export const LIMITS={halls:12,people:60,items:300,closed:60,title:80,description:160,name:80,hall:60};
export const RESERVED='Rezervēts';

const HHMM=/^([01]\d|2[0-3]):[0-5]\d$/;
const ISO=/^\d{4}-\d{2}-\d{2}$/;
const KEY=/^[a-z0-9]{1,12}$/;
const PHONE=/^\+?[0-9][0-9 ()-]{4,28}$/;
const EMAIL=/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;

export const isTime=value=>HHMM.test(String(value||''));
export const toMinutes=value=>Number(value.slice(0,2))*60+Number(value.slice(3,5));
export const fromMinutes=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
function isDate(value){return ISO.test(value||'')&&!Number.isNaN(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;}
// 1 = Monday … 7 = Sunday.
export function weekday(iso){return (new Date(iso+'T12:00:00Z').getUTCDay()+6)%7+1;}
export function weekStart(iso){return addIsoDays(iso,1-weekday(iso));}
export function dateLabel(iso){return Number(iso.slice(8,10))+'. '+MONTHS[Number(iso.slice(5,7))-1];}
export function weekLabel(start){
 const end=addIsoDays(start,6);
 return start.slice(5,7)===end.slice(5,7)?Number(start.slice(8,10))+'.–'+dateLabel(end):dateLabel(start)+' – '+dateLabel(end);
}

export function emptySchedule(){
 return {step:30,days:[...WEEK],hours:{mode:'all',all:['08:00','21:00'],each:{}},holidays:true,closed:[],
  halls:[{key:'h1',name:'Zāle'}],people:[],items:[]};
}

// ---------------------------------------------------------------- checking
const text=(value,max)=>String(value??'').replace(/\s+/g,' ').trim().slice(0,max);
function cleanRange(value,label){
 const [from,to]=Array.isArray(value)?value:[];
 if(!isTime(from)||!isTime(to)||to<=from)throw Error('Pārbaudi laiku'+(label?' ('+label+')':'')+': beigām jābūt pēc sākuma.');
 return [from,to];
}
function cleanDays(value){return [...new Set((Array.isArray(value)?value:[]).map(Number))].filter(n=>WEEK.includes(n)).sort((a,b)=>a-b);}
function cleanHall(h){
 const name=text(h?.name,LIMITS.hall);
 if(!KEY.test(h?.key||'')||!name)throw Error('Ieraksti zāles nosaukumu.');
 return {key:h.key,name};
}
export function cleanPerson(p){
 const name=text(p?.name,LIMITS.name),phone=text(p?.phone,30),email=text(p?.email,254);
 if(!KEY.test(p?.key||'')||!name)throw Error('Ieraksti atbildīgā vārdu.');
 if(phone&&!PHONE.test(phone))throw Error('Pārbaudi telefona numuru ('+name+').');
 if(email&&!EMAIL.test(email))throw Error('Pārbaudi e-pasta adresi ('+name+').');
 return {key:p.key,name,phone,email,phone_public:p.phone_public===true,email_public:p.email_public===true};
}
export function cleanItem(i,halls,people){
 const reserved=i?.reserved===true,title=text(i?.title,LIMITS.title),days=cleanDays(i?.days);
 if(!KEY.test(i?.key||''))throw Error('Nederīgs grafika ieraksts.');
 if(!title&&!reserved)throw Error('Ieraksti nosaukumu.');
 if(!halls.some(h=>h.key===i.hall))throw Error('Izvēlies zāli.');
 if(!days.length)throw Error('Izvēlies vismaz vienu dienu.');
 const [from,to]=cleanRange([i.from,i.to],title||RESERVED);
 return {key:i.key,hall:i.hall,days,from,to,title,description:reserved?'':text(i.description,LIMITS.description),
  person:!reserved&&people.some(p=>p.key===i.person)?i.person:'',reserved};
}
function unique(list,message){
 if(new Set(list.map(x=>x.key)).size!==list.length)throw Error(message);
 return list;
}
// The whole document, checked; throws an Error with a text for the organizer.
export function cleanSchedule(input){
 if(!input||typeof input!=='object')throw Error('Grafika dati nav pilni.');
 const arrays=[['halls','zāļu'],['people','atbildīgo'],['items','ierakstu'],['closed','slēgto dienu']];
 for(const [key,label] of arrays){
  if(!Array.isArray(input[key]))throw Error('Grafika dati nav pilni.');
  if(input[key].length>LIMITS[key])throw Error('Par daudz '+label+': vienā grafikā var būt līdz '+LIMITS[key]+'.');
 }
 if(!STEPS.includes(input.step))throw Error('Izvēlies laika soli.');
 const days=cleanDays(input.days);
 if(!days.length)throw Error('Izvēlies vismaz vienu dienu, kad objekts ir atvērts.');
 const each={};
 for(const n of WEEK)if(input.hours?.each?.[n])each[n]=cleanRange(input.hours.each[n],DAY_NAMES[n]);
 const hours={mode:input.hours?.mode==='each'?'each':'all',all:cleanRange(input.hours?.all,'aktīvās stundas'),each};
 const halls=unique(input.halls.map(cleanHall),'Divām zālēm ir viena atslēga.');
 if(!halls.length)throw Error('Pievieno vismaz vienu zāli.');
 const people=unique(input.people.map(cleanPerson),'Diviem atbildīgajiem ir viena atslēga.');
 const items=unique(input.items.map(i=>cleanItem(i,halls,people)),'Diviem ierakstiem ir viena atslēga.');
 const closed=[...new Set(input.closed)].filter(isDate).sort();
 return {step:input.step,days,hours,holidays:input.holidays===true,closed,halls,people,items};
}

// A stored document for showing: what cannot be read is left out, nothing throws.
// Returns null when there is no usable schedule.
export function readSchedule(input){
 if(!input||typeof input!=='object')return null;
 const keep=(list,clean)=>(Array.isArray(list)?list:[]).flatMap(x=>{try{return [clean(x)];}catch{return [];}});
 const base=emptySchedule();
 const halls=keep(input.halls,cleanHall),people=keep(input.people,cleanPerson);
 if(!halls.length)return null;
 let all=base.hours.all;try{all=cleanRange(input.hours?.all);}catch{}
 const each={};for(const n of WEEK)try{each[n]=cleanRange(input.hours?.each?.[n]);}catch{}
 const days=cleanDays(input.days);
 return {step:STEPS.includes(input.step)?input.step:base.step,days:days.length?days:base.days,
  hours:{mode:input.hours?.mode==='each'?'each':'all',all,each},holidays:input.holidays===true,
  closed:(Array.isArray(input.closed)?input.closed:[]).filter(isDate).sort(),
  halls,people,items:keep(input.items,i=>cleanItem(i,halls,people))};
}

// What visitors see of a draft; the database builds the same copy when publishing
// (tests/sql/venue-schedule.test.sql). Used for the editor's preview.
export function publicSchedule(draft){
 const used=new Set(draft.items.filter(i=>!i.reserved).map(i=>i.person));
 return {...draft,
  people:draft.people.filter(p=>used.has(p.key)).map(p=>({key:p.key,name:p.name,phone:p.phone_public?p.phone:'',email:p.email_public?p.email:''})),
  items:draft.items.map(i=>i.reserved?{...i,title:'',description:'',person:''}:i)};
}

// ---------------------------------------------------------------- closed days
export function easterSunday(year){
 const a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4,g=Math.floor((8*b+13)/25);
 const h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451);
 const month=Math.floor((h+l-7*m+114)/31),day=(h+l-7*m+114)%31+1;
 return year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
}
// Public holidays by the law "Par svētku, atceres un atzīmējamām dienām" (likumi.lv 72608).
// 4 May and 18 November move to the next working day from a weekend. The closing day of
// the Song and Dance Celebration has no fixed date: the organizer adds it as a closed date.
export function publicHolidays(year){
 const easter=easterSunday(year),may1=year+'-05-01';
 const mothers=addIsoDays(may1,(7-weekday(may1))%7+7);
 const days=[[year+'-01-01','Jaungada diena'],[addIsoDays(easter,-2),'Lielā Piektdiena'],[easter,'Lieldienas'],[addIsoDays(easter,1),'Otrās Lieldienas'],
  [may1,'Darba svētki'],[year+'-05-04','Neatkarības atjaunošanas diena'],[mothers,'Mātes diena'],[addIsoDays(easter,49),'Vasarsvētki'],
  [year+'-06-23','Līgo diena'],[year+'-06-24','Jāņu diena'],[year+'-11-18','Proklamēšanas diena'],
  [year+'-12-24','Ziemassvētku vakars'],[year+'-12-25','Ziemassvētki'],[year+'-12-26','Otrie Ziemassvētki'],[year+'-12-31','Vecgada diena']];
 const map=new Map(days);
 for(const iso of [year+'-05-04',year+'-11-18']){
  const n=weekday(iso);
  if(n>5)map.set(addIsoDays(iso,8-n),'Pārcelta brīvdiena');
 }
 return map;
}
const holidayCache=new Map();
function holidayName(iso){
 const year=Number(iso.slice(0,4));
 if(!holidayCache.has(year))holidayCache.set(year,publicHolidays(year));
 return holidayCache.get(year).get(iso)||'';
}
// Why the venue is closed on a date: a holiday's name, "Slēgts", or '' when it is open.
export function closedOn(schedule,iso){
 if(schedule.closed.includes(iso))return (schedule.holidays&&holidayName(iso))||'Slēgts';
 return schedule.holidays?holidayName(iso):'';
}
// The next closed dates that fall on an open weekday, for the editor's hint.
export function nextHolidays(schedule,today,count=3){
 const out=[];
 for(let i=0;i<400&&out.length<count;i++){
  const iso=addIsoDays(today,i),name=holidayName(iso);
  if(name&&schedule.days.includes(weekday(iso)))out.push({iso,name});
 }
 return out;
}

// ---------------------------------------------------------------- reading
export function hoursOf(schedule,day){return (schedule.hours.mode==='each'&&schedule.hours.each[day])||schedule.hours.all;}
export const hallName=(schedule,key)=>schedule.halls.find(h=>h.key===key)?.name||'';
export const personOf=(schedule,item)=>schedule.people.find(p=>p.key===item?.person)||null;
export const itemTitle=item=>item.reserved?RESERVED:item.title;
const byTime=(a,b)=>a.from.localeCompare(b.from)||a.to.localeCompare(b.to);
// Entries of one weekday (a closed weekday has none), of one hall or of all of them.
export function entriesOn(schedule,day,hall=''){
 if(!schedule.days.includes(day))return [];
 const order=new Map(schedule.halls.map((h,i)=>[h.key,i]));
 return schedule.items.filter(i=>i.days.includes(day)&&(!hall||i.hall===hall)).sort((a,b)=>byTime(a,b)||order.get(a.hall)-order.get(b.hall));
}
// Whether there is anything to show to visitors.
export function hasEntries(schedule){return Boolean(schedule)&&schedule.days.some(day=>entriesOn(schedule,day).length>0);}

// Entries that overlap in one column are drawn side by side: [{item,lane,lanes}].
export function lanes(entries){
 const out=[];let group=[],end='';
 const close=()=>{const n=Math.max(0,...group.map(g=>g.lane+1));group.forEach(g=>{g.lanes=n;});out.push(...group);group=[];};
 for(const item of [...entries].sort(byTime)){
  if(group.length&&item.from>=end){close();end='';}
  let lane=0;while(group.some(g=>g.lane===lane&&g.item.to>item.from))lane++;
  group.push({item,lane,lanes:1});
  if(item.to>end)end=item.to;
 }
 close();
 return out;
}

// A vertical time axis: one row per hour, and two or more hours without any entry
// folded into one low strip. y(minutes) gives the position in pixels.
export function timeAxis(entries,{hour=60,fold=34}={}){
 const busy=new Set();
 for(const e of entries)for(let h=Math.floor(toMinutes(e.from)/60);h<Math.ceil(toMinutes(e.to)/60);h++)busy.add(h);
 const rows=[];let top=0;
 if(busy.size){
  const last=Math.max(...busy);
  for(let h=Math.min(...busy);h<=last;){
   let to=h+1;
   if(!busy.has(h)){while(!busy.has(to))to++;}
   const folded=!busy.has(h)&&to-h>1;
   rows.push({from:h,to,top,height:folded?fold:hour*(to-h),folded});
   top+=rows.at(-1).height;h=to;
  }
 }
 const y=minutes=>{
  const row=rows.find(r=>minutes>=r.from*60&&minutes<r.to*60)||rows.at(-1);
  return row?row.top+(minutes-row.from*60)/((row.to-row.from)*60)*row.height:0;
 };
 return {rows,height:top,y};
}

// "Nodarbības": one line per hall, name and person, with its times on each weekday.
export function activities(schedule,query=''){
 const q=String(query).trim().toLocaleLowerCase('lv');
 return schedule.halls.map(hall=>{
  const map=new Map();
  for(const item of schedule.items){
   if(item.hall!==hall.key||item.reserved)continue;
   const days=item.days.filter(d=>schedule.days.includes(d));
   if(!days.length)continue;
   const key=item.title.toLocaleLowerCase('lv')+'|'+item.person;
   const person=personOf(schedule,item);
   if(q&&!(item.title+' '+(person?.name||'')+' '+item.description).toLocaleLowerCase('lv').includes(q))continue;
   if(!map.has(key))map.set(key,{key:hall.key+'|'+key,title:item.title,description:'',person,times:{}});
   const row=map.get(key);
   if(!row.description)row.description=item.description;
   for(const day of days)(row.times[day]=row.times[day]||[]).push({from:item.from,to:item.to});
  }
  const rows=[...map.values()];
  rows.forEach(row=>Object.values(row.times).forEach(list=>list.sort(byTime)));
  return {hall,rows};
 }).filter(group=>group.rows.length);
}
// The other weekly times of the same activity (same name and person, any hall).
export function otherTimes(schedule,item,day){
 if(!item||item.reserved)return [];
 return WEEK.flatMap(d=>entriesOn(schedule,d).filter(i=>!i.reserved&&i.title===item.title&&i.person===item.person&&!(i.key===item.key&&d===day))
  .map(i=>({day:d,from:i.from,key:i.key})));
}
// What a person does here, for the list of contacts: "Total Body, Mazuļu rīts".
export function personWork(schedule,key){
 return [...new Set(schedule.items.filter(i=>i.person===key&&!i.reserved).map(i=>i.title))].join(', ');
}
// The entry the page opens with: the first one from today on, in this hall.
export function firstEntry(schedule,hall,today){
 for(let i=0;i<7;i++){
  const date=addIsoDays(today,i),item=closedOn(schedule,date)?null:entriesOn(schedule,weekday(date),hall).find(e=>!e.reserved);
  if(item)return {item,date};
 }
 return null;
}

// ---------------------------------------------------------------- editing
export function overlap(schedule,item){
 if(!isTime(item.from)||!isTime(item.to))return null;
 for(const other of schedule.items){
  if(other.key===item.key||other.hall!==item.hall||other.from>=item.to||item.from>=other.to)continue;
  const day=other.days.find(d=>item.days.includes(d));
  if(day)return {other,day};
 }
 return null;
}
// Free time of a day in one hall within the active hours, at least 15 minutes long.
export function freeGaps(schedule,day,hall){
 const [open,close]=hoursOf(schedule,day),out=[];
 let at=open;
 for(const e of entriesOn(schedule,day,hall)){
  if(e.from>at)out.push({from:at,to:e.from<close?e.from:close});
  if(e.to>at)at=e.to;
 }
 if(at<close)out.push({from:at,to:close});
 return out.filter(g=>g.to>g.from&&toMinutes(g.to)-toMinutes(g.from)>=15);
}
export function nextKey(list,prefix){
 const used=new Set(list.map(x=>x.key));let n=list.length+1;
 while(used.has(prefix+n))n++;
 return prefix+n;
}
const sameName=(a,b)=>text(a,LIMITS.name).toLocaleLowerCase('lv')===text(b,LIMITS.name).toLocaleLowerCase('lv');
export const findPerson=(schedule,name)=>text(name,LIMITS.name)?schedule.people.find(p=>sameName(p.name,name))||null:null;
// People without any entry are dropped, so contacts are not kept longer than needed.
function usedPeople(people,items){const used=new Set(items.map(i=>i.person));return people.filter(p=>used.has(p.key));}
// Saves the form of one entry: {key?,hall,days,from,to,title,description,reserved} and the
// person in charge {name,phone,email,phone_public,email_public}. Throws a readable Error.
export function saveEntry(schedule,entry,contact={}){
 let people=schedule.people,person='';
 if(entry.reserved!==true&&text(contact.name,LIMITS.name)){
  const known=findPerson(schedule,contact.name);
  const next=cleanPerson({...contact,key:known?.key||nextKey(people,'p')});
  people=known?people.map(p=>p.key===next.key?next:p):[...people,next];
  person=next.key;
 }
 const item=cleanItem({...entry,person,key:entry.key||nextKey(schedule.items,'i')},schedule.halls,people);
 const items=schedule.items.some(i=>i.key===item.key)?schedule.items.map(i=>i.key===item.key?item:i):[...schedule.items,item];
 if(items.length>LIMITS.items)throw Error('Vienā grafikā var būt līdz '+LIMITS.items+' ierakstiem.');
 return {schedule:{...schedule,items,people:usedPeople(people,items)},key:item.key};
}
export function removeEntry(schedule,key){
 const items=schedule.items.filter(i=>i.key!==key);
 return {...schedule,items,people:usedPeople(schedule.people,items)};
}
export function removeHall(schedule,key){
 if(schedule.halls.length<2)return schedule;
 const items=schedule.items.filter(i=>i.hall!==key);
 return {...schedule,halls:schedule.halls.filter(h=>h.key!==key),items,people:usedPeople(schedule.people,items)};
}

// ---------------------------------------------------------------- printing
// The week of one hall on A4 landscape sheets (/vietas/<id>/druka): a column for each day the
// hall is used, its entries by time. Text keeps its size (app/vietas/[id]/druka/print.css), so
// a day that does not fit goes on in the same column of the next sheet. The heights are an
// estimate in millimetres on the safe side: letters about 2.7 mm wide at 12 pt, 2.2 mm at 10 pt.
export const PRINT={width:277,body:128,gap:3};
const lineCount=(value,width,letter)=>{
 const room=Math.max(4,Math.floor(width/letter));let lines=1,used=0;
 for(const word of String(value||'').split(/\s+/).filter(Boolean)){
  let length=word.length;
  if(used&&used+1+length<=room){used+=1+length;continue;}
  if(used){lines++;used=0;}
  while(length>room){lines++;length-=room;}
  used=length;
 }
 return lines;
};
export function entryHeight(schedule,item,columns){
 const width=(PRINT.width-PRINT.gap*(columns-1))/columns-6,person=item.reserved?null:personOf(schedule,item);
 return 5+5.4+5.4*lineCount(itemTitle(item),width,2.7)+(person?4.6*lineCount(person.name,width,2.2):0);
}
export function printSheets(schedule,hall){
 const days=schedule.days.map(day=>({day,entries:entriesOn(schedule,day,hall)})).filter(d=>d.entries.length);
 const parts=days.map(({entries})=>{
  const pages=[[]];let used=0;
  for(const item of entries){
   const height=entryHeight(schedule,item,days.length);
   if(used&&used+height>PRINT.body){pages.push([]);used=0;}
   pages.at(-1).push(item);used+=height;
  }
  return pages;
 });
 const count=Math.max(0,...parts.map(p=>p.length));
 return Array.from({length:count},(_,i)=>({hall,part:i+1,parts:count,days:days.map((d,n)=>({day:d.day,entries:parts[n][i]||[]}))}));
}
// Closed dates still ahead, for the foot of the sheet.
export function closedAhead(schedule,today,limit=6){return schedule.closed.filter(iso=>iso>=today).slice(0,limit);}
