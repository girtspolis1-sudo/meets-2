import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {eventGroup,matchesHomeCategory,SCENE_GROUP} from '../lib/event-group.js';
import {sourceGroup,HOME_GROUP_KEYS} from '../lib/home-category-filters.js';
import {cardCategoryInfo} from '../lib/card-standard.js';
import {calendarRow} from '../lib/event-calendar.js';

// Real events from the catalogue of 24.12.2026 (not sport), the fields the theme reads.
const SAMPLE=[
 {"title":"Krājuma izstāde “Viesus gaidot”","sources":[{"source":"jelgava.lv"}]},
 {"title":"“Brīvības soļi” ceļojošā gleznu izstāde | RCB","primary_category":"Bibliotēkā","sources":[{"source":"rezekne.lv"}]},
 {"title":"Izstāde “Dzīve ir rūgta! Nu tad taisīsim viņu saldu!”","sources":[{"source":"jelgava.lv"}]},
 {"title":"Edgara Būmeistera gleznu izstāde ”Dzīvīgums”","sources":[{"source":"jelgava.lv"}]},
 {"title":"Intas Strazdiņas adījumu izstāde","sources":[{"source":"jelgava.lv"}]},
 {"title":"Jaunrades nama “Junda” interjera dizaina pulciņa audzēkņu radošo darbu izstāde","sources":[{"source":"jelgava.lv"}]},
 {"title":"Tekstilmākslinieces Mārītes Leimanes darbu izstāde “Par to, kas reiz bija…”","sources":[{"source":"jelgava.lv"}]},
 {"title":"Izstāde “Bilderingshof–Bilderliņi–Bulduri”","primary_category":"Izstāde","event_type":"exhibition","sources":[{"source":"jurmala.lv"}]},
 {"title":"Valda Buša daiļradei un dzīvei veltīta ekspozīcija “…manas krāsas ir spilgtas, mazliet trakas…”","primary_category":"Izstāde","event_type":"exhibition","sources":[{"source":"jurmala.lv"}]},
 {"title":"Iedzīvotāju pieņemšanas pie pašvaldības vadības un deputātiem 2026.gadā","primary_category":"Pašvaldība","sources":[{"source":"rezekne.lv"}]},
 {"title":"Iedzīvotāju pieņemšanas pie pašvaldības vadības un deputātiem","primary_category":"Pašvaldība","sources":[{"source":"rezekne.lv"}]},
 {"title":"Aizmāršīgo lasitāju dienas","primary_category":"Ģimenei un bērniem","sources":[{"source":"talsunovads.lv"}]},
 {"title":"Ziemassvētku svētvakara dievkalpojums","sources":[{"source":"valmierasnovads.lv"}]},
 {"title":"Kristus Dzimšanas svētku vigīlijas dievkalpojums Siguldas Jēzus Sirds Romas katoļu draudzē","primary_category":"Dažādi","sources":[{"source":"sigulda.lv"}]},
 {"title":"Kristus piedzimšanas svētvakara dievkalpojums Evaņģēliski luteriskajā Siguldas Sv. Bērtuļa draudzē","primary_category":"Dažādi","sources":[{"source":"sigulda.lv"}]},
 {"title":"Ziemassvētku dievkalpojums Turaidas Evaņģēliski luteriskajā draudzē","primary_category":"Dažādi","sources":[{"source":"sigulda.lv"}]},
 {"title":"Kultūras tūrisma maršruts “Noķer Ziedoni”","primary_category":"Pasākums","event_type":"community","sources":[{"source":"jurmala.lv"}]},
 {"title":"\"Liepāja 2027\" pasākumu kalendārs","primary_category":"Eiropas kultūras galvaspilsēta","event_type":"community","sources":[{"source":"dkn.lv"}]},
 {"title":"Maijas Muižnieces personālizstāde “Desmit tūkstoši soļi”","sources":[{"source":"jelgava.lv"}]},
 {"title":"Natālijas Vizbules zvaniņu kolekcija","sources":[{"source":"kalendars.kuldigasnovads.lv"}]},
 {"title":"Ziemassvētku noskaņu maršruts “Lampiņu dancis Jelgavā”","sources":[{"source":"jelgava.lv"}]},
 {"title":"Ziemassvētku Vecīša namiņš","primary_category":"Citi pasākumi","sources":[{"source":"rezekne.lv"}]},
 {"title":"Ziemassvētku pastaiga “Rūķu ciemā”","sources":[{"source":"jelgava.lv"}]},
 {"title":"Ziemassvētku svētvakars","primary_category":"Kultūra","sources":[{"source":"saulkrasti.lv"}]},
 {"title":"Ziemassvētku vecīša vizīte Inženieru arsenālā","sources":[{"source":"daugavpils.lv"}]},
 {"title":"Ziemassvētku vecīša brauciens Ķegumā","primary_category":"Dažādi","sources":[{"source":"ogresnovads.lv"}]},
 {"title":"VECRĪGAS ZIEMASSVĒTKU TIRDZIŅA KULTŪRAS PROGRAMMA SVĒTKOS","primary_category":"Citi notikumi","sources":[{"source":"riga.lv"}]},
 {"title":"Vecrīgas Ziemassvētku tirdziņš Doma laukumā","primary_category":"Tirgus","sources":[{"source":"riga.lv"}]},
 {"title":"Joshua Redman – Pink Noise Riga Spring Session","primary_category":"Festivāls","sources":[{"source":"fienta.com"}]},
 {"title":"Foto sienas darbnīca, fotokonkursa sākums","sources":[{"source":"jelgava.lv"}]},
 {"title":"Tiešsaistes viktorīna “Cik labi pazīsti Inčukalnu?”","primary_category":"Dažādi","sources":[{"source":"sigulda.lv"}]},
 {"title":"Ziemassvētku vecīša pēdējā vizīte un darbnīcas Inženieru arsenālā","sources":[{"source":"daugavpils.lv"}]},
 {"title":"Koka pintiķu darbnīca un izgaismota vakara pastaiga Vienkoču parkā","sources":[{"source":"pasakumi.cesis.lv"}]},
 {"title":"Puzuru veidošanas darbnīca kopā ar meistari Indru Kadaku","primary_category":"darbnīca","sources":[{"source":"gulbene.lv"}]},
 {"title":"Zīmēšanas un gleznošanas nodarbība kopā ar mākslinieci Anastasiju Chesauri","primary_category":"Kultūra","sources":[{"source":"augsdaugavasnovads.lv"}]},
 {"title":"Vecāku akadēmijas nodarbība “Kustību, izziņas prieks un spēles (6–18 mēnešu vecums)”","sources":[{"source":"jelgava.lv"}]},
 {"title":"Rīgas Porcelāna muzejā decembrī Ziemassvētku rotājumu darbnīca","primary_category":"Radošā darbnīca / Meistarklase","sources":[{"source":"riga.lv"}]},
 {"title":"Rīgas Porcelāna muzejā decembrī Ziemassvētku rotājumu darbnīca","primary_category":"Radošā darbnīca / Meistarklase","sources":[{"source":"riga.lv"}]},
 {"title":"„Sadzirdi kultūru” - interaktīvs dzirdes zuduma simulators","sources":[{"source":"kalendars.liepaja.lv"}]},
 {"title":"Mamaneta sacensības","primary_category":"Sports, aktīvā atpūta","sources":[{"source":"sigulda.lv"}]},
 {"title":"23. Siguldas novada atklātais starptautiskais čempionāts badmintonā Siguldas Sporta centrā","primary_category":"Sports, aktīvā atpūta","sources":[{"source":"sigulda.lv"}]},
 {"title":"Ziemas peldēšanas koppelde","sources":[{"source":"kalendars.liepaja.lv"}]},
 {"title":"Bezmaksas peldēšanas nodarbība senioriem","primary_category":"Sports, aktīvā atpūta","sources":[{"source":"sigulda.lv"}]},
 {"title":"Valmieras Sporta skolas Rekordu dienas peldēšanā","sources":[{"source":"valmierasnovads.lv"}]},
 {"title":"Vingrošanas grupa “Ritmas”","primary_category":"Sports, aktīvā atpūta","sources":[{"source":"sigulda.lv"}]},
 {"title":"Vingrošanas nodarbība","primary_category":"Sports un aktīvā atpūta","sources":[{"source":"aizkraukle.lv"}]},
 {"title":"Vingrošanas nodarbība","primary_category":"Sports un aktīvā atpūta","sources":[{"source":"aizkraukle.lv"}]},
 {"title":"Jauniešu teātra studijas izrāde PUIKA, KURŠ REDZĒJA TUMSĀ","sources":[{"source":"kalendars.liepaja.lv"}]},
 {"title":"Tas, kas tumsā laistās | Svētku koncerts | Liepājas teātris","sources":[{"source":"kalendars.liepaja.lv"}]},
 {"title":"Jaungada izrāde “Pelnrušķītes Jaungada balle”","primary_category":"Citi pasākumi","sources":[{"source":"rezekne.lv"}]},
 {"title":"Jaungada izrāde “Pelnrušķītes Jaungada balle”","primary_category":"Citi pasākumi","sources":[{"source":"rezekne.lv"}]},
 {"title":"Tas, kas tumsā laistās | Svētku koncerts | Liepājas teātris","sources":[{"source":"kalendars.liepaja.lv"}]},
 {"title":"Jānis Skutelis izrādē “HA!”","primary_category":"Pasākumi","sources":[{"source":"tukums.lv"}]},
 {"title":"Daugavpils teātra Jaungada koncerts","sources":[{"source":"daugavpils.lv"}]},
 {"title":"Kino: Džumandži: Atvērtā pasaule","primary_category":"Kino","sources":[{"source":"kalendars.kuldigasnovads.lv"}]},
 {"title":"Kino - \"Ziemassvētku vecīša darbnīca\"","primary_category":"Kino","sources":[{"source":"smiltenesnovads.lv"}]},
 {"title":"Koncerts “Stāvot Ziemassvētkiem uz sliekšņa”","primary_category":"Kultūra","sources":[{"source":"augsdaugavasnovads.lv"}]},
 {"title":"Koncerts \"Klusās nakts gaismā\"","sources":[{"source":"rezeknesnovads.lv"}]},
 {"title":"Ziemassvētku vecīša rezidence","primary_category":"Koncerts / Mūzikas festivāls","sources":[{"source":"bauskasnovads.lv"}]},
 {"title":"Ziemassvētku koncerts un balle Lazdukalnā","primary_category":"Ziemassvētku koncerts","sources":[{"source":"balvi.lv"}]},
 {"title":"Koncerts “Ziemassvētku vakars”","primary_category":"Kultūra","sources":[{"source":"augsdaugavasnovads.lv"}]},
 {"title":"Ziemassvētku balle Dubnā","primary_category":"Kultūra","sources":[{"source":"augsdaugavasnovads.lv"}]},
 {"title":"Ziemassvētku balle Andrupenē","primary_category":"Ziemassvētki/Jaunais gads","sources":[{"source":"kraslava.lv"}]},
 {"title":"Ziemassvētku ieskaņas koncerts \"Lai sirdi pilda prieks!\" Svariņos","primary_category":"Koncerts","sources":[{"source":"kraslava.lv"}]},
 {"title":"Ziemassvētku groziņu vakars \"Balto svētku brīnums\" Šķaunē","primary_category":"Balle","sources":[{"source":"kraslava.lv"}]},
 {"title":"Ludzas novada pašvaldības domes sēde","primary_category":"Domes sēde","sources":[{"source":"ludzasnovads.lv"}]},
 {"title":"Domes kārtējā sēde","primary_category":"Pašvaldība un sabiedrība","sources":[{"source":"saulkrasti.lv"}]}
];

const cardGroupOf=event=>cardCategoryInfo(event).group;
// The filter's group as the card shows it: civic events carry "Tikšanās un kopiena".
const filterAsCard=event=>{const g=eventGroup(event);return g==='civic'?'community':g||'other';};

test('the card and the filter give every event the same theme',()=>{
 assert.ok(SAMPLE.length>=60);
 for(const event of SAMPLE){
  assert.equal(cardGroupOf(event),filterAsCard(event),event.title);
  const g=eventGroup(event);
  if(HOME_GROUP_KEYS.includes(g))assert.ok(matchesHomeCategory(event,g),event.title);
  if(g&&g!=='civic')assert.equal(calendarRow(event),g,event.title);
 }
 const themed=SAMPLE.filter(e=>HOME_GROUP_KEYS.includes(eventGroup(e))).length;
 assert.ok(themed>=SAMPLE.length*0.9,'most of the sample has a theme');
});

test('Christmas: the form of the event decides, services are community, meetings civic',()=>{
 const cases=[
  [{title:'Ziemassvētku balle'},'music'],
  [{title:'Ziemassvētku koncerts “Klusā nakts”'},'music'],
  [{title:'Ziemassvētku koncerts un balle Lazdukalnā'},'music'],
  [{title:'Vecrīgas Ziemassvētku tirdziņš Doma laukumā'},'markets'],
  [{title:'Svētvakara dievkalpojums'},'community'],
  [{title:'Ziemassvētku vigīlija'},'community'],
  [{title:'Svētā Mise Aglonas bazilikā'},'community'],
  [{title:'Domes kārtējā sēde',primary_category:'Pašvaldība un sabiedrība'},'civic'],
  [{title:'Domes ārkārtas sēde'},'civic'],
  [{title:'Ziemassvētku izrāde bērniem “Rūķu pasts”'},'stage'],
  [{title:'Ziemassvētku rotājumu darbnīca'},'learning'],
  [{title:'Ziemassvētku izstāde “Eņģeļi”'},'culture']
 ];
 for(const [event,group] of cases){
  assert.equal(eventGroup(event),group,event.title);
  assert.equal(cardGroupOf(event),group==='civic'?'community':group,event.title);
 }
 // Not a church service: words that only start like one ("misija", "komisija").
 assert.equal(eventGroup({title:'Misija: Mēness'}),'');
 assert.equal(eventGroup({title:'Ekomisija'}),'');
 assert.equal(eventGroup({title:'„Sadzirdi kultūru” - interaktīvs dzirdes zuduma simulators'}),'');
});

test('the source\'s own labels come first, the title only when they name nothing',()=>{
 assert.equal(eventGroup({title:'Ziemassvētku koncerts',event_type:'exhibition'}),'culture');
 assert.equal(eventGroup({title:'Koncerts',event_type:'sports_match'}),'sport');
 assert.equal(eventGroup({title:'Kaut kas',primary_category:'Koncerts'}),'music');
 assert.equal(eventGroup({title:'Kaut kas'}),'');
 assert.equal(eventGroup(null),'');
 assert.equal(SCENE_GROUP.izstade,'culture');
});

test('one answer per event object, without reading it again',()=>{
 let reads=0;
 const event={get title(){reads++;return 'Ziemassvētku balle';}};
 assert.equal(eventGroup(event),'music');
 const after=reads;
 for(let i=0;i<50;i++)eventGroup(event);
 assert.equal(reads,after);
});

test('only the three allowed files use sourceGroup directly',()=>{
 const allowed=new Set(['lib/home-category-filters.js','lib/event-group.js','lib/event-map-icons.js','lib/discovery-card.js','lib/topic-art.js']);
 const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(d=>d.isDirectory()?walk(dir+'/'+d.name):[dir+'/'+d.name]);
 const files=[...walk('lib'),...walk('app')].filter(f=>/\.(m?js|jsx)$/.test(f));
 for(const file of files){
  const src=fs.readFileSync(file,'utf8');
  if(/import\s*\{[^}]*\bsourceGroup\b[^}]*\}\s*from\s*['"][^'"]*home-category-filters/.test(src))assert.ok(allowed.has(file),file+' imports sourceGroup');
  if(/import\s*\{[^}]*\beventGroup\b[^}]*\}\s*from\s*['"][^'"]*home-category-filters/.test(src))assert.fail(file+' imports eventGroup from home-category-filters');
 }
 assert.equal(sourceGroup({primary_category:'Bibliotēka'}),'');
 assert.equal(eventGroup({primary_category:'Bibliotēka'}),'culture');
});
