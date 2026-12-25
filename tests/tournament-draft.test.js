import test from 'node:test';
import assert from 'node:assert/strict';
import {clearTournamentDraft,draftLabel,moveDraftToAccount,readTournamentDraft,tournamentDraftKey,writeTournamentDraft} from '../lib/tournament-draft.js';
import {nearbyMapHref} from '../lib/tournament-event.js';

function storage(initial={},{full=false}={}){
 const map=new Map(Object.entries(initial));
 return {getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(full)throw Error('QuotaExceededError');map.set(k,v);},removeItem:k=>map.delete(k),map};
}
const draft={t:{title:'Ziemas kauss'},teams:[{key:'t1',name:'Ozoli'}],games:[]};
const USER='9847198c-66d5-4bd1-8f2e-3b2f3a86bb51';

test('a draft is kept apart for the guest and for each account',()=>{
 const s=storage();
 assert.equal(writeTournamentDraft(s,'',draft),true);
 assert.deepEqual(readTournamentDraft(s,''),draft);
 assert.equal(readTournamentDraft(s,USER),null);
 assert.notEqual(tournamentDraftKey(''),tournamentDraftKey(USER));
 clearTournamentDraft(s,'');
 assert.equal(readTournamentDraft(s,''),null);
});
test('empty and broken drafts are not offered, and an empty wizard overwrites nothing',()=>{
 const s=storage();
 writeTournamentDraft(s,'',draft);
 assert.equal(writeTournamentDraft(s,'',{t:{title:' '},teams:[],games:[]}),true);
 assert.deepEqual(readTournamentDraft(s,''),draft);
 for(const raw of ['{','null','[]','"x"','{"t":null}','{"t":{"title":""},"teams":[]}'])assert.equal(readTournamentDraft(storage({[tournamentDraftKey('')]:raw}),''),null,raw);
 assert.deepEqual(readTournamentDraft(storage({[tournamentDraftKey('')]:'{"t":{"title":"A"},"teams":"x"}'}),''),{t:{title:'A'},teams:[],games:[]});
});
test('signing in moves the draft; when it cannot be written, the guest copy stays',()=>{
 const s=storage();
 writeTournamentDraft(s,'',draft);
 assert.equal(moveDraftToAccount(s,USER,draft),true);
 assert.equal(readTournamentDraft(s,''),null);
 assert.deepEqual(readTournamentDraft(s,USER),draft);
 const full=storage({[tournamentDraftKey('')]:JSON.stringify(draft)},{full:true});
 assert.equal(moveDraftToAccount(full,USER,draft),false);
 assert.deepEqual(readTournamentDraft(full,''),draft);
 assert.equal(moveDraftToAccount(s,'',draft),false,'without an account nothing moves');
});
test('a browser without storage answers calmly',()=>{
 assert.equal(readTournamentDraft(null,''),null);
 assert.equal(writeTournamentDraft(null,'',draft),false);
 clearTournamentDraft(null,'');
});
test('draft label',()=>{
 const teams=n=>Array.from({length:n},()=>({}));
 assert.equal(draftLabel({t:{title:'Kauss'},teams:teams(8)}),'Kauss · 8 komandas');
 assert.equal(draftLabel({t:{title:'Kauss'},teams:teams(21)}),'Kauss · 21 komanda');
 assert.equal(draftLabel({t:{title:'Kauss'},teams:teams(11)}),'Kauss · 11 komandas');
 assert.equal(draftLabel({t:{title:''},teams:[]}),'Turnīrs bez nosaukuma');
});
test('the map near the tournament: the point of its event, else the whole map',()=>{
 assert.equal(nearbyMapHref({latitude:'56.95123456',longitude:24.1}),'/karte?lat=56.9512&lon=24.1000&radius=30');
 for(const event of [null,{},{latitude:null,longitude:null},{latitude:'',longitude:''},{latitude:56.9},{latitude:'x',longitude:24}])assert.equal(nearbyMapHref(event),'/karte');
});
