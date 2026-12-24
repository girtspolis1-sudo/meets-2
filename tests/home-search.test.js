import test from 'node:test';
import assert from 'node:assert/strict';
import {COUNTRY_TOWNS,catalogueHref,chosenCountry,countryCounts,inWhere,mapHref,searchCount,townChoice,townOf,whereLabel} from '../lib/home-search.js';
import {ALL_COUNTRIES,WHOLE_COUNTRY,choiceForCountry,choiceKey,isPointChoice,isWholeCountry,matchesChoice,parseLocationChoice,resultPhrase,serializeLocationChoice} from '../lib/location-choice.js';
import {homeSelection,nearList} from '../lib/home-picks.js';

const today='2026-12-02';
const ev=(id,over={})=>({id,title:'Pasākums '+id,date_from:today,date_to:today,time_from:'19:00:00',primary_category:'Koncerts',
 country_code:'LV',latitude:56.95,longitude:24.11,municipality:'Rīgas valstspilsēta',...over});
const tartu=COUNTRY_TOWNS.EE.find(t=>t.key==='tartu');
const events=[
 ev('riga'),
 ev('tartu',{country_code:'EE',latitude:58.38,longitude:26.72,municipality:null}),
 ev('vilnius',{country_code:'LT',latitude:54.69,longitude:25.28,municipality:null,primary_category:'Izstāde'}),
 ev('old',{date_from:'2026-11-01',date_to:'2026-11-01'}),
 ev('later',{date_from:'2026-12-20',date_to:'2026-12-20'})
];

test('a country is a choice of its own; Latvija is "Visa Latvija"',()=>{
 assert.deepEqual(choiceForCountry('LV'),{...WHOLE_COUNTRY});
 const ee=choiceForCountry('ee');
 assert.equal(ee.source,'country');assert.equal(ee.country,'EE');assert.equal(ee.label,'Igaunija');
 assert.equal(choiceForCountry('FI'),null);
 assert.deepEqual(parseLocationChoice(serializeLocationChoice(ee)),ee);
 assert.equal(isPointChoice(ee),false);
 assert.equal(isWholeCountry(ee),false);
 assert.equal(choiceKey(ee),'country:EE');
 assert.equal(matchesChoice(events[1],ee),true);
 assert.equal(matchesChoice(events[0],ee),false);
 assert.equal(matchesChoice(events[0],choiceForCountry(ALL_COUNTRIES)),true);
 assert.equal(resultPhrase(3,ee),'3 pasākumi Igaunijā');
});

test('where: nothing chosen is every country, "Visa Latvija" Latvia only',()=>{
 assert.deepEqual(events.filter(e=>inWhere(e,null)).map(e=>e.id),['riga','tartu','vilnius','old','later']);
 assert.deepEqual(events.filter(e=>inWhere(e,WHOLE_COUNTRY)).map(e=>e.id),['riga','old','later']);
 assert.deepEqual(events.filter(e=>inWhere(e,choiceForCountry('LT'))).map(e=>e.id),['vilnius']);
 assert.deepEqual(events.filter(e=>inWhere(e,townChoice(tartu))).map(e=>e.id),['tartu']);
});

test('the bar names the place',()=>{
 assert.equal(whereLabel(null),'Visas valstis');
 assert.equal(whereLabel(WHOLE_COUNTRY),'Visa Latvija');
 assert.equal(whereLabel(choiceForCountry('EE')),'Igaunija');
 assert.equal(whereLabel(townChoice(tartu)),'Tartu, Igaunija');
 assert.equal(whereLabel(townChoice(COUNTRY_TOWNS.LV[0])),'Rīga');
 assert.equal(whereLabel({lat:57,lon:24,source:'browser',label:'Mana atrašanās vieta',radiusKm:30}),'Mana atrašanās vieta');
 assert.equal(townOf(townChoice(tartu)).country,'EE');
 assert.equal(chosenCountry(null),'ALL');assert.equal(chosenCountry(WHOLE_COUNTRY),'LV');assert.equal(chosenCountry(townChoice(tartu)),'');
});

test('counts: the events the map shows by place, days (7 by default) and theme',()=>{
 assert.equal(searchCount(events,today),3,'"later" is after the coming 7 days');
 assert.equal(searchCount(events,today,{choice:WHOLE_COUNTRY}),1);
 assert.equal(searchCount(events,today,{choice:WHOLE_COUNTRY,period:'today'}),1);
 assert.equal(searchCount(events,today,{topic:'culture'}),1);
 assert.deepEqual(countryCounts(events,today),{ALL:3,LV:1,EE:1,LT:1});
 assert.deepEqual(countryCounts(events,today,{period:'today'}),{ALL:3,LV:1,EE:1,LT:1});
});

test('"Rādīt" opens the map with the search, the list link the same days; the own position never goes in the address',()=>{
 assert.equal(mapHref({choice:choiceForCountry('EE'),period:'weekend',topic:'music'}),'/karte?country=EE&period=weekend&category=music');
 // "Visas valstis" (nothing chosen) is said, so the map does not ask for a place again.
 assert.equal(mapHref({choice:null}),'/karte?country=ALL');
 assert.equal(mapHref({choice:WHOLE_COUNTRY}),'/karte?country=LV');
 assert.equal(mapHref({choice:townChoice(tartu)}),'/karte?lat=58.378&lon=26.729&radius=30');
 assert.equal(mapHref({choice:{lat:57.1,lon:24.2,source:'browser',label:'Mana atrašanās vieta',radiusKm:30},period:'today'}),'/karte?period=today');
 assert.equal(mapHref({choice:choiceForCountry(ALL_COUNTRIES)}),'/karte?country=ALL');
 assert.equal(catalogueHref({choice:null}),'/pasakumi?country=ALL&period=7days&view=list');
 assert.equal(catalogueHref({choice:choiceForCountry('EE'),period:'weekend',topic:'music'}),'/pasakumi?country=EE&period=weekend&category=music&view=list');
 assert.equal(catalogueHref({choice:null,period:'nonsense',topic:'nonsense'}),'/pasakumi?country=ALL&period=7days&view=list');
});

test('the home lists follow the country and the theme',()=>{
 assert.deepEqual(homeSelection(events,today,{choice:choiceForCountry('EE')}).events.map(e=>e.id),['tartu']);
 // "later" is 18 days ahead: past the 14 days of "Tuvākajās dienās" (HOME_NEAR_DAYS).
 assert.deepEqual(homeSelection(events,today,{choice:WHOLE_COUNTRY}).events.map(e=>e.id),['riga']);
 assert.deepEqual(homeSelection(events,today,{topic:'culture'}).events.map(e=>e.id),['vilnius']);
 // A town is measured from: the nearest first (with few events around, the rest by distance).
 assert.equal(homeSelection(events,today,{choice:townChoice(tartu)}).events[0].id,'tartu');
 assert.deepEqual(nearList(events,today,{choice:choiceForCountry('LT')}).events.map(e=>e.id),['vilnius']);
 assert.deepEqual(nearList(events,today,{choice:null,topic:'music'}).events.map(e=>e.id),['riga'],'phones: nothing chosen is Latvia');
});

test('the "Rādīt kartē" count is the map\'s: council meetings are not counted without a theme',()=>{
 const day='2026-12-24';
 const list=[{id:'k',title:'Koncerts',date_from:day,date_to:day,primary_category:'Koncerts'},{id:'d',title:'Domes kārtējā sēde',date_from:day,date_to:day,event_type:'government'}];
 assert.equal(searchCount(list,day,{choice:null}),1);
 assert.equal(searchCount(list,day,{choice:null,topic:'civic'}),1);
});
