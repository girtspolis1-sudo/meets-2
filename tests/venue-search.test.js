import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {searchVenues,venueIndex,venueKey,venueTitle} from '../lib/venue-search.js';

let n=0;
const event=(venue_name,municipality,more={})=>({id:String(++n).padStart(8,'0')+'-0000-4000-8000-000000000000',title:'Koncerts '+n,date_from:'2027-01-10',date_to:'2027-01-10',
 venue_name,municipality,settlement:null,address_raw:venue_name+', Latvija',country_code:'LV',attendance_mode:'in_person',primary_category:'Koncerts',organization_id:null,...more});
const names=(events,q)=>searchVenues(events,q).venues.map(v=>v.name);

test('the venue without its address, parish, hall and case ending',()=>{
 for(const [from,to] of [
  ['Rīgas Porcelāna muzejs, Kalēju iela 9/11, LV-1050','Rīgas Porcelāna muzejs'],
  ['Bauska, Bauskas Kultūras centrs','Bauskas Kultūras centrs'],
  ['Aizkraukles pagasts, Aizkraukles pagasta Kultūras nams, Kalna iela 20','Aizkraukles pagasta Kultūras nams'],
  ['Babītes sporta komplekss (Jūrmalas iela 17, Piņķi, Babītes pag.)','Babītes sporta komplekss'],
  ['Tukuma SK (Kuldīgas 74)','Tukuma SK'],['Bunkas kultūras namā, Bunka','Bunkas kultūras nams'],
  ['Jūrmalas teātrī Muižas ielā 7','Jūrmalas teātris'],['RSU Sporta komplekss Cigoriņu iela 3','RSU Sporta komplekss'],
  ['Valmieras Olimpiskajā centrā','Valmieras Olimpiskais centrs'],['Brenguļu Sporta centrā "Kaimiņi"','Brenguļu Sporta centrs "Kaimiņi"'],
  ['Forum Cinemas, 8. zāle','Forum Cinemas'],['Tartu Uus Teater / suur saal','Tartu Uus Teater'],['Tallinn, Unibet Arena','Unibet Arena'],
  ['Galerija 73','Galerija 73'],['Rīgas 47.vsk.','Rīgas 47.vsk.'],['Gaujas iela 45, Cēsis','Cēsis'],['Raiņa bulvāris 22',''],['Tomes pagasts',''],['','']
 ])assert.equal(venueTitle(from),to,from);
 assert.equal(venueKey('Tukuma SH'),venueKey('Tukuma Sporta halle'));
});
test('one venue written in several ways is found once, with or without diacritics',()=>{
 const events=[event('Tukuma SH','Tukuma novads',{settlement:'Tukums'}),event('Tukuma Sporta halle','Tukuma novads'),event('Tukuma Sporta halle, Kuldīgas iela 74','Tukuma novads'),event('Juglas SK','Rīgas valstspilsēta'),event('Juglas SK',null)];
 for(const q of ['Tukuma sporta halle','tukuma  SPORTA halle','Tukuma SH','sporta halle tukums']){
  const {venues,total}=searchVenues(events,q);
  assert.deepEqual([total,venues[0].name,venues[0].count],[1,'Tukuma Sporta halle',3],q);
 }
 assert.deepEqual(searchVenues(events,'juglas').venues.map(v=>[v.town,v.count]),[['Rīga',2]]);
 assert.deepEqual(names([event('Daugavas SN','Rīgas valstspilsēta'),event('DSN','Rīgas valstspilsēta',{address_raw:'Mazā halle, 107, Barona iela, Rīga'})],'daugavas sporta nams'),['Daugavas SN']);
 assert.deepEqual(names([event('DSN','Rīgas valstspilsēta',{address_raw:'Daugavas sporta nams, 107, Barona iela, Rīga'})],'daugavas sporta'),['Daugavas sporta nams (DSN)']);
});
test('the same name in two local governments stays two venues',()=>{
 const events=[event('Kultūras nams','Jelgavas valstspilsēta'),event('Kultūras nams','Ogres novads'),event('Kultūras nams',null)];
 assert.deepEqual(searchVenues(events,'kultūras nams').venues.map(v=>v.town).sort(),['','Jelgava','Ogres novads']);
});
test('towns, parishes, addresses, online and council meetings are not venues',()=>{
 const events=[event('Rīga','Rīgas valstspilsēta'),event('Valmiera','Valmieras novads',{address_raw:'Vidzemes olimpiskais centrs, 2, Čempionu iela, Valmiera'}),event('Talsi,','Talsu novads'),
  event('Lizums','Gulbenes novads',{address_raw:'Lizums, Lizuma pagasts, Gulbenes novads, LV-4425, Latvija'}),event('Auce, Jelgavas iela 1A','Dobeles novads',{address_raw:'Jelgavas iela 1A, Auce, Dobeles nov., LV-3708'}),
  event('Tomes pagasts','Ogres novads'),event('Tiešsaistē',null),event('Cits','Bauskas novads'),event('Centra laukumā 6, Rūjienā','Valmieras novads',{address_raw:'Centra laukums 6, Rūjiena, Valmieras nov.'}),
  event('Kultūras nams','Ogres novads',{attendance_mode:'online'}),event('Domes sēžu zāle','Ogres novads',{title:'Domes sēde',primary_category:'Pašvaldības sēdes'})];
 assert.deepEqual(venueIndex(events).map(v=>v.name).filter(x=>x!=='Domes sēžu zāle'),[]);
});
test('the three nearest events, and only those without an organizer can be asked for',()=>{
 const events=['2027-01-12','2027-01-03','2027-02-01','2027-01-05'].map((date_from,i)=>event('Zilupes Kultūras nams','Ludzas novads',{date_from,title:'E'+i,time_from:'18:00:00',organization_id:i===1?'x':null,description:'gara'}));
 const [venue]=searchVenues(events,'zilupes').venues;
 assert.equal(venue.count,4);
 assert.deepEqual(venue.events.map(e=>[e.title,e.date_from,e.time_from,e.claim]),[['E1','2027-01-03','18:00',false],['E3','2027-01-05','18:00',true],['E0','2027-01-12','18:00',true]]);
 assert.match(venue.events[0].path,/^\/pasakumi\//);
 assert.equal('description' in venue.events[0],false);
});
test('short questions find nothing, long lists are cut and counted',()=>{
 const events=Array.from({length:20},(_,i)=>event('Nams Nr'+String.fromCharCode(65+i),'Ogres novads'));
 assert.deepEqual(searchVenues(events,'na'),{venues:[],total:0});
 assert.deepEqual(searchVenues(events,'  '),{venues:[],total:0});
 const found=searchVenues(events,'nams');
 assert.deepEqual([found.venues.length,found.total],[8,20]);
 assert.equal(searchVenues(events,'nams ventspils').total,0);
});
test('the search reads the server copy and is kept by the CDN for ten minutes',()=>{
 const route=readFileSync(new URL('../app/api/venue-search/route.js',import.meta.url),'utf8');
 assert.match(route,/readEventsCached/);assert.match(route,/s-maxage=600/);
 // The browser gets only the limits, not the search and its lists.
 assert.doesNotMatch(readFileSync(new URL('../app/rikotajiem/venue-search.jsx',import.meta.url),'utf8'),/lib\/venue-search\.js/);
});
