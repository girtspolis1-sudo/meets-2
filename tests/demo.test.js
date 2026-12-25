import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEMO_KEY,DEMO_TOKEN,DEMO_USER,SESSION_KEY,demoActive,endOldDemo,enterDemo,leaveDemo,readDemo} from '../lib/demo/state.js';
import {demoRequest} from '../lib/demo/gate.js';
import {answerDemo,demoTournamentByLink,freshDb} from '../lib/demo/backend.js';
import {DEMO_ORG,DEMO_TOURNAMENT,DEMO_VENUE} from '../lib/demo/seed.js';
import {cleanTournament,hasScore,scheduleProblems} from '../lib/tournament.js';
import {cleanSchedule} from '../lib/venue-schedule.js';
import {eventStatusMark} from '../lib/organizer-workspace.js';
import {rigaDate} from '../lib/meets-personal.js';

function storage(initial={}){
 const map=new Map(Object.entries(initial));
 return {get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>{map.set(k,String(v));},removeItem:k=>{map.delete(k);},all:()=>Object.fromEntries(map)};
}
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const TODAY=rigaDate();
const open=initial=>{const s=storage(initial);assert.equal(enterDemo(s,TODAY,freshDb()),'ok');return s;};
const post=(s,endpoint,action,fields={})=>answerDemo(s,new URL('https://meets.lv'+endpoint),'POST',JSON.stringify({action,token:DEMO_TOKEN,...fields}));
const ORIGIN='https://meets.lv';

test('what the visitor had is put aside and given back exactly',()=>{
 const before={meets_favorites_v1:'["a"]','meets_tournament_draft_v1:guest':'{"t":{"title":"Mans"}}','meets_event_draft_v3:guest:unassigned':'{}',meets_location_choice_v1:'x'};
 const s=open(before);
 assert.equal(demoActive(s),true);
 for(const key of Object.keys(before).slice(0,3))assert.equal(s.getItem(key),null,key);
 assert.equal(s.getItem('meets_location_choice_v1'),'x');
 s.setItem('meets_tournament_draft_v1:'+DEMO_USER,'{}');s.setItem('meets_favorites_v1','["demo"]');
 // Opening it once more does not take the test entries for the visitor's own.
 assert.equal(enterDemo(s,TODAY,freshDb()),'ok');
 leaveDemo(s);
 assert.deepEqual(s.all(),before);
});
test('a real account is never replaced',()=>{
 const real={[SESSION_KEY]:JSON.stringify({access_token:'real',user:{id:'u'}}),meets_favorites_v1:'[]'},s=storage(real);
 assert.equal(enterDemo(s,TODAY,freshDb()),'signed-in');
 assert.deepEqual(s.all(),real);
});
test('it ends at night, and when its session is gone',()=>{
 const before={meets_favorites_v1:'["a"]'},s=open(before);
 assert.equal(endOldDemo(s,TODAY),false);
 assert.equal(endOldDemo(s,'2999-01-01'),true);
 assert.deepEqual(s.all(),before);
 assert.equal(endOldDemo(s,TODAY),false);
 // A real sign-in took the session's place: the test entries go, the session stays.
 const t=open(before);t.setItem(SESSION_KEY,JSON.stringify({access_token:'real'}));
 assert.equal(endOldDemo(t,TODAY),true);
 assert.deepEqual(t.all(),{...before,[SESSION_KEY]:'{"access_token":"real"}'});
 assert.equal(t.getItem(DEMO_KEY),null);
});
test('a full browser changes nothing',()=>{
 const s=storage({meets_favorites_v1:'["a"]'}),set=s.setItem;let n=0;
 s.setItem=(k,v)=>{if(k===DEMO_KEY||k===SESSION_KEY&&n++===0)throw Error('QuotaExceededError');set(k,v);};
 assert.equal(enterDemo(s,TODAY,freshDb()),'failed');
 assert.deepEqual(s.all(),{meets_favorites_v1:'["a"]'});
});

test('every write stays in the browser; reading public data goes on as before',()=>{
 for(const path of ['/api/organizer','/api/tournaments','/api/venue-schedule','/api/account','/api/registries','/api/event-image','/api/organization-logo','/api/event-report','/api/admin/session','/api/anything-new'])
  assert.ok(demoRequest(path,{method:'POST'},ORIGIN),path);
 assert.ok(demoRequest(ORIGIN+'/api/organizer',{method:'PUT'},ORIGIN));
 assert.ok(demoRequest(new Request(ORIGIN+'/api/organizer',{method:'POST'}),undefined,ORIGIN));
 assert.ok(demoRequest('/api/tournaments?share=x',{},ORIGIN));
 for(const [url,init] of [['/api/events'],['/api/geocode?q=x'],['/api/client-error',{method:'POST'}],['https://tiles.example/x',{method:'POST'}],['/_next/static/a.js']])assert.equal(demoRequest(url,init,ORIGIN),null,url);
});
// If a request ever got past the gate, the server would refuse the token.
test('the token is not one the server could take, and nothing else knows it',()=>{
 assert.equal(DEMO_TOKEN.split('.').length,1);
 for(const route of ['organizer','tournaments','venue-schedule','account','registries'])assert.doesNotMatch(read('app/api/'+route+'/route.js'),/testa-konts|demo/i);
});
test('every action of the real routes has an answer here',()=>{
 for(const route of ['organizer','tournaments','venue-schedule','registries']){
  const actions=[...read('app/api/'+route+'/route.js').matchAll(/action===?'(\w+)'/g)].map(m=>m[1]);
  assert.ok(actions.length>2,route);
  const s=open();
  for(const action of new Set(actions)){
   if(route==='organizer'&&action==='deleteOrganization')continue;
   const answer=post(s,'/api/'+route,action,{organization_id:DEMO_ORG,id:DEMO_TOURNAMENT,venue_id:DEMO_VENUE,revision:1});
   assert.notEqual(answer.body.error,'Testa kontā šī darbība nav pieejama.',route+' '+action);
  }
 }
});

test('the samples are valid and show every state',()=>{
 const db=freshDb();
 for(const t of db.tournaments){cleanTournament(t);assert.deepEqual(scheduleProblems(t.games,t.teams,t.settings),[],t.title);}
 assert.deepEqual(db.tournaments.map(t=>t.games.every(hasScore)),[false,false,true]);
 assert.equal(db.tournaments[0].play_date,TODAY);
 cleanSchedule(db.schedules[DEMO_VENUE].draft);
 assert.deepEqual(db.submissions.map(s=>eventStatusMark(s).label),['Publicēts','Gaida apstiprinājumu','Jālabo','Melnraksts','Privāts']);
 assert.ok(db.submissions.every(s=>s.date_from>TODAY));
 assert.doesNotMatch(JSON.stringify(db.team),/@(?!paraugs\.example)/);
});
test('a tournament from the first save to the court link and the public page',()=>{
 const s=open(),{tournament,teams,games}=post(s,'/api/tournaments','get',{id:DEMO_TOURNAMENT}).body;
 const saved=post(s,'/api/tournaments','save',{tournament:{...tournament,id:'',title:'Jauns kauss',status:'published'},teams,games});
 assert.equal(saved.status,200);
 const id=saved.body.id,got=post(s,'/api/tournaments','get',{id}).body;
 assert.ok(got.games.every(g=>g.home_score===null),'a new tournament has no results');
 assert.equal(post(s,'/api/tournaments','score',{id,no:1,home:5,away:3}).status,200);
 // Results of unchanged games stay when the tournament is saved again.
 post(s,'/api/tournaments','save',{tournament:{...got.tournament,title:'Cits nosaukums'},teams:got.teams,games:got.games});
 assert.equal(post(s,'/api/tournaments','get',{id}).body.games.find(g=>g.no===1).home_score,5);
 const link=post(s,'/api/tournaments','scorerLink',{id,court:'1'}).body;
 assert.equal(post(s,'/api/tournaments','scorerLink',{id,court:'1'}).body.token,link.token);
 const other=got.games.find(g=>g.court!=='1');
 assert.equal(post(s,'/api/tournaments','scorerScore',{scorer_token:link.token,no:other.no,home:1,away:0}).status,400,'only its own court');
 const share=answerDemo(s,new URL(ORIGIN+'/api/tournaments?share='+got.tournament.share_token),'GET').body.tournament;
 assert.equal(share.title,'Cits nosaukums');
 assert.doesNotMatch(JSON.stringify(share),/coach|scorers/);
 assert.equal(answerDemo(s,new URL(ORIGIN+'/api/tournaments?share=00000000-0000-4000-8000-000000000000'),'GET'),null,'real links go to the server');
 const youth=structuredClone(readDemo(s).db);Object.assign(youth.tournaments.find(t=>t.id===id),{youth:true});
 assert.ok(demoTournamentByLink(youth,'share',got.tournament.share_token).games.every(g=>g.home_score===null));
});
test('an event is checked as in the real form and never reaches the map',()=>{
 const s=open(),base={organization_id:DEMO_ORG,venue_id:DEMO_VENUE,category:'Mūzika un dejas',date_from:'2999-01-01',time_from:'18:00',price_status:'free',status:'pending_review',visibility:'public'};
 assert.equal(post(s,'/api/organizer','saveEvent',{...base,title:'a'}).body.field,'title');
 const {item}=post(s,'/api/organizer','saveEvent',{...base,title:'Vasaras koncerts'}).body;
 assert.deepEqual([item.status,item.event_id,item.venue_name],['pending_review',null,'Paraugu kultūras nams']);
 post(s,'/api/organizer','cancelEvent',{id:item.id});
 assert.equal(post(s,'/api/organizer','list').body.submissions.find(x=>x.id===item.id).status,'cancelled');
 // A refused change leaves the stored entries as they were.
 const before=JSON.stringify(readDemo(s).db);
 assert.equal(post(s,'/api/organizer','saveEvent',{...base,id:item.id,title:'Cits',date_from:'2020-01-01'}).status,400);
 assert.equal(JSON.stringify(readDemo(s).db),before);
});
test('the class schedule keeps its versions',()=>{
 const s=open(),got=post(s,'/api/venue-schedule','get',{venue_id:DEMO_VENUE}).body;
 assert.equal(post(s,'/api/venue-schedule','save',{venue_id:DEMO_VENUE,revision:got.revision,schedule:got.schedule}).body.revision,got.revision+1);
 assert.equal(post(s,'/api/venue-schedule','save',{venue_id:DEMO_VENUE,revision:got.revision,schedule:got.schedule}).status,409);
});
