import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {addIsoDays} from '../lib/event-date.js';
import {NO_WORD,REASONS,attention,clashOf,cleanGroup,cleanMark,cleanMember,emptyRegister,holidayOn,journal,journalTable,markKey,markOf,membersOf,memberStats,nextToMark,occupancy,progress,records,removeGroup,removeMember,runsOn,saveGroup,saveMember,sessionsOn,setMark,statistics} from '../lib/training-register.js';
import {demoRegister} from '../lib/demo/training-seed.js';
import {answerDemo,freshDb} from '../lib/demo/backend.js';
import {DEMO_ORG} from '../lib/demo/seed.js';
import {DEMO_TOKEN,enterDemo} from '../lib/demo/state.js';
import {rigaDate} from '../lib/meets-personal.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const TODAY='2026-10-21'; // a Wednesday, no holidays around it
const GROUP={name:' Futbols  U10 ',place:'Stadions',hall:'Laukums',description:'',coach:'',days:[3,1,1],from:'17:00',to:'18:00'};
const made=(id,today=TODAY)=>({newId:id,today});
function small(){
 let r=saveGroup(emptyRegister(),'',GROUP,made('g'));
 r=saveMember(r,'',{name:'Anna A.',birth_year:'2016',groups:['g']},made('a'));
 return saveMember(r,'',{name:'Bruno B.',groups:['g']},made('b'));
}
const mark=(r,date,member,m,today=TODAY)=>setMark(r,{group:'g',date,member,mark:m},today);

test('a group and a participant are checked and tidied',()=>{
 assert.deepEqual(cleanGroup(GROUP),{...GROUP,name:'Futbols U10',days:[1,3]});
 for(const [patch,words] of [[{name:' '},/nosaukumu/],[{place:''},/lokāciju/],[{hall:''},/objektu/],[{days:[9]},/dienu/],[{from:''},/laiku/],[{to:'16:00'},/pēc sākuma/]])
  assert.throws(()=>cleanGroup({...GROUP,...patch}),words);
 const groups=[{id:'g'}];
 assert.equal(cleanMember({name:'A',birth_year:'2016',groups:['g','x','g']},groups,TODAY).groups.length,1);
 for(const birth_year of ['16','2999','abcd'])assert.throws(()=>cleanMember({name:'A',birth_year,groups:['g']},groups,TODAY),/gadam/);
 assert.throws(()=>cleanMember({name:'A',groups:['x']},groups,TODAY),/grupu/);
});
test('a mark keeps only what belongs to it, and health is not a reason',()=>{
 assert.deepEqual(cleanMark({status:'away',reason:NO_WORD,effort:4}),{status:'away',reason:NO_WORD,effort:0,note:''});
 assert.deepEqual(cleanMark({status:'here',reason:NO_WORD,effort:4}),{status:'here',reason:'',effort:4,note:''});
 assert.equal(cleanMark({status:'here',effort:9}).effort,0);
 assert.equal(cleanMark({status:'away',reason:'Slimība'}).reason,'');
 assert.equal(cleanMark({status:'x'}),null);
 assert.ok(!REASONS.some(r=>/slim|vesel/i.test(r)));
});
test('trainings start with the week the group was made, and stop on holidays',()=>{
 const g=small().groups[0];
 assert.equal(g.start,'2026-10-19');
 assert.deepEqual([runsOn(g,'2026-10-14'),runsOn(g,'2026-10-19'),runsOn(g,'2026-10-20'),runsOn(g,'2026-11-18')],[false,true,false,false]);
 assert.ok(holidayOn('2026-12-25'));
});
test('marks are for trainings that have been, and an empty one goes away',()=>{
 let r=small();
 assert.throws(()=>mark(r,'2026-10-26','a',{status:'here'}),/vēl nav bijis/);
 assert.throws(()=>mark(r,'2026-10-19','x',{status:'here'}),/nav atrodams/);
 r=mark(r,'2026-10-19','a',{status:'here',effort:5});
 assert.deepEqual(progress(r,r.groups[0],'2026-10-19'),{done:1,total:2});
 assert.deepEqual(nextToMark(r,TODAY),{group:r.groups[0],date:TODAY});
 assert.deepEqual(mark(r,'2026-10-19','a',{status:''}).marks,{});
});
test('deleting takes the history along',()=>{
 let r=small();for(const m of ['a','b'])r=mark(r,'2026-10-19',m,{status:'here'});
 assert.deepEqual(Object.keys(removeMember(r,'a').marks),[markKey('g','2026-10-19','b')]);
 const none=removeGroup(r,'g');
 assert.deepEqual([none.groups,none.marks,none.members.map(m=>m.groups)],[[],{},[[],[]]]);
});
test('a changed timetable keeps the history',()=>{
 let r=mark(small(),'2026-10-19','a',{status:'here'});
 r=saveGroup(r,'g',{...GROUP,days:[5]},made('-'));
 assert.equal(r.groups.length,1);
 assert.equal(statistics(r).total,1);
 assert.deepEqual(journal(r,'g'),['2026-10-19']);
});
test('attendance, effort, trend and missed in a row',()=>{
 const day=i=>addIsoDays('2026-10-01',-i),list=(statuses,effort=()=>3)=>statuses.map((status,i)=>({date:day(i),status,reason:'',effort:status==='away'?0:effort(i)}));
 const s=memberStats(list(['away','away','late','here','here']));
 assert.deepEqual([s.here,s.late,s.away,s.percent,s.missed,s.effort,s.trend],[2,1,2,60,2,3,'']);
 assert.equal(attention(s),'nebija 2× pēc kārtas');
 assert.equal(attention(memberStats(list(['here','away','away','here']))),'reti nāk');
 assert.equal(attention(memberStats(list(['here','away']))),'','two trainings say nothing yet');
 assert.equal(memberStats(list(Array(10).fill('here'),i=>i<5?5:3)).trend,'up');
 assert.equal(memberStats(list(Array(10).fill('here'),i=>i<5?2:4)).trend,'down');
 assert.equal(memberStats(list(Array(9).fill('here'),i=>i<5?5:1)).trend,'','too few to say');
 assert.equal(memberStats([]).percent,null);
});
test('overlapping groups in one hall are noticed, other halls are not',()=>{
 const r=small(),form={...GROUP,id:'',days:[1],from:'17:30',to:'19:00'};
 assert.equal(clashOf(r,form)?.id,'g');
 assert.equal(clashOf(r,{...form,hall:'Zāle'}),null);
 assert.equal(clashOf(r,{...form,from:'18:00'}),null);
 assert.equal(clashOf(r,{...form,id:'g'}),null);
});
test('the journal is a table for Excel, and a name is never a formula',()=>{
 let r=saveMember(small(),'a',{name:'=1+1',groups:['g']},made('-'));
 r=mark(r,'2026-10-19','a',{status:'here',effort:4});r=mark(r,'2026-10-19','b',{status:'away',reason:NO_WORD});
 assert.deepEqual(journalTable(r,'g').split('\n'),['Dalībnieks\t2026-10-19',"'=1+1\tBija 4",'Bruno B.\tNebija (Bez ziņas)']);
});

test('the sample shows every goal, whatever day it is opened',()=>{
 for(let i=0;i<365;i+=1){
  const today=addIsoDays('2026-12-28',i),r=demoRegister(today),of=name=>r.members.find(m=>m.name===name);
  const stats=name=>memberStats(records(r,{member:of(name).id}));
  assert.ok(Object.keys(r.marks).every(k=>k.split('|')[1]<=today),today);
  const next=nextToMark(r,today);
  assert.ok(next&&progress(r,next.group,next.date).done===0,today+' has a training to mark');
  assert.ok(stats('Kārlis Z.').missed>=3,today);
  assert.equal(stats('Anna D.').trend,'up',today);
  const u14=statistics(r,{group:'g2'}).slots;
  assert.ok(u14.find(s=>s.day===5).percent+10<=u14.find(s=>s.day===2).percent,today+' '+JSON.stringify(u14.map(s=>s.percent)));
  const u12=statistics(r,{group:'g1'}).rows.filter(x=>attention(x.stats)).map(x=>x.member.name);
  assert.ok(u12.includes('Kārlis Z.')&&u12.length<=2,today+' '+u12);
 }
});
test('halls: hours taken in a week without holidays',()=>{
 const big=occupancy(demoRegister(TODAY),'2026-10-19').find(h=>h.hall==='Lielā zāle');
 assert.deepEqual([big.minutes,big.open,big.percent],[4*90,7*13*60,7]);
 assert.equal(sessionsOn(demoRegister(TODAY),'2026-10-19').length,2);
});

function storage(){
 const map=new Map();
 return {get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>{map.set(k,String(v));},removeItem:k=>{map.delete(k);},size:()=>[...map.values()].join('').length};
}
test('the test account answers every action and keeps it in the browser',()=>{
 const s=storage();enterDemo(s,rigaDate(),freshDb());
 const post=(action,fields={})=>answerDemo(s,new URL('https://meets.lv/api/training-register'),'POST',JSON.stringify({action,token:DEMO_TOKEN,organization_id:DEMO_ORG,...fields}));
 const {register,organization}=post('get').body;
 assert.equal(organization.name,'Paraugu kultūras nams');
 const next=nextToMark(register,rigaDate()),people=membersOf(register,next.group.id);
 const marked=post('mark',{marks:people.map(m=>({group:next.group.id,date:next.date,member:m.id,mark:{status:'here'}}))}).body.register;
 assert.equal(progress(marked,next.group,next.date).done,people.length);
 assert.equal(post('saveGroup',{group:{...GROUP,name:''}}).status,400);
 const added=post('saveGroup',{group:GROUP}).body.register.groups.at(-1);
 assert.equal(added.name,'Futbols U10');
 assert.equal(post('saveMember',{member:{name:'Jauns J.',groups:[added.id]}}).body.register.members.at(-1).groups[0],added.id);
 assert.equal(post('deleteGroup',{id:added.id}).body.register.groups.length,4);
 assert.equal(post('deleteMember',{id:people[0].id}).body.register.members.length,28);
 assert.equal(markOf(post('get').body.register,next.group.id,next.date,people[1].id).status,'here');
 assert.equal(post('unknown').status,400);
 assert.equal(post('get',{organization_id:'x'}).status,404);
 assert.ok(s.size()<400000,'fits the browser: '+s.size());
});
test('it is a trial: no route, no table, and never in search results',()=>{
 assert.equal(existsSync(new URL('../app/api/training-register',import.meta.url)),false);
 assert.match(read('lib/seo.js'),/'\/registre-treninu'/);
 assert.match(read('app/registre-treninu/register.jsx'),/isDemoSession/);
});
