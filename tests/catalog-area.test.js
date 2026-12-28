import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogArea} from '../lib/catalog-area.js';
import {abroadCountries,abroadWithin,placeAbroad,viewAbroad} from '../lib/abroad.js';
import {catalogEtag,decodeCatalog,encodeCatalog,mergeCatalogs} from '../lib/catalog-wire.js';

const event=(id,country_code,date_from,latitude,longitude,more={})=>({id,title:'Pasākums '+id,country_code,date_from,date_to:date_from,latitude,longitude,...more});
const catalog={fetchedAt:'2026-12-25T10:00:00Z',window:{from:'2026-12-25',to:'2027-12-25'},competitions:[],events:[
 event('a','LV','2026-12-25',56.95,24.1),event('b','EE','2026-12-25',57.78,26.04),event('c',null,'2026-12-26',57.31,25.27),event('d','LT','2026-12-26',54.69,25.28),
 event('e','LT','2026-12-27',null,null),event('f','EE','2026-12-28',57.79,26.02),
 event('g','LT','2026-12-28',54.9,23.9,{event_type:'sports_match',sport_format:'basketball',home_team:'Lietuva',away_team:'Latvija',title:'Lietuva – Latvija',competition_name:'FIBA EuroBasket 2029 kvalifikācija'})
]};
const latvia=catalogArea(catalog,'lv'),abroad=catalogArea(catalog,'abroad'),ids=c=>c.events.map(e=>e.id).join('');

test('two files hold every event once; a national team abroad travels with Latvia',()=>{
 assert.deepEqual([ids(latvia),ids(abroad)],['acg','bdef']);
 assert.deepEqual(latvia.abroad,{count:4,countries:['EE','LT'],cells:[[547,253],[578,260]]});
 assert.equal(abroad.abroad,undefined);
});

test('both files travel to the browser and make the whole list in its own order',()=>{
 const back=c=>decodeCatalog(JSON.parse(JSON.stringify(encodeCatalog(c)))),one=back(latvia),two=back(abroad),all=mergeCatalogs(one,two);
 assert.equal(ids(all),ids(catalog));
 assert.deepEqual([all.total,all.area,all.abroad.count,two.area],[7,'lv',4,'abroad']);
 assert.equal(mergeCatalogs(one,null),one);
 assert.equal(mergeCatalogs(null,two),null);
 assert.equal(ids(mergeCatalogs(one,{...two,events:[one.events[0],...two.events]})),'abcdefg','an event in both copies is listed once');
 assert.equal(new Set([catalog,latvia,abroad].map(c=>catalogEtag(c))).size,3,'each file has a version of its own');
});

test('the rest is needed for a country, a radius over the border or a place that is not in Latvia',()=>{
 const where=latvia.abroad,valka={lat:57.775,lon:26.01},riga={lat:56.95,lon:24.1};
 assert.deepEqual([{},{country:'LV'},{country:'EE'},{country:'ALL'},{point:valka,radiusKm:30},{point:valka,radiusKm:0},{point:riga,radiusKm:50},{municipalities:['Valkas novads']},{municipalities:['Ārpus Latvijas (Igaunija)']},{municipalities:['']}]
  .map(place=>placeAbroad(where,place)),[false,false,true,true,true,false,false,false,true,false]);
 assert.equal(placeAbroad(undefined,{country:'LT'}),true,'before the list has come');
 assert.equal(abroadWithin(undefined,valka,30),false);
 assert.deepEqual([abroadCountries(where),abroadCountries(null)],[['EE','LT'],['EE','LT']]);
});

test('the map: all of Latvia does not need them, a closer look over the border does',()=>{
 const where=latvia.abroad,view=(zoom,lat,lon,h,w)=>({zoom,center:{lat,lon},south:lat-h,north:lat+h,west:lon-w,east:lon+w});
 assert.deepEqual([view(7,57,24.5,2.5,5),view(6,56,24,5,8),view(7,54.8,25.2,1,3),view(10,57.7,26,.2,.4),view(11,56.95,24.1,.1,.2),view(9,56.5,26.3,.4,.8)].map(v=>viewAbroad(where,v)),[false,false,true,true,false,false]);
 assert.equal(viewAbroad(null,view(10,57.7,26,.2,.4)),false);
});
