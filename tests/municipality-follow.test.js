import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {followMunicipalityLabel,followableMunicipality,followedMunicipalities} from '../lib/municipality-follow.js';
import {MUNICIPALITIES} from '../lib/lv-municipalities.js';

const today='2026-12-24';
const event=(id,more={})=>({id,title:'Pasākums '+id,date_from:'2026-12-26',date_to:'2026-12-26',time_from:'18:00',municipality:'Siguldas novads',country_code:'LV',event_type:'concert',status:'published',...more});

test('only Latvia\'s municipalities and state cities can be followed',()=>{
 for(const m of MUNICIPALITIES)assert.equal(followableMunicipality(m.name),true,m.name);
 for(const bad of ['Vairākas pašvaldības','Ārpus Latvijas (Igaunija)','Sigulda',' Siguldas novads','',null,7])assert.equal(followableMunicipality(bad),false,String(bad));
 assert.equal(followMunicipalityLabel('Siguldas novads'),'Sekot novadam');
 assert.equal(followMunicipalityLabel('Rīgas valstspilsēta',true),'Seko pilsētai');
});

test('a followed municipality shows its next five events as its own page lists them',()=>{
 const events=[event('1',{date_from:'2026-12-01',date_to:'2027-02-28',event_type:'exhibition'}),event('2'),event('3',{date_from:'2026-12-30',date_to:'2026-12-30'}),
  event('4',{date_from:'2027-01-10',date_to:'2027-01-10'}),event('5',{event_type:'government',title:'Domes sēde'}),
  event('6',{event_type:'sports_match',sport_level:'youth'}),event('7',{municipality:'Cēsu novads'}),event('8',{date_from:'2026-12-20',date_to:'2026-12-20'})];
 const [cesis,sigulda]=followedMunicipalities([{municipality:'Siguldas novads'},{municipality:'Cēsu novads'},{municipality:'Vairākas pašvaldības'}],events,today);
 assert.deepEqual([cesis.name,cesis.events.map(e=>e.id),cesis.week],['Cēsu novads',['7'],1]);
 // The exhibition that runs since 1 December comes after the dated events.
 assert.deepEqual(sigulda.events.map(e=>e.id),['2','3','4','1']);
 assert.equal(sigulda.week,3);
 assert.equal(sigulda.path,'/pasakumi/siguldas-novads');
 assert.equal(followedMunicipalities([{municipality:'Rīgas valstspilsēta'}],[],today)[0].path,'/pasakumi/riga');
 assert.deepEqual(followedMunicipalities(null,events,today),[]);
 const many=Array.from({length:9},(_,i)=>event('m'+i));
 assert.equal(followedMunicipalities([{municipality:'Siguldas novads'}],many,today)[0].events.length,5);
});

test('the cached municipality page gives the button only the name',()=>{
 const page=readFileSync(new URL('../app/pasakumi/listing-page.jsx',import.meta.url),'utf8');
 assert.match(page,/<MunicipalityFollowButton name=\{municipality\.name\}\/>/);
});
