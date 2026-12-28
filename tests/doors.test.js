import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DOOR_PAGES,DOOR_REDIRECTS,otherDoors} from '../lib/doors.js';
import {DOORS} from '../lib/analytics.js';
import {PRIVATE_PATHS,noindexSource} from '../lib/seo.js';
import {staticEntries} from '../lib/sitemap-server.js';
import {isTournamentEvent,upcomingTournaments} from '../lib/tournament-list.js';
import {DEMO_NOW,demoTournament} from '../lib/tournament-demo.js';
import {hasScore,scheduleProblems,standings,toMin} from '../lib/tournament.js';
import {DEMO_SCHEDULE} from '../lib/venue-demo.js';
import {entriesOn,overlap} from '../lib/venue-schedule.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('three doors, each leading to the other two and the map',()=>{
 assert.deepEqual(DOOR_PAGES.map(d=>d.href),['/turniri','/rikotajiem','/vietam']);
 assert.deepEqual(DOOR_PAGES.map(d=>d.key),DOORS,'measured under the same names');
 assert.deepEqual(otherDoors('turniri').map(d=>d.key),['rikotajiem','vietam','karte']);
});
test('addresses with Latvian letters redirect for good',()=>{
 assert.deepEqual(DOOR_REDIRECTS.map(r=>[decodeURI(r.source),r.destination,r.permanent]),
  [['/turnīri','/turniri',true],['/rīkotājiem','/rikotajiem',true],['/vietām','/vietam',true]]);
});
// Next.js: "/x/:path*" also matches "/x" itself, "/x/:path+" only what is below it.
test('the door pages are not hidden from search by the private paths',()=>{
 const rules=PRIVATE_PATHS.map(noindexSource);
 const hidden=path=>rules.some(rule=>{
  const base=rule.replace(/\/:path[*+]$/,'');
  return path.startsWith(base+'/')||(rule.endsWith('*')&&path===base);
 });
 for(const door of DOOR_PAGES)assert.equal(hidden(door.href),false,door.href);
 for(const path of ['/turniri/abc','/turniri/abc/druka','/turniri/paraugs','/rezultati/abc','/ielugums/abc','/saraksts/abc','/iegult/x','/registre-turnira','/registre-turnira/druka','/organizators/pieteikt','/admin'])assert.equal(hidden(path),true,path);
 assert.match(read('next.config.mjs'),/source:noindexSource\(p\)/);
 const listed=staticEntries().map(e=>new URL(e.url).pathname);
 for(const door of DOOR_PAGES)assert.ok(listed.includes(door.href),door.href);
});

const event=(id,title,date_from,more={})=>({id,title,date_from,date_to:date_from,time_from:'10:00:00',country_code:'LV',...more});
test('upcoming tournaments: named so, adult, in Latvia, one per name, the nearest first',()=>{
 const events=[
  event('5','Novusa turnīrs','2027-01-09'),event('1','Volejbola turnīrs','2027-01-02'),event('2','Volejbola turnīrs','2027-01-03'),
  event('3','Ziemassvētku 3x3 basketbola turnīrs bērniem','2027-01-02'),event('4','Tartu turnīrs','2027-01-02',{country_code:'EE'}),
  event('6','Vecais turnīrs','2026-12-01'),event('7','Zoles turnīra 4. posms','2027-01-04'),event('8','Ogre – Liepāja','2027-01-02',{event_type:'sports_match'}),
  event('9','Šaha turnīrs','2027-01-20'),event('10','Dambretes turnīrs','2027-01-21')
 ];
 assert.deepEqual(upcomingTournaments(events,'2026-12-25').map(e=>e.id),['1','7','5','9']);
 assert.deepEqual(upcomingTournaments(events.slice(0,3),'2026-12-25'),[],'fewer than three are not shown');
 assert.deepEqual(upcomingTournaments(null,'2026-12-25'),[]);
 assert.equal(isTournamentEvent({title:'Kausa izcīņas turnīrs',event_type:'sports_match'}),false);
});

test('the sample tournament is a real schedule stopped in the middle of the day',()=>{
 const t=demoTournament();
 assert.equal(t.teams.length,8);
 assert.deepEqual(scheduleProblems(t.games,t.teams,t.settings),[]);
 const live=t.games.filter(g=>toMin(g.starts_at)<=DEMO_NOW.minutes&&DEMO_NOW.minutes<toMin(g.starts_at)+t.settings.slot);
 assert.ok(live.length>=1&&live.length<=2,'games on the courts');
 assert.ok(live.every(g=>!hasScore(g)));
 assert.ok(t.games.filter(hasScore).length>=4);
 for(const g of t.games)assert.equal(hasScore(g),toMin(g.starts_at)+t.settings.slot<=DEMO_NOW.minutes,'game '+g.no);
 assert.equal(standings('A',t.teams,t.games,t.sport).rows.length,4);
 assert.deepEqual(demoTournament(),t);
});
test('the sample class schedule has classes every shown day in both halls and no clashes',()=>{
 for(const hall of DEMO_SCHEDULE.halls)for(const day of [1,2,3,4]){
  const entries=entriesOn(DEMO_SCHEDULE,day,hall.key);
  assert.ok(entries.length,hall.key+' '+day);
 }
 for(const item of DEMO_SCHEDULE.items)assert.ok(!overlap(DEMO_SCHEDULE,item),item.key);
});
// Brand handbook: karmīns never on navy, no colours outside the tokens.
test('door styles use only tokens, and karmīns stays off the hero',()=>{
 const css=read('app/components/door-page.css'),jsx=read('app/components/door-pictures.jsx');
 assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g,''),/#[0-9a-f]{3,8}\b(?=[;,) ])/i);
 assert.doesNotMatch(jsx,/#[0-9a-f]{6}/i);
 for(const rule of css.matchAll(/\.door-(?:hero|copy|cta|cta-second|link|eyebrow|lead|note)[^{]*\{([^}]*)\}/g))assert.doesNotMatch(rule[1],/karmins/);
});
