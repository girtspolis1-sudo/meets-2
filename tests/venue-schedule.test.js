import test from 'node:test';
import assert from 'node:assert/strict';
import {PRINT,entryHeight,printSheets,closedAhead,activities,cleanSchedule,closedOn,easterSunday,emptySchedule,entriesOn,firstEntry,freeGaps,hasEntries,hoursOf,lanes,nextHolidays,otherTimes,overlap,
 personWork,publicHolidays,publicSchedule,readSchedule,removeEntry,removeHall,saveEntry,timeAxis,weekLabel,weekStart,weekday} from '../lib/venue-schedule.js';

const item=(key,hall,days,from,to,title,person='',more={})=>({key,hall,days,from,to,title,description:'',person,reserved:false,...more});
const club=()=>({...emptySchedule(),days:[1,2,3,4,5,6],
 halls:[{key:'h1',name:'Lielā zāle'},{key:'h2',name:'Baseins'}],
 people:[
  {key:'p1',name:'Dace',phone:'+371 2000 0001',email:'dace@example.lv',phone_public:true,email_public:false},
  {key:'p2',name:'Ilga',phone:'+371 2000 0002',email:'ilga@example.lv',phone_public:false,email_public:true}],
 items:[
  item('i1','h1',[2],'10:00','12:00','Mazuļu rīts','p1',{description:'Līdz 3 gadiem'}),
  item('i2','h1',[2,4],'18:00','19:00','Fit Pilates','p2'),
  item('i3','h2',[2,4],'09:30','10:15','Ūdens aerobika','p2'),
  item('i4','h2',[4],'16:45','17:30','Skolas grupa','',{reserved:true})]});

test('a complete schedule passes the check unchanged',()=>{
 assert.deepEqual(cleanSchedule(club()),club());
 assert.deepEqual(cleanSchedule(emptySchedule()),emptySchedule());
});

test('the check explains what to fix',()=>{
 const bad=(change,message)=>assert.throws(()=>cleanSchedule(change(club())),message);
 bad(s=>({...s,step:20}),/laika soli/);
 bad(s=>({...s,days:[]}),/vienu dienu/);
 bad(s=>({...s,hours:{...s.hours,all:['21:00','08:00']}}),/aktīvās stundas/);
 bad(s=>({...s,hours:{mode:'each',all:['08:00','21:00'],each:{6:['14:00','10:00']}}}),/Sestdiena/);
 bad(s=>({...s,halls:[]}),/vienu zāli/);
 bad(s=>({...s,items:[item('i1','h1',[2],'10:00','12:00','')]}),/nosaukumu/);
 bad(s=>({...s,items:[item('i1','h9',[2],'10:00','12:00','X')]}),/zāli/);
 bad(s=>({...s,items:[item('i1','h1',[],'10:00','12:00','X')]}),/dienu/);
 bad(s=>({...s,items:[item('i1','h1',[2],'12:00','12:00','X')]}),/beigām/);
 bad(s=>({...s,people:[{...s.people[0],phone:'zvani'}]}),/telefona/);
 bad(s=>({...s,people:[{...s.people[0],email:'dace(at)example.lv'}]}),/e-pasta/);
 bad(s=>({...s,items:[s.items[0],s.items[0]]}),/viena atslēga/);
 bad(()=>null,/nav pilni/);
 // The API passes these texts to the organizer: one line, a capital first.
 try{cleanSchedule({...club(),step:1});}catch(e){assert.match(e.message,/^[A-ZĀČĒĢĪĶĻŅŠŪŽ][^\n]{3,120}$/);}
});

test('reading a stored schedule never throws and leaves out what is broken',()=>{
 assert.equal(readSchedule(null),null);
 assert.equal(readSchedule({halls:'x'}),null);
 const s=readSchedule({...club(),step:7,closed:['2027-02-30','2027-01-02'],items:[...club().items,{key:'i9'},null]});
 assert.equal(s.items.length,4);
 assert.equal(s.step,30);
 assert.deepEqual(s.closed,['2027-01-02']);
 assert.equal(hasEntries(s),true);
 assert.equal(hasEntries(readSchedule(emptySchedule())),false);
});

test('visitors get only ticked contacts and no details of a reserved time',()=>{
 const p=publicSchedule(club());
 assert.deepEqual(p.people,[{key:'p1',name:'Dace',phone:'+371 2000 0001',email:''},{key:'p2',name:'Ilga',phone:'',email:'ilga@example.lv'}]);
 assert.deepEqual(p.items[3],{key:'i4',hall:'h2',days:[4],from:'16:45',to:'17:30',title:'',description:'',person:'',reserved:true});
 assert.doesNotMatch(JSON.stringify(p),/Skolas|dace@|2000 0002/);
});

test('public holidays follow the law, with the two moving days',()=>{
 assert.equal(easterSunday(2026),'2026-04-05');
 assert.equal(easterSunday(2027),'2027-03-28');
 assert.equal(easterSunday(2028),'2028-04-16');
 const h=publicHolidays(2027);
 assert.equal(h.get('2027-03-26'),'Lielā Piektdiena');
 assert.equal(h.get('2027-03-29'),'Otrās Lieldienas');
 assert.equal(h.get('2027-05-09'),'Mātes diena');
 assert.equal(h.get('2027-05-16'),'Vasarsvētki');
 // 4 May 2027 is a Tuesday, 18 November a Thursday: nothing moves.
 assert.equal([...h.values()].includes('Pārcelta brīvdiena'),false);
 // 4 May 2030 is a Saturday, 18 November 2029 a Sunday.
 assert.equal(publicHolidays(2030).get('2030-05-06'),'Pārcelta brīvdiena');
 assert.equal(publicHolidays(2029).get('2029-11-19'),'Pārcelta brīvdiena');
 assert.equal(publicHolidays(2022).get('2022-05-08'),'Mātes diena');
});

test('closed dates: holidays by choice, others always',()=>{
 const s={...club(),closed:['2027-01-02']};
 assert.equal(closedOn(s,'2027-01-01'),'Jaungada diena');
 assert.equal(closedOn(s,'2027-01-02'),'Slēgts');
 assert.equal(closedOn(s,'2027-01-05'),'');
 assert.equal(closedOn({...s,holidays:false},'2027-01-01'),'');
 assert.deepEqual(nextHolidays(s,'2026-12-24',3).map(x=>x.iso),['2026-12-24','2026-12-25','2026-12-26']);
 // Sunday is not an open day here, so Easter Sunday is not announced.
 assert.deepEqual(nextHolidays(s,'2027-03-27',1).map(x=>x.iso),['2027-03-29']);
});

test('weeks and labels',()=>{
 assert.equal(weekday('2026-12-24'),4);
 assert.equal(weekday('2027-01-03'),7);
 assert.equal(weekStart('2027-01-03'),'2026-12-28');
 assert.equal(weekLabel('2027-01-11'),'11.–17. janvāris');
 assert.equal(weekLabel('2026-12-28'),'28. decembris – 3. janvāris');
});

test('entries of a day: by hall, by time, none on a day that is switched off',()=>{
 const s=club();
 assert.deepEqual(entriesOn(s,2).map(i=>i.key),['i3','i1','i2']);
 assert.deepEqual(entriesOn(s,4,'h2').map(i=>i.key),['i3','i4']);
 assert.deepEqual(entriesOn({...s,days:[1]},2),[]);
 assert.deepEqual(hoursOf({...s,hours:{mode:'each',all:['08:00','21:00'],each:{6:['10:00','14:00']}}},6),['10:00','14:00']);
 assert.deepEqual(hoursOf({...s,hours:{mode:'all',all:['08:00','21:00'],each:{6:['10:00','14:00']}}},6),['08:00','21:00']);
});

test('the time axis folds a long empty stretch and keeps a single empty hour',()=>{
 const axis=timeAxis([{from:'08:30',to:'10:00'},{from:'11:00',to:'12:15'},{from:'17:00',to:'18:30'}],{hour:60,fold:34});
 assert.deepEqual(axis.rows.map(r=>[r.from,r.to,r.folded]),[[8,9,false],[9,10,false],[10,11,false],[11,12,false],[12,13,false],[13,17,true],[17,18,false],[18,19,false]]);
 assert.equal(axis.height,7*60+34);
 assert.equal(axis.y(8*60+30),30);
 assert.equal(axis.y(17*60),5*60+34);
 assert.equal(axis.y(18*60+30),6*60+34+30);
 assert.equal(axis.y(19*60),axis.height);
 assert.deepEqual(timeAxis([]).rows,[]);
});

test('overlapping entries get their own lanes, others the full width',()=>{
 const l=lanes([item('a','h1',[1],'10:00','11:00','A'),item('b','h1',[1],'10:30','11:30','B'),item('c','h1',[1],'11:00','12:00','C'),item('d','h1',[1],'12:00','13:00','D')]);
 assert.deepEqual(l.map(x=>[x.item.key,x.lane,x.lanes]),[['a',0,2],['b',1,2],['c',0,2],['d',0,1]]);
});

test('activities: one line with times by weekday, search by name and person',()=>{
 const s=club(),all=activities(s);
 assert.deepEqual(all.map(g=>[g.hall.name,g.rows.map(r=>r.title)]),[['Lielā zāle',['Mazuļu rīts','Fit Pilates']],['Baseins',['Ūdens aerobika']]]);
 assert.deepEqual(all[0].rows[1].times,{2:[{from:'18:00',to:'19:00'}],4:[{from:'18:00',to:'19:00'}]});
 assert.deepEqual(activities(s,'ilga').flatMap(g=>g.rows.map(r=>r.title)),['Fit Pilates','Ūdens aerobika']);
 assert.deepEqual(activities(s,'nav tāda'),[]);
 assert.equal(personWork(s,'p2'),'Fit Pilates, Ūdens aerobika');
 assert.deepEqual(otherTimes(s,s.items[1],2),[{day:4,from:'18:00',key:'i2'}]);
});

test('the page opens with the next entry, past closed days',()=>{
 const s=club();
 assert.deepEqual(firstEntry(s,'h1','2027-01-13'),{item:s.items[1],date:'2027-01-14'});
 // 24 December 2026 is a Thursday and a holiday: the next one is on Tuesday.
 assert.equal(firstEntry(s,'h1','2026-12-24').date,'2026-12-29');
 assert.equal(firstEntry(emptySchedule(),'h1','2027-01-13'),null);
});

test('free time within the active hours',()=>{
 assert.deepEqual(freeGaps(club(),2,'h1'),[{from:'08:00',to:'10:00'},{from:'12:00',to:'18:00'},{from:'19:00',to:'21:00'}]);
 assert.deepEqual(freeGaps(club(),6,'h1'),[{from:'08:00',to:'21:00'}]);
});

test('overlaps are found in the same hall and on a shared day only',()=>{
 const s=club(),at=(hall,days,from,to)=>overlap(s,{key:'new',hall,days,from,to});
 assert.equal(at('h1',[4],'18:30','19:30').other.key,'i2');
 assert.equal(at('h1',[4],'19:00','20:00'),null);
 assert.equal(at('h1',[1],'18:30','19:30'),null);
 assert.equal(at('h2',[4],'18:30','19:30'),null);
 assert.equal(overlap(s,s.items[1]),null);
});

test('saving an entry adds the person, and contacts are shared by their entries',()=>{
 let {schedule:s,key}=saveEntry(club(),{hall:'h1',days:[3,5],from:'12:00',to:'13:15',title:' Stiepšanās ',description:'',reserved:false},{name:'Anna',phone:'+371 2000 0011',email:'',phone_public:true,email_public:false});
 assert.equal(key,'i5');
 assert.equal(s.items.at(-1).title,'Stiepšanās');
 assert.equal(s.people.at(-1).name,'Anna');
 // The same name in another case is the same person: new contacts replace the old ones.
 ({schedule:s}=saveEntry(s,{...s.items[0]},{name:'dace',phone:'+371 2000 0099',email:'',phone_public:false,email_public:false}));
 assert.equal(s.people.length,3);
 assert.equal(s.people[0].phone,'+371 2000 0099');
 // Without entries the contacts go too.
 s=removeEntry(s,'i5');
 assert.equal(s.people.some(p=>p.name==='Anna'),false);
 assert.throws(()=>saveEntry(s,{hall:'h1',days:[3],from:'12:00',to:'13:00',title:'',reserved:false}),/nosaukumu/);
 assert.doesNotThrow(()=>saveEntry(s,{hall:'h1',days:[3],from:'12:00',to:'13:00',title:'',reserved:true}));
 assert.doesNotThrow(()=>cleanSchedule(s));
});

test('removing a hall removes its entries; the last hall stays',()=>{
 const s=removeHall(club(),'h2');
 assert.deepEqual(s.items.map(i=>i.key),['i1','i2']);
 assert.equal(removeHall(s,'h1').halls.length,1);
});

test('a hall prints as one sheet with the days it is used on',()=>{
 const s=club();
 const [sheet,...rest]=printSheets(s,'h2');
 assert.equal(rest.length,0);
 assert.deepEqual([sheet.part,sheet.parts],[1,1]);
 assert.deepEqual(sheet.days.map(d=>[d.day,d.entries.map(i=>i.key)]),[[2,['i3']],[4,['i3','i4']]]);
 assert.deepEqual(printSheets({...s,items:s.items.filter(i=>i.hall==='h1')},'h2'),[]);
 assert.equal(printSheets({...s,items:[item('a','h1',[3],'10:00','11:00','Joga')]},'h1')[0].days.length,1);
});

test('a day that does not fit goes on in the same column of the next sheet',()=>{
 const items=Array.from({length:60},(_,i)=>{const day=i%7+1,n=Math.floor(i/7),from=String(8+n).padStart(2,'0');
  return item('n'+i,'h1',[day],from+':00',from+':45','Vingrošana pieaugušajiem '+i,'p1');});
 const s={...club(),days:[1,2,3,4,5,6,7],items};
 const sheets=printSheets(s,'h1');
 assert(sheets.length>1);
 assert(sheets.every((p,i)=>p.part===i+1&&p.parts===sheets.length&&p.days.length===7));
 // Every entry is printed once, in order, and no column is over the sheet.
 for(const day of s.days){
  const printed=sheets.flatMap(p=>p.days.find(d=>d.day===day).entries.map(i=>i.key));
  assert.deepEqual(printed,entriesOn(s,day,'h1').map(i=>i.key));
 }
 for(const p of sheets)for(const d of p.days)assert(d.entries.reduce((sum,i)=>sum+entryHeight(s,i,7),0)<=PRINT.body);
});

test('the foot of the sheet names only closed dates that are ahead',()=>{
 const s={...club(),closed:['2026-12-20','2026-12-31','2027-01-02']};
 assert.deepEqual(closedAhead(s,'2026-12-24'),['2026-12-31','2027-01-02']);
});
