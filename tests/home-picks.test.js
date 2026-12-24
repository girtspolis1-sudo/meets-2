import test from 'node:test';
import assert from 'node:assert/strict';
import {HOME_PICK_COUNT,homePicks} from '../lib/home-picks.js';

const today='2026-11-28';
const ev=(id,o={})=>({id,title:'Pasākums '+id,event_type:'concert',primary_category:'Koncerts',date_from:today,date_to:today,...o});

test('picks are coming events in date order, own picture first on the same day',()=>{
 const picks=homePicks([
  ev('c',{date_from:'2026-11-30',date_to:'2026-11-30'}),
  ev('a'),
  ev('b',{cover_image_url:'https://example.com/b.jpg'}),
  ev('old',{date_from:'2026-11-20',date_to:'2026-11-27'})
 ],today);
 assert.deepEqual(picks.map(e=>e.id),['b','a','c']);
});

test('council meetings, youth games and running exhibitions are left out',()=>{
 const picks=homePicks([
  ev('council',{event_type:'government',primary_category:'Domes sēde',title:'Domes sēde'}),
  ev('youth',{event_type:'sports_match',primary_category:'Sports',sport_level:'youth'}),
  ev('running',{event_type:'exhibition',primary_category:'Izstāde',date_from:'2026-10-01',date_to:'2027-02-01'}),
  ev('game',{event_type:'sports_match',primary_category:'Sports',sport_level:'senior'})
 ],today);
 assert.deepEqual(picks.map(e=>e.id),['game']);
});

test('at most six picks, and nothing for an empty catalogue',()=>{
 const many=Array.from({length:10},(_,i)=>ev('e'+i));
 assert.equal(homePicks(many,today).length,HOME_PICK_COUNT);
 assert.deepEqual(homePicks(null,today),[]);
});

import {HOME_PERIODS,gameSports,homeGames,homeSelection} from '../lib/home-picks.js';

// Rīga centre and places around it.
const RIGA={lat:56.9496,lon:24.1052};
const at=(lat,lon)=>({latitude:lat,longitude:lon});
const JURMALA=at(56.968,23.77),OGRE=at(56.8162,24.614),SIGULDA=at(57.1537,24.8531),LIEPAJA=at(56.5047,21.0108),RIGA_PT=at(56.95,24.11);

test('with a place: the nearest within 50 km, by day and then distance',()=>{
 const list=[
  ev('liepaja',{...LIEPAJA}),
  ev('ogre',{...OGRE}),
  ev('riga',{...RIGA_PT}),
  ev('jurmala-tomorrow',{...JURMALA,date_from:'2026-11-29',date_to:'2026-11-29'}),
  ev('nowhere'),
  ...Array.from({length:4},(_,i)=>ev('near'+i,{...RIGA_PT,date_from:'2026-11-30',date_to:'2026-11-30'}))
 ];
 const {events,radius}=homeSelection(list,today,{origin:RIGA});
 assert.equal(radius,50);
 assert.deepEqual(events.map(e=>e.id),['riga','ogre','jurmala-tomorrow','near0','near1','near2']);
});

test('fewer than six near: the radius widens',()=>{
 const list=[ev('riga',{...RIGA_PT}),ev('sigulda',{...SIGULDA}),ev('liepaja',{...LIEPAJA}),
  ...Array.from({length:4},(_,i)=>ev('s'+i,{...SIGULDA}))];
 const {events,radius}=homeSelection(list,today,{origin:RIGA});
 assert.equal(radius,100);
 assert.equal(events.length,6);
 assert.ok(!events.some(e=>e.id==='liepaja'));
 // Nothing reaches six even at 200 km: every event with a place, nearest first on each day.
 const few=homeSelection([ev('riga',{...RIGA_PT}),ev('liepaja',{...LIEPAJA}),ev('nowhere')],today,{origin:RIGA});
 assert.equal(few.radius,0);
 assert.deepEqual(few.events.map(e=>e.id),['riga','liepaja']);
});

test('the period keeps only events on those days',()=>{
 assert.deepEqual(HOME_PERIODS.map(([k])=>k),['today','tomorrow','weekend']);
 const list=[ev('today'),ev('tomorrow',{date_from:'2026-11-29',date_to:'2026-11-29'}),ev('later',{date_from:'2026-12-03',date_to:'2026-12-03'})];
 assert.deepEqual(homeSelection(list,today,{period:'tomorrow'}).events.map(e=>e.id),['tomorrow']);
 // 2026-11-28 is a Saturday: the weekend is today and tomorrow.
 assert.deepEqual(homeSelection(list,today,{period:'weekend'}).events.map(e=>e.id),['today','tomorrow']);
 assert.deepEqual(homeSelection(list,today,{period:'nonsense'}).events.map(e=>e.id),['today','tomorrow','later']);
});

const game=(id,o={})=>ev(id,{event_type:'sports_match',primary_category:'Sports',sport_format:'basketball',competition_name:'Optibet Latvijas–Igaunijas Basketbola līga',sport_level:'senior',...o});
test('games this week: adult games only, nearest first with a place',()=>{
 const list=[
  game('b-riga',{...RIGA_PT,time_from:'19:00'}),
  game('h-liepaja',{...LIEPAJA,sport_format:'ice_hockey',competition_name:'Optibet hokeja līga',time_from:'12:00'}),
  game('youth',{...RIGA_PT,sport_level:'youth'}),
  game('next-week',{date_from:'2026-12-06',date_to:'2026-12-06'}),
  ev('concert')
 ];
 assert.deepEqual(homeGames(list,today).map(e=>e.id),['h-liepaja','b-riga']);
 assert.deepEqual(homeGames(list,today,{origin:RIGA}).map(e=>e.id),['b-riga','h-liepaja']);
 assert.deepEqual(gameSports(list,today),[{label:'Basketbols',count:1},{label:'Hokejs',count:1}]);
 assert.deepEqual(homeGames(list,today,{sport:'Hokejs'}).map(e=>e.id),['h-liepaja']);
});

test('phone list: inside the chosen radius or local government, by day then distance',async()=>{
 const {nearList}=await import('../lib/home-picks.js');
 const at=(lat,lon,o={})=>({latitude:lat,longitude:lon,...o});
 const events=[
  ev('far',at(56.95,24.1,{municipality:'Rīgas valstspilsēta'})),
  ev('near2',at(56.84,24.64,{municipality:'Ogres novads'})),
  ev('near1',at(56.817,24.615,{municipality:'Ogres novads'})),
  ev('tomorrow',at(56.817,24.615,{municipality:'Ogres novads',date_from:'2026-11-29',date_to:'2026-11-29'})),
  ev('kaunas',at(54.9,23.9,{municipality:'Kaunas',country_code:'LT'})),
  ev('nowhere',{municipality:'Ogres novads'})
 ];
 const ogre={lat:56.8162,lon:24.614,label:'Ogre',source:'place',radiusKm:10};
 const week=nearList(events,today,{choice:ogre});
 assert.deepEqual(week.events.map(e=>e.id),['near1','near2','tomorrow']);
 assert.equal(week.total,3);
 assert.deepEqual(nearList(events,today,{choice:ogre,period:'today'}).events.map(e=>e.id),['near1','near2']);
 const novads={source:'novads',municipality:'Ogres novads',label:'Ogres novads',lat:56.8162,lon:24.614,radiusKm:0};
 assert.equal(nearList(events,today,{choice:novads}).total,4);
 const all=nearList(events,today,{choice:null});
 assert.ok(!all.events.some(e=>e.id==='kaunas'),'abroad is left out for all of Latvia');
 assert.deepEqual(nearList(events,today,{choice:ogre,exclude:new Set(['near1'])}).events.map(e=>e.id),['near2','tomorrow']);
});

test('a game listed higher is not repeated in "Tuvākās spēles"',async()=>{
 const {homeGames}=await import('../lib/home-picks.js');
 const game=id=>ev(id,{event_type:'sports_match',primary_category:'Sports',sport_level:'senior'});
 assert.deepEqual(homeGames([game('a'),game('b')],today,{exclude:new Set(['a'])}).map(e=>e.id),['b']);
});

test('phone list: today\'s finished events drop off once the clock is known',async()=>{
 const {nearList}=await import('../lib/home-picks.js');
 const events=[ev('done',{time_from:'09:00',time_to:'10:00'}),ev('later',{time_from:'18:00'})];
 assert.deepEqual(nearList(events,today,{period:'today',clock:11*60}).events.map(e=>e.id),['later']);
 assert.deepEqual(nearList(events,today,{period:'today'}).events.map(e=>e.id),['done','later']);
});

test('"Tuvākajās dienās" reaches the 8 days the home page loads; an empty list says when, in one sentence',async()=>{
 const {HOME_NEAR_DAYS,emptyListText,homeSelection}=await import('../lib/home-picks.js');
 const {HOME_WINDOW_DAYS}=await import('../lib/catalog-wire.js');
 const today='2026-12-24';
 const ev=(id,date_from)=>({id,title:id,date_from,date_to:date_from,primary_category:'Koncerts',latitude:56.95,longitude:24.1});
 const events=[ev('soon','2026-12-26'),ev('edge','2026-12-31'),ev('past-window','2027-01-01'),ev('far','2027-03-21')];
 assert.equal(HOME_NEAR_DAYS,HOME_WINDOW_DAYS);
 assert.deepEqual(homeSelection(events,today).events.map(e=>e.id),['soon','edge'],'a concert in 87 days is not "near"');
 assert.deepEqual(homeSelection(events,today,{period:'today'}).events,[]);
 assert.equal(emptyListText('7days','music'),'Nākamajās 7 dienās šādu pasākumu nav.');
 assert.equal(emptyListText('7days'),'Nākamajās 7 dienās pasākumu nav.');
 assert.equal(emptyListText('today','markets'),'Šodien šādu pasākumu nav.');
 assert.equal(emptyListText('tomorrow'),'Rīt pasākumu nav.');
 assert.equal(emptyListText('weekend','stage'),'Brīvdienās šādu pasākumu nav.');
 assert.equal(emptyListText('','culture'),'Tuvākajās dienās šādu pasākumu nav.');
});

// 5.2 (prompt_ux_audita_labojumi.md): on 24.12.2026 all six cards were exhibitions,
// long ones in their last week counted as "today". The first 30 events of the home
// list that day, in its order before the change (real titles, the fields the theme reads).
import {HOME_LAST_DAYS_COUNT,HOME_THEME_MAX,isExhibition,lastDaysList,nearList,variedPick} from '../lib/home-picks.js';
import {eventGroup} from '../lib/event-group.js';
import {isLastDays} from '../lib/event-duration.js';

const DEC24='2026-12-24';
const SAMPLE_1224=[
 {"id":"7c8fe4d6","title":"Gleznotājas Aijas Bernhardes jubilejas izstāde “Pēdas laikā”","primary_category":"Izstāde","event_type":"exhibition","sources":[{"source":"jurmala.lv"}],"date_from":"2026-09-03","date_to":"2026-12-30","time_from":"08:30:00","country_code":"LV"},
 {"id":"44739a40","title":"Ziemassvētku izstāde - tirdziņš","primary_category":"Izstāde","sources":[{"source":"rezekne.lv"}],"date_from":"2026-12-16","date_to":"2026-12-30","time_from":"09:00:00","country_code":"LV"},
 {"id":"2f0049f6","title":"Izstāde “Bilderingshof–Bilderliņi–Bulduri”","primary_category":"Izstāde","event_type":"exhibition","sources":[{"source":"jurmala.lv"}],"date_from":"2023-10-26","date_to":"2026-12-30","time_from":"10:00:00","country_code":"LV"},
 {"id":"6a40a379","title":"Valda Buša daiļradei un dzīvei veltīta ekspozīcija “…manas krāsas ir spilgtas, mazliet trakas…”","primary_category":"Izstāde","event_type":"exhibition","sources":[{"source":"jurmala.lv"}],"date_from":"2024-05-18","date_to":"2026-12-30","time_from":"10:00:00","country_code":"LV"},
 {"id":"76fdb67d","title":"“Ziemassvētku piedzīvojums” muzejā “Rīgas Jūgendstila centrs”","primary_category":"Izstāde","sources":[{"source":"riga.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"10:00:00","country_code":"LV"},
 {"id":"59629c8f","title":"Izstāde “Jesena porcelāns” Rīgas Porcelāna muzejā","primary_category":"Izstāde","sources":[{"source":"riga.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"11:00:00","country_code":"LV"},
 {"id":"eb76ecbf","title":"Ziemassvētku vecīša brauciens Ķegumā","primary_category":"Dažādi","sources":[{"source":"ogresnovads.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"11:00:00","country_code":"LV"},
 {"id":"ff37cb59","title":"Mākslinieces Maijas Graudiņas izstāde “Zeltītie Ziemassvētki”","primary_category":"Izstāde","sources":[{"source":"riga.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"11:00:00","country_code":"LV"},
 {"id":"be9efd2c","title":"Keramikas krūzīšu izstāde “Kafijas pauze ar grāmatu”","sources":[{"source":"jelgava.lv"}],"date_from":"2026-12-01","date_to":"2026-12-30","time_from":"12:00:00","country_code":"LV"},
 {"id":"40018c4a","title":"Koncerts “Stāvot Ziemassvētkiem uz sliekšņa”","primary_category":"Kultūra","sources":[{"source":"augsdaugavasnovads.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"12:00:00","country_code":"LV"},
 {"id":"59bf1cda","title":"Ziemassvētku ieskaņas koncerts \"Lai sirdi pilda prieks!\" Svariņos","primary_category":"Koncerts","sources":[{"source":"kraslava.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"12:00:00","country_code":"LV"},
 {"id":"d9b1e5de","title":"Publiskā slidotava","sources":[{"source":"kalendars.liepaja.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"12:00:00","country_code":"LV"},
 {"id":"ead49fd6","title":"Ziemassvētku vecīša vizīte Inženieru arsenālā","sources":[{"source":"daugavpils.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"12:00:00","country_code":"LV"},
 {"id":"66ef12de","title":"Publiskā slidotava ar nūjām","sources":[{"source":"kalendars.liepaja.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"13:15:00","country_code":"LV"},
 {"id":"0db8d4e3","title":"Jauniešu teātra studijas izrāde PUIKA, KURŠ REDZĒJA TUMSĀ","sources":[{"source":"kalendars.liepaja.lv"}],"date_from":"2026-12-24","date_to":"2027-01-29","time_from":"14:00:00","country_code":"LV"},
 {"id":"04aca88e","title":"Foto sienas darbnīca, fotokonkursa sākums","sources":[{"source":"jelgava.lv"}],"date_from":"2026-12-01","date_to":"2026-12-29","time_from":"14:30:00","country_code":"LV"},
 {"id":"4cbd03ab","title":"Publiskā slidotava","sources":[{"source":"kalendars.liepaja.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"14:30:00","country_code":"LV"},
 {"id":"5a889883","title":"Ziemassvētku vakara dievkalpojums un koncerts Dikļu baznīcā","sources":[{"source":"valmierasnovads.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"15:00:00","country_code":"LV"},
 {"id":"036e3f34","title":"Ziemassvētku Vecīša namiņš","primary_category":"Citi pasākumi","sources":[{"source":"rezekne.lv"}],"date_from":"2026-12-06","date_to":"2026-12-30","time_from":"16:00:00","country_code":"LV"},
 {"id":"07277678","title":"Ziemassvētku svētvakara dievkalpojums","sources":[{"source":"valmierasnovads.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"16:00:00","country_code":"LV"},
 {"id":"3705eb35","title":"Kristus piedzimšanas svētvakara dievkalpojums Evaņģēliski luteriskajā Siguldas Sv. Bērtuļa draudzē","primary_category":"Dažādi","sources":[{"source":"sigulda.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"16:00:00","country_code":"LV"},
 {"id":"3de2350e","title":"Ziemassvētku dievkalpojums Turaidas Evaņģēliski luteriskajā draudzē","primary_category":"Dažādi","sources":[{"source":"sigulda.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"16:00:00","country_code":"LV"},
 {"id":"7dca8abd","title":"Kristus Dzimšanas svētku vigīlijas dievkalpojums bērniem un ģimenēm Siguldas Jēzus Sirds Romas katoļu draudzē","primary_category":"Dažādi","sources":[{"source":"sigulda.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"16:00:00","country_code":"LV"},
 {"id":"7e97ea39","title":"Ziemassvētku dievkalpojums Latvijas Evaņģēliski luteriskās baznīcas Vangažu draudzē","primary_category":"Dažādi","sources":[{"source":"sigulda.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"16:00:00","country_code":"LV"},
 {"id":"97252f00","title":"Ziemassvētku vecīša rezidence","primary_category":"Koncerts / Mūzikas festivāls","sources":[{"source":"bauskasnovads.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"16:00:00","country_code":"LV"},
 {"id":"f37e602d","title":"Koncerts dievkalpojumā","sources":[{"source":"valmierasnovads.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"16:00:00","country_code":"LV"},
 {"id":"501860a9","title":"Ziemassvētku pastaiga “Rūķu ciemā”","sources":[{"source":"jelgava.lv"}],"date_from":"2026-12-23","date_to":"2027-01-03","time_from":"17:00:00","country_code":"LV"},
 {"id":"a1da936f","title":"Svētvakara dievkalpojums","sources":[{"source":"valmierasnovads.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"17:00:00","country_code":"LV"},
 {"id":"dffd953e","title":"Vakara dievkalpojums Svētā Apustuļa Andreja Pirmsauktā Siguldas pareizticīgo draudzē","primary_category":"Dažādi","sources":[{"source":"sigulda.lv"}],"date_from":"2026-12-24","date_to":"2026-12-24","time_from":"17:00:00","country_code":"LV"},
 {"id":"5b0e36a3","title":"„Sadzirdi kultūru” - interaktīvs dzirdes zuduma simulators","sources":[{"source":"kalendars.liepaja.lv"}],"date_from":"2026-12-23","date_to":"2027-01-03","time_from":"17:12:00","country_code":"LV"}
];
const themes=list=>new Set(list.map(e=>eventGroup(e)||''));
const perTheme=list=>Math.max(0,...[...themes(list)].map(g=>list.filter(e=>(eventGroup(e)||'')===g).length));

test('24.12 sample: the six cards have at least three themes, two at most of one, none in its last days',()=>{
 for(const list of [homeSelection(SAMPLE_1224,DEC24).events,nearList(SAMPLE_1224,DEC24,{period:'7days',limit:6}).events]){
  assert.equal(list.length,HOME_PICK_COUNT);
  assert.ok(themes(list).size>=3,[...themes(list)].join(','));
  assert.ok(perTheme(list)<=HOME_THEME_MAX);
  assert.equal(list.filter(e=>isLastDays(e,DEC24)).length,0);
 }
 // Before: the first six of the same list were all exhibitions.
 assert.equal(themes(SAMPLE_1224.slice(0,6)).size,1);
});

test('24.12 sample: the last-days row, exhibitions only, soonest ending first, three at most',()=>{
 const row=lastDaysList(SAMPLE_1224,DEC24);
 assert.equal(row.length,HOME_LAST_DAYS_COUNT);
 assert.ok(row.every(e=>isLastDays(e,DEC24)&&isExhibition(e)));
 // A workshop and a Christmas house in their last week are not exhibitions (decided 24.12.).
 const others=SAMPLE_1224.filter(e=>isLastDays(e,DEC24)&&!isExhibition(e));
 assert.deepEqual(others.map(e=>e.title).sort(),['Foto sienas darbnīca, fotokonkursa sākums','Ziemassvētku Vecīša namiņš']);
 assert.ok(row.every(e=>!others.includes(e)));
 assert.deepEqual(row.map(e=>e.date_to),[...row.map(e=>e.date_to)].sort());
 // Only when there is something to show.
 assert.deepEqual(lastDaysList(SAMPLE_1224.filter(e=>!isLastDays(e,DEC24)),DEC24),[]);
 assert.deepEqual(lastDaysList(null,DEC24),[]);
});

test('with a theme chosen, the cards keep to it and are not spread over themes',()=>{
 const music=Array.from({length:8},(_,i)=>ev('m'+i,{event_type:'concert',primary_category:'Koncerts',title:'Koncerts '+i}));
 const stage=ev('s',{event_type:'theatre',primary_category:'Teātris',title:'Izrāde'});
 const picks=homeSelection([...music,stage],today,{topic:'music'}).events;
 assert.equal(picks.length,HOME_PICK_COUNT);
 assert.ok(picks.every(e=>eventGroup(e)==='music'));
 // Without a theme the concerts give way to the play, two at most while others are there.
 const mixed=homeSelection([...music,stage],today).events;
 assert.ok(mixed.some(e=>e.id==='s'));
});

test('few events: the six fill up from one theme, and the order is kept',()=>{
 const list=[ev('a'),ev('b'),ev('c',{event_type:'theatre',primary_category:'Teātris',title:'Izrāde'}),ev('d'),ev('e')];
 assert.deepEqual(variedPick(list,6).map(e=>e.id),['a','b','c','d','e']);
 assert.deepEqual(variedPick(list,3).map(e=>e.id),['a','b','c']);
 assert.deepEqual(variedPick(list,0),[]);
 assert.deepEqual(homeSelection([ev('only')],today).events.map(e=>e.id),['only']);
 // The phone list still counts every event of the period, the last-days ones too.
 const sample=nearList(SAMPLE_1224,DEC24,{period:'7days',limit:6});
 assert.equal(sample.total,nearList(SAMPLE_1224,DEC24,{period:'7days',limit:0}).total);
 assert.ok(sample.total>sample.events.length);
});
