import test from 'node:test';
import assert from 'node:assert/strict';
import {fromCatalogue,fromRows} from '../lib/event-page-data.js';
import {indexableListings} from '../lib/event-listings.js';
import {eventGroup} from '../lib/home-category-filters.js';

// A catalogue in catalogue order (start date, then id) with what the event page lists from:
// municipalities (and none), several days, multi-day events, council sittings, leagues and
// teams that play often.
const today='2026-12-15';
const add=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
const pick=a=>a[Math.floor(rnd()*a.length)];
const towns=['Rīgas valstspilsēta','Siguldas novads','Cēsu novads','Ogres novads',null];
const leagues=['Optibet hokeja līga','Latvijas volejbola čempionāts','LJBL U16 zēni'];
const teams=Array.from({length:12},(_,i)=>'Komanda '+i);
const all=[];
for(let i=0;i<700;i++){
 const match=rnd()<0.5,from=add(today,Math.floor(rnd()*20)-2);
 const type=match?'sports_match':pick(['concert','exhibition','market','workshop','government',null,'community']);
 all.push({id:(i*2654435761>>>0).toString(16).padStart(8,'0')+'-0000-4000-8000-000000000000',
  title:type==='government'?'Domes sēde':(match?'Spēle '+i:'Pasākums '+i),
  date_from:from,date_to:rnd()<0.1?add(from,10):from,time_from:pick(['10:00:00','18:00:00',null]),
  event_type:type,primary_category:match?'Sports':pick(['Koncerts','Izstāde','Tirgus',null]),
  municipality:pick(towns),status:'published',sources:[{source:'example.lv',url:'https://example.lv/'+i}],
  competition_name:match?pick(leagues):null,home_team:match?pick(teams):null,away_team:match?pick(teams):null,
  sport_level:match?'senior':null});
}
all.sort((a,b)=>a.date_from<b.date_from?-1:a.date_from>b.date_from?1:a.id<b.id?-1:1);
const current=all.filter(e=>(e.date_to||e.date_from)>=today);

// The rows meets_public_event_page and meets_public_event_neighbours give (same rules as the SQL).
function dayRows(event){
 const day=event.date_from<today?today:event.date_from;
 return current.filter(e=>e.municipality===event.municipality&&e.date_from<=day&&(e.date_to||e.date_from)>=day);
}
function teamRows(event){
 const t=[event.home_team,event.away_team].filter(Boolean);
 if(!t.length)return [];
 const games=current.filter(e=>t.includes(e.home_team)||t.includes(e.away_team));
 const cutoff=[...games].map(e=>e.date_from).sort()[7]||'9999-12-31';
 return games.filter(e=>e.date_from<=cutoff);
}
const index={listings:new Set(indexableListings(current,today).map(l=>l.path)),competitions:new Set(current.map(e=>e.competition_name).filter(Boolean))};

test('an event page lists the same events from its own rows as from the whole catalogue',()=>{
 let checked=0;
 for(const event of current){
  const want=fromCatalogue(event,false,current,today);
  const got=fromRows(event,false,{day:dayRows(event),teams:teamRows(event)},index,today);
  assert.deepEqual(got,want,event.id);
  checked++;
 }
 assert.ok(checked>500);
});

test('an ended event lists the same, or reads the catalogue when its first neighbours are not enough',()=>{
 const ended=all.filter(e=>(e.date_to||e.date_from)<today);
 assert.ok(ended.length>10);
 let exact=0,fallback=0;
 for(const event of ended){
  const want=fromCatalogue(event,true,current,today);
  for(const limit of [5,40,1000]){
   const town=current.filter(e=>e.municipality===event.municipality);
   const got=fromRows(event,true,{town:town.slice(0,limit),townMore:town.length>limit},index,today);
   if(got===null){fallback++;continue;}
   assert.deepEqual(got,want,event.id+' limit '+limit);
   exact++;
  }
 }
 assert.ok(exact>0&&fallback>0,`exact ${exact}, fallback ${fallback}`);
 assert.deepEqual(fromCatalogue(ended[0],true,current,today).games,[]);
});

test('without the site index the rows are not used',()=>{
 const event=current.find(e=>e.home_team);
 assert.equal(fromRows(event,false,{day:dayRows(event),teams:teamRows(event)},null,today),null);
 assert.equal(fromRows(event,true,{},index,today),null);
});

test('council sittings stay out of the related events in both ways',()=>{
 const event=current.find(e=>e.municipality&&dayRows(e).some(x=>eventGroup(x)==='civic'&&x.id!==e.id));
 assert.ok(event);
 const got=fromRows(event,false,{day:dayRows(event),teams:[]},index,today).related;
 assert.ok(got.every(e=>eventGroup(e)!=='civic'));
});

test('an ended council sitting needs only six other events of its municipality',()=>{
 const town=current.filter(e=>e.municipality==='Siguldas novads');
 const sitting={id:'ffffffff-0000-4000-8000-000000000000',title:'Domes sēde',event_type:'government',status:'published',
  date_from:'2026-12-01',date_to:'2026-12-01',municipality:'Siguldas novads',sources:[]};
 assert.equal(eventGroup(sitting),'civic');
 const got=fromRows(sitting,true,{town:town.slice(0,10),townMore:true},index,today);
 assert.notEqual(got,null);
 assert.deepEqual(got,fromCatalogue(sitting,true,current,today));
 // Too few in the first rows: the catalogue decides.
 const few=town.filter(e=>eventGroup(e)!=='civic').slice(0,3);
 assert.equal(fromRows(sitting,true,{town:few,townMore:true},index,today),null);
});
