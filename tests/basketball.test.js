import test from 'node:test';
import assert from 'node:assert/strict';
import {changedGames,inferPlace} from '../supabase/functions/_shared/basketball.js';

const town=(venue,home='',tz='Europe/Riga')=>inferPlace(venue,home,tz)?.locality_text??null;

test('inferPlace: the hall decides, the home team only when the hall names no town',()=>{
 // LJBL rounds of 25.12.: the first team is a guest too.
 for(const [venue,home,want] of [['Liepājas OC','Ventspils Spars U12V','Liepāja'],['Balvi','Siguldas Sp. skola U12V','Balvi'],['Rugāji','Balvu Sp. skola U13V','Rugāji'],
  ['Madonas SC','Cēsu PSS U12V','Madona'],['Rīgas 47.vsk.','Saldus NSS U13S','Rīga'],['Saldus SN','Liepājas SSS-2 U13V','Saldus'],['Smiltenes SH','Ādažu BJSS U13V','Smiltene'],
  ['Sporta Arēna Ogre','Jēkabpils Sp. skola U13S','Ogre'],['Talsu SN','Kandavas BJSS U13V','Talsi'],['Tukuma SK (Kuldīgas 74)','Jelgavas BJSS U13S','Tukums'],
  ['Juglas SK','Cēsu PSS U12S','Rīga'],['Rīga','Jelgava','Rīga'],['Līvbērze','Jelgavas BJSS','Līvbērze'],['Gulbene','Salaspils Sp. skola','Gulbene']])
  assert.equal(town(venue,home),want,venue);
 assert.equal(town('Skolas zāle','Kandavas BJSS'),'Kandava');
 assert.equal(town('','Jelgavas BJSS'),'Jelgava');
 assert.equal(town('Skolas zāle','RBS Centrs'),null);
 assert.equal(town('Sports hall','Barsy','Europe/Tallinn'),'Tallinn');
 assert.equal(inferPlace('Žalgiris Basketball academy','RSU','Europe/Riga').country_code,'LT');
});

const item={import_key:'sportradar:1:a',title:'A – B',description:'U12',date_from:'2027-01-10',time_from:'12:00:00',timezone:'Europe/Riga',venue_name:'Liepājas OC',
 locality_text:'Liepāja',source_url:'https://x/1',competition_key:'ljbl:1',source_venue_id:'v1',stage:null,group_name:'A',home_team:'A',away_team:'B'};
const row={import_key:'sportradar:1:a',title:'A – B',description:'U12',status:'published',date_from:'2027-01-10',time_from:'12:00:00',timezone:'Europe/Riga',
 event_locations:{venue_name:'Liepājas Olimpiskais centrs',verified_at:'2026-12-01',locality_text:'Liepāja',municipality_id:1},event_sources:[{source_url:'https://x/1'}],
 event_sports_metadata:{source_venue_id:'v1',stage:null,group_name:'A',home_team:'A',away_team:'B',sports_competitions:{competition_key:'ljbl:1'}}};
const sent=(i={},s={},l={},m={})=>changedGames([{...item,...i}],[{...row,...s,event_locations:{...row.event_locations,...l},event_sports_metadata:{...row.event_sports_metadata,...m}}]).length;

test('changedGames: only new and changed games, and those that wait for a place',()=>{
 assert.equal(sent(),0,'nothing changed');
 assert.equal(changedGames([item],[]).length,1,'new');
 assert.equal(sent({},{status:'pending_review'}),1,'waits for its place');
 for(const c of [{title:'A – C'},{date_from:'2027-01-11'},{time_from:'13:00:00'},{time_from:'00:00:00'},{source_venue_id:'v2'},{stage:'Fināls'},{competition_key:'ljbl:2'},
  {source_url:'https://x/2'},{description:'U13'},{away_team:'C'},{timezone:'Europe/Vilnius'}])assert.equal(sent(c),1,JSON.stringify(c));
 assert.equal(sent({time_from:'00:00:00'},{time_from:null}),0,'midnight is no hour');
 assert.equal(sent({venue_name:'OC'}),0,'a verified place has its own name');
 assert.equal(sent({venue_name:'OC'},{},{verified_at:null}),1);
 assert.equal(sent({},{},{locality_text:'Ventspils'}),1,'filed under the home team');
 assert.equal(sent({},{},{locality_text:null}),0,'the municipality is known');
 assert.equal(sent({},{},{locality_text:null,municipality_id:null}),1);
 assert.equal(sent({venue_name:null,locality_text:'Ventspils'}),0,'an unnamed hall says nothing');
 assert.equal(sent({},{status:'archived'}),0,'an archived game stays as it is');
});
