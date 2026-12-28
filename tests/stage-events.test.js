import test from 'node:test';
import assert from 'node:assert/strict';
import {FAMILY_TAG,STAGE_SITES,aboutShow,brokenMonth,describeDailes,describeOpera,differs,endTime,monthly,parseDailes,parseJrt,parseKoncerti,parseLelles,parseMct,parseOpera,parseVef,parseValmiera,valmieraRequests,parseGertrude,parseDirty,parseHanza,parseDzintari,parseCirks,parseArena,arenaDetail,tribeNext,keysOf,placeAt,planRun,priceRange,showDays,showOf,spelledTitle,twinOf,vefRequests,withHours,withoutHours,parseGors,gorsNext,parseLnmm,lnmmNext,describeLnmm,priceLnmm} from '../supabase/functions/_shared/stage-events.js';

const TODAY='2026-12-25',TO='2027-03-25';

// Rows as the sites sent them on 25.12.2026, shortened.
const dailes=({title='MEŽA GULBJI',path='/lv/izrades/2026-2027/meza-gulbji',start='2027-02-06T18:00',hall='Lielā zāle',length='2h 5min',price='16 - 40 EUR',label='',stock='InStock'}={})=>
 `<div class="izrade "><div class="column1"><time class="makslinieks"><strong>6. Febr</strong></time></div><div class="column2"><div class="cont"><h3 class="title">${path?`<a title="${title}" href="${path}">${title}</a>`:title}</h3>`
 +`<ul class="label-pazinojumi"><li class="inline"><span class="label label-secondary">${label}</span></li></ul></div></div><div class="column3"><div>${hall}</div><div>${length}</div><div>${price}</div></div><div class="column4"><a class="btn">Pirkt biļeti</a></div></div>`
 +`<script type="application/ld+json">{"@type": "Event","name": "${title}","startDate": "${start}","offers": {"@type": "Offer","price": "16","availability": "http://schema.org/${stock}"}}</script>`;
const opera=({day=10,time='12:00 – 13:45',author='Jānis Lūsēns, Māra Zālīte',slug='putnu-opera',title='Putnu opera',kind='Opera visai ģimenei divos cēlienos',tickets='<a href="https://biletes.opera.lv/lv/events/view/1057">Pirkt biļetes</a>'}={})=>
 `<article data-role="calendar-block-event" class="calendar-list-entry"><section class="calendar-list-entry__date"><figure>\n ${day} </figure><span>janv.</span></section><section class="calendar-list-entry__day"><div>Svētdiena</div><time>${time}</time></section>`
 +`<section class="calendar-list-entry__data"><h3 class="calendar-list-entry__author">${author}</h3><h2 class="calendar-list-entry__title">\n <a href="/lv/izrade/${slug}/">\n ${title} </a></h2>${kind?`<small>${kind}</small>`:''}</section>`
 +`<section class="calendar-list-entry__tickets">${tickets}</section></article>`;
const OPERA_JAN='https://opera.lv/lv/kalendars/2027/1/0/list';
const jrt=({day='18. Feb',time='18:00',href='/izrades/mazas-lapsas/',title='MAZĀS LAPSAS',address='Rīga, Lāčplēša iela 25, Jaunais Rīgas teātris, Lielā zāle',tickets='<div class="pirkt"><div class="cenas">15-52 €</div><a>PIRKT BIĻETI</a></div>'}={})=>
 `<div class="row-wrapper"><div class="day">18</div><span class="day_small">${day}</span><div class="laiks">\n ${time}\n </div><a class="url" href="${href}">\n <h3 class="title">${title}</h3><p class="director">Režisors Alvis Hermanis</p><p class="address">${address}</p></a>${tickets}</div>`;
const SOLD='<div class="pirkt"><div class="cenas"><p class="izpardots">Izpārdots</p></div></div>';
const mct=({day='2. janvārī / Sestdiena',time='11:00',slug='princesu-olimpiskas-speles',title='Princešu olimpiskās spēles',status='',buy='<a href="https://store.bilesuserviss.lv/public/?concert=1">Pirkt</a>'}={})=>
 `<div class="repertoir-item repertoire-item-day- 2 clearfix"><div class="repertoir-item-title"><a href="/lv/izrades/${slug}">\n<span class="hightlights"></span>\n${title}</a></div><div class="hidden repertoir-item-date ">\n${day}\n</div>`
 +`<span class="repertoir-item-full-time myriad-semibold">${time}</span><span class="repertoir-item-category">Mazā zāle</span><span class="repertoir-item-full-price"></span><span class="repertoir-item-status">${status}</span><div class="repertoir-item-buy">${buy}</div></div>`;
const lelles=({at='2027-01-03 11:00:00',slug='latviesu-trupa/maza-zale/kiosks',title='Kiosks',info='Mazā zāle 50min',age='4+',price='<div class="price price-head"> 20,00 EUR</div>',shop='<a class="btn">Pirkt biļeti</a>'}={})=>
 `<div class="performance-card lv "><time datetime="${at}"> 11:00</time><h4 class="title"><a href="/lv/izrades/${slug}">${title}</a></h4><div class="info">${info} </div><div class="badges"><div title="Ieteicamais vecums" class="badge badge-secondary">${age}</div></div>${price}<div class="shop">${shop}</div></div>`;
const vef=({kinds='45',entries='404',from='12/27/2026',to=from,date='Sv. 27.12.2026. 14:00',title='ZIEMASSVĒTKU EGLĪTE',slug='eglite',links='',notice=''}={})=>
 `<div class="loop-event" data-event_categories="${kinds}" data-entry_types="${entries}" data-date-from="${from}"data-date-to="${to}"><div class="event-image">${notice&&`<div class="event-tag tag-notice">${notice}</div>`}</div><div class="event-date">${date}</div><div class="event-title"><h2>${title}</h2></div><div class="event-description">Kamerzāle</div>`
 +`<div class="event-links">${links}<a href="https://www.vefkp.lv/pasakumi/${slug}/" class="btn-outline" >Uzzināt vairāk</a></div></div>`;
const koncerts=({date='6. Feb 2027',time='11:00<br />13:00',title='Patiešām maziņiem. Smilšu pasaka',path='/lv/aktualitates/pasakums/smilsu-pasaka/3954/',tag='Koncertu abonements pirmsskolas vecuma bērniem',place='Rīgā, Spīķeru koncertzālē',price='&euro; 15'}={})=>
 `<div class="calendar-list__item"><div class="calendar-teaser-date__time">${time}</div><div class="calendar-teaser-date__fulldate">${date}</div><div class="tag calendar-teaser-data__tag">${tag}</div><h3 class="calendar-teaser-data__title">\n<a href="${path}">\n${title} </a></h3>`
 +`<div class="calendar-teaser-data__place">${place}</div><div class="calendar-teaser-reservation"><div class="calendar-teaser-reservation__price">${price}</div></div></div>`;

test('Dailes: a performance with its hours, price and page; tours and let halls are left out',()=>{
 const [one,...rest]=parseDailes('<h1>Kalendārs</h1>'+dailes()+dailes({hall:'Citi spēles laukumi',label:'Izbraukuma izrāde'})+dailes({title:'NOMAS PASĀKUMS',path:''})
  +dailes({title:'Ziemassvētku koncerts',path:'/lv/izrades/koncerts',start:'2026-12-27T13:00',length:'',stock:'SoldOut'}));
 assert.deepEqual([one.key,one.url,one.title,one.dateFrom,one.timeFrom,one.timeTo,one.venue,one.address],
  ['/lv/izrades/2026-2027/meza-gulbji:2027-02-06','https://dailesteatris.lv/lv/izrades/2026-2027/meza-gulbji','MEŽA GULBJI','2027-02-06','18:00','20:05','Dailes teātris','Dailes teātris, Brīvības iela 75, Rīga']);
 assert.deepEqual([one.category,one.price_status,one.price_text,one.price_min,one.price_max,one.soldOut],['Teātris','paid','16–40 €',16,40,false]);
 assert.equal(rest.length,1);
 assert.deepEqual([rest[0].category,rest[0].timeTo,rest[0].soldOut],['Koncerts',null,true]);
});

test('Opera: the month is in the address, the kind says what it is',()=>{
 const [bird]=parseOpera(opera(),TODAY,OPERA_JAN);
 assert.deepEqual([bird.key,bird.dateFrom,bird.timeFrom,bird.timeTo,bird.category,bird.about,bird.price_status,bird.price_text,bird.soldOut],
  ['/lv/izrade/putnu-opera:2027-01-10','2027-01-10','12:00','13:45','Izrāde','Jānis Lūsēns, Māra Zālīte. Opera visai ģimenei divos cēlienos.','paid',null,false]);
 assert.deepEqual(bird.tags,[FAMILY_TAG]);
 const kinds=parseOpera(opera({title:'Koncerts (jeb Briesmas ikvienam). Kaktusi',kind:'Divi baleta viencēlieni'})+opera({title:'Ceļš',kind:'Kamermūzikas koncerts',time:'15:00'})
  +opera({title:'Ekskursija operā (LV)',kind:'',author:''})+opera({title:'Sarunas. Masku balle',kind:'',author:''})+opera({title:'Mazulis klausās, sajūtas raisās',kind:'',author:'',tickets:'Izpārdots'}),TODAY,OPERA_JAN);
 assert.deepEqual(kinds.map(i=>i.category),['Izrāde','Koncerts','Ekskursija','Lekcija',FAMILY_TAG]);
 assert.deepEqual([kinds[1].timeFrom,kinds[1].timeTo,kinds[4].soldOut],['15:00',null,true]);
 assert.deepEqual(parseOpera(opera(),TODAY,'https://opera.lv/lv/kalendars/'),[],'a page without its month gives no dates');
 assert.deepEqual(monthly('2026-12-25','2027-02-25',(y,m)=>({url:y+'/'+m})),[{month:'2026-12',url:'2026/12'},{month:'2027-01',url:'2027/1'},{month:'2027-02',url:'2027/2'}]);
});

test('Jaunais Rīgas teātris: sold out, price and a performance in another town',()=>{
 const [sold,open,tour]=parseJrt(jrt({day:'27. Dec',title:'KRITIENS AUGŠUP',href:'/izrades/kritiens-augsup/',tickets:SOLD})+jrt()
  +jrt({day:'24. Jan',time:'16:00',href:'https://www.bilesuparadize.lv/lv/event/179740',title:'KRITIENS AUGŠUP',address:'Rēzekne, Pils iela 4, Lielā zāle',tickets:''}),TODAY);
 assert.deepEqual([sold.dateFrom,sold.soldOut],['2026-12-27',true]);
 assert.deepEqual([open.dateFrom,open.timeFrom,open.price_text,open.venue,open.address,open.municipality],
  ['2027-02-18','18:00','15–52 €','Jaunais Rīgas teātris','Jaunais Rīgas teātris, Lāčplēša iela 25, Rīga','Rīgas valstspilsēta']);
 // The tour links the ticket shop; its text is on the page of the same show.
 assert.deepEqual([tour.key,tour.url,tour.page,tour.venue,tour.municipality,tour.price_status],
  ['/izrades/kritiens-augsup:2027-01-24','https://www.jrt.lv/izrades/kritiens-augsup/',true,'Latgales vēstniecība GORS','Rēzeknes valstspilsēta','unknown']);
 const [alone]=parseJrt(jrt({href:'https://www.bilesuparadize.lv/lv/event/1',title:'VIESIS',address:'Vīne, Burga teātris'}),TODAY);
 assert.deepEqual([alone.key,alone.url,alone.page,alone.municipality,alone.elsewhere],['/viesizrades/viesis:2027-02-18','https://www.jrt.lv/repertuars/',false,null,true]);
});

test('Čehova: hours and statuses',()=>{
 const items=parseMct(mct()+mct({title:'Zvaigžņu bohēma',slug:'zvaigznu-bohema',status:'Izpārdota',buy:''})+mct({title:'Runcis',slug:'runcis',status:'ATCELTS',buy:''}),TODAY);
 assert.deepEqual(items.map(i=>[i.title,i.dateFrom,i.timeFrom,i.price_status,i.soldOut,i.cancelled]),
  [['Princešu olimpiskās spēles','2027-01-02','11:00','paid',false,false],['Zvaigžņu bohēma','2027-01-02','11:00','unknown',true,false],['Runcis','2027-01-02','11:00','unknown',false,true]]);
});

test('Puppet theatre: length, age and the family label',()=>{
 const [kiosks,adults,sold]=parseLelles(lelles()+lelles({title:'Vīrs ar putnu',slug:'virs',age:'16+',price:'<div class="price price-head"> 12,50 - 25,00 EUR</div>'})+lelles({price:'',shop:'<div class="info-izpardots">Izpārdots</div>'}));
 assert.deepEqual([kiosks.dateFrom,kiosks.timeFrom,kiosks.timeTo,kiosks.price_text,kiosks.price_max,kiosks.about,kiosks.tags],['2027-01-03','11:00','11:50','20 €',null,'Ieteicamais vecums: 4+.',[FAMILY_TAG]]);
 assert.deepEqual([adults.tags,adults.price_text],[[],'12,50–25 €']);
 assert.equal(sold.soldOut,true);
});

test('VEF Kultūras pils: a request a month, notices and kinds',()=>{
 const asked=vefRequests(TODAY,TO,'<script>var php_vars = {"home":"https://www.vefkp.lv","ajax_url":"x","nonce":"cb2dce9523","error_msg":"{}"}</script>');
 assert.deepEqual(asked.map(r=>[r.month,r.init.method,r.init.body]),[['2026-12','POST','action=event_days&nonce=cb2dce9523&date=12%2F1%2F2026'],['2027-01','POST','action=event_days&nonce=cb2dce9523&date=1%2F1%2F2027'],
  ['2027-02','POST','action=event_days&nonce=cb2dce9523&date=2%2F1%2F2027'],['2027-03','POST','action=event_days&nonce=cb2dce9523&date=3%2F1%2F2027']]);
 assert.deepEqual(vefRequests(TODAY,TO,'<html></html>'),[],'without a nonce there is no request');
 const noticed=['ATCELTS','IZPĀRDOTS','IELŪGUMI IR BEIGUŠIES','PĀRCELTS','NOMAINĪTA UZ IZRĀDI “MEISTARS”',''].map(notice=>parseVef(vef({notice}))[0]);
 assert.deepEqual(noticed.map(i=>[i.cancelled,i.soldOut]),[[true,false],[false,true],[false,true],[true,false],[true,false],[false,false]]);
 const html=vef()+vef({kinds:'41',entries:'405',from:'12/01/2026',to:'01/24/2027',date:'Ot. 01.12.2026. 10:00',title:'IZSTĀDE | ROKRAKSTS',slug:'rokraksts'})+vef({kinds:'45,44',title:'Vecgada koncerts',slug:'koncerts'})
  +vef({kinds:'45;261',entries:'22',title:'Īkstīte',slug:'ikstite'})+vef({kinds:'999',title:'Tikšanās',slug:'tiksanas'})+vef({title:'IZRĀDE – PĀRCELTS',slug:'parcelts'});
 const items=parseVef(JSON.stringify({calendar:'<div></div>',archive:html,days:[]}));
 assert.deepEqual(parseVef(html),items,'the pages of the kinds have the same cards');
 assert.deepEqual(items.map(i=>i.category),['Izrāde','Izstāde','Koncerts','Izrāde',null,'Izrāde']);
 assert.deepEqual([items[0].dateFrom,items[0].timeFrom,items[0].price_status],['2026-12-27','14:00','paid']);
 // An exhibition is one event for its whole run, without the hours of its opening.
 assert.deepEqual([items[1].key,items[1].dateFrom,items[1].dateTo,items[1].timeFrom,items[1].price_status],['/pasakumi/rokraksts','2026-12-01','2027-01-24',null,'free']);
 assert.deepEqual([items[3].tags,items[3].price_text,items[5].cancelled],[[FAMILY_TAG],'Ar ielūgumiem',true]);
 assert.deepEqual(parseVef('{"archive":'),[],'a broken answer is an empty list, which the import treats as a failure');
});

test('Latvijas Koncerti: two concerts a day, season tickets once, places in the nominative',()=>{
 const items=parseKoncerti(koncerts()+koncerts({title:'Smilšu pasaka',path:'/lv/aktualitates/pasakums/abonements/3940/',price:''})
  +koncerts({date:'30. Dec',time:'19:00',title:'Ziemassvētku oratorija',path:'/lv/x/1/',tag:'',place:'Rīgā, LU Lielajā aulā',price:'&euro; 20 – 40'})
  +koncerts({date:'10. Jūl 2027',time:'21:00',title:'Gadalaiki',path:'/lv/x/2/',tag:'',place:'Rundālē, Rundāles pils dārzā',price:'&euro; 30 – 80'}),TODAY);
 assert.deepEqual(items.map(i=>[i.title,i.dateFrom,i.timeFrom,i.price_text]),[['Patiešām maziņiem. Smilšu pasaka','2027-02-06','11:00','15 €'],['Patiešām maziņiem. Smilšu pasaka','2027-02-06','13:00','15 €'],
  ['Ziemassvētku oratorija','2026-12-30','19:00','20–40 €'],['Gadalaiki','2027-07-10','21:00','30–80 €']]);
 assert.deepEqual(items.map(i=>i.address),['Spīķeru koncertzāle, Ģenerāļa Radziņa krastmala 3, Rīga','Spīķeru koncertzāle, Ģenerāļa Radziņa krastmala 3, Rīga','LU Lielā aula, Raiņa bulvāris 19, Rīga','Rundāles pils dārzs, Rundāle']);
 assert.deepEqual([items[0].tags,items[2].tags,items[3].municipality],[[FAMILY_TAG],[],'Bauskas novads']);
});

test('a town that is not on the list gets no municipality',()=>{
 assert.deepEqual(placeAt('Rēzeknē','Latgales vēstniecība GORS'),{venue:'Latgales vēstniecība GORS',address:'Latgales vēstniecība GORS, Pils iela 4, Rēzekne',municipality:'Rēzeknes valstspilsēta',elsewhere:false});
 assert.deepEqual(placeAt('Berlīne','Schaubühne'),{venue:'Schaubühne',address:'Schaubühne, Berlīne',municipality:null,elsewhere:true});
 assert.deepEqual(placeAt(undefined,''),{venue:null,address:null,municipality:null,elsewhere:true});
});

test('hours and prices',()=>{
 assert.deepEqual([endTime('13:00','2h 45min'),endTime('18:30','1h'),endTime('11:00','50min'),endTime('22:30','2h'),endTime('19:00','')],['15:45','19:30','11:50',null,null]);
 assert.deepEqual([priceRange('no 12,00 - 25,00 EUR').price_text,priceRange('€ 15').price_text,priceRange('').price_status],['12–25 €','15 €','unknown']);
});

const item=(o={})=>({key:'/a:'+(o.dateFrom||'2027-01-10'),url:'https://x.lv/a',title:'Putnu opera',dateFrom:'2027-01-10',dateTo:o.dateFrom||'2027-01-10',timeFrom:'12:00',timeTo:null,category:'Izrāde',tags:[],about:'',page:true,
 price_status:'paid',price_text:null,price_min:null,price_max:null,soldOut:false,cancelled:false,municipality:null,venue:'Opera',address:'Opera, Aspazijas bulvāris 3, Rīga',...o});

test('performances of one day are one event while the site can tell when it is over',()=>{
 // Known ends: 11:00 and 14:00, over at 15:20.
 const [both]=showDays([item({timeFrom:'14:00',timeTo:'15:20',price_min:20,price_max:30}),item({timeFrom:'11:00',timeTo:'12:20',price_min:15})]);
 assert.deepEqual([both.key,both.timeFrom,both.timeTo,both.timeText,both.price_text],['/a:2027-01-10','11:00','15:20','Laiki: 11:00, 14:00','15–30 €']);
 // Unknown ends within three hours: still one event.
 assert.deepEqual(showDays([item({timeFrom:'11:00'}),item({timeFrom:'13:00'})]).map(i=>[i.key,i.timeFrom,i.timeTo,i.times]),[['/a:2027-01-10','11:00',null,['11:00','13:00']]]);
 // Unknown ends further apart: the evening one would be hidden as over, so each stands alone.
 assert.deepEqual(showDays([item({timeFrom:'13:00'}),item({timeFrom:'18:00'})]).map(i=>[i.key,i.timeFrom,i.timeText]),[['/a:2027-01-10T13:00','13:00',null],['/a:2027-01-10T18:00','18:00',null]]);
 // The key does not change when one of them sells out.
 assert.deepEqual(showDays([item({timeFrom:'13:00',soldOut:true}),item({timeFrom:'18:00'})]).map(i=>[i.key,i.soldOut]),[['/a:2027-01-10T13:00',true],['/a:2027-01-10T18:00',false]]);
 const [left]=showDays([item({timeFrom:'11:00',soldOut:true}),item({timeFrom:'13:00'})]);
 assert.deepEqual([left.key,left.timeFrom,left.times,left.soldOut],['/a:2027-01-10','13:00',['13:00'],false]);
 assert.equal(showDays([item({timeFrom:'11:00',soldOut:true}),item({timeFrom:'13:00',soldOut:true})])[0].soldOut,true);
 // The same title in another house is another event.
 assert.equal(showDays([item(),item({key:'/b:2027-01-10',venue:'VEF Kultūras pils'})]).length,2);
});

test('the hours stand at the start of the summary and come off again',()=>{
 const i=item({times:['11:00','13:00','15:00']});
 assert.equal(withHours(i,'Stāsts.'),'Sākums 11:00, 13:00 un 15:00. Stāsts.');
 assert.equal(withoutHours('Sākums 11:00, 13:00 un 15:00. Stāsts.'),'Stāsts.');
 assert.equal(withoutHours('Sākums ir labs. Stāsts.'),'Sākums ir labs. Stāsts.');
 assert.equal(withHours(item({times:['11:00']}),null),null);
});

const DOMAIN='x.lv';
const stored=(i,o={})=>({id:o.id||i.key,import_key:DOMAIN+':'+i.key,status:'published',title:i.title,description:withHours(i,'Teksts.'),date_from:i.dateFrom,date_to:i.dateTo,time_from:i.timeFrom+':00',time_to:i.timeTo?i.timeTo+':00':null,
 time_text_raw:i.timeText??null,primary_category:i.category,primary_category_raw:i.category,price_status:i.price_status,price_text:i.price_text,quality_flags:[],event_locations:{venue_name:i.venue,address_raw:i.address,verified_at:null},...o});
const plan=(items,rows)=>planRun(items,rows,{domain:DOMAIN,today:TODAY,windowTo:TO});

test('a second run with the same list writes nothing',()=>{
 const items=[item(),item({dateFrom:'2027-02-07',timeFrom:'12:00'}),item({dateFrom:'2027-02-07',timeFrom:'14:00'})];
 const first=plan(items,[]);
 assert.deepEqual([first.create.length,first.listed],[2,2]);
 const again=plan(items,first.create.map(i=>stored(i)));
 assert.deepEqual([again.create.length,again.update.length,again.unchanged.length,again.gone.length],[0,0,2,0]);
});

test('what counts as a change',()=>{
 const [i]=showDays([item()]),row=stored(i);
 assert.equal(differs(i,row),false);
 assert.equal(differs(i,{...row,title:'PUTNU OPERA'}),false,'the spelling of the title is not a change');
 assert.equal(differs(i,{...row,title:'Karmena'}),true);
 assert.equal(differs(i,{...row,time_from:'13:00:00'}),true);
 assert.equal(differs({...i,price_status:'unknown',price_text:null},{...row,price_status:'paid',price_text:'5 €'}),false,'a list without a price leaves the saved one');
 assert.equal(differs({...i,price_text:'6 €'},{...row,price_text:'5 €'}),true);
 assert.equal(differs(i,{...row,event_locations:{...row.event_locations,venue_name:'Cita vieta'}}),true);
 assert.equal(differs(i,{...row,event_locations:{...row.event_locations,venue_name:'Cita vieta',verified_at:'2026-12-25'}}),false,'a verified place is never changed');
 assert.equal(differs(i,{...row,event_locations:null}),true,'a run that stopped half-way is finished by the next one');
});

test('sold out, back, cancelled, gone and left to the admin',()=>{
 const days=['2027-01-10','2027-01-11','2027-01-12','2027-01-13','2027-01-14','2027-01-15','2027-01-16'].map(dateFrom=>showDays([item({dateFrom})])[0]);
 const rows=[stored(days[0]),stored(days[1],{status:'archived',quality_flags:['sold_out']}),stored(days[2]),stored(days[3]),stored(days[4],{status:'archived'}),stored(days[5])];
 const p=plan([item({dateFrom:'2027-01-10',soldOut:true}),item({dateFrom:'2027-01-11'}),item({dateFrom:'2027-01-12',cancelled:true}),item({dateFrom:'2027-01-14'}),item({dateFrom:'2027-01-15'}),
  item({dateFrom:'2027-01-16',soldOut:true}),item({dateFrom:'2027-05-01'})],rows);
 assert.deepEqual(p.soldOut.map(s=>s.date_from),['2027-01-10']);
 assert.deepEqual(p.restore.map(i=>i.dateFrom),['2027-01-11']);
 assert.deepEqual(p.cancelled.map(s=>s.date_from),['2027-01-12']);
 assert.deepEqual(p.gone.map(s=>s.date_from),['2027-01-13']);
 assert.deepEqual(p.kept.map(i=>i.dateFrom),['2027-01-14'],'archived by an admin');
 assert.deepEqual([p.unchanged.length,p.create.length,p.listed],[1,0,6],'a sold-out one is not added, one after the window neither');
});

test('a list with most events missing changes nothing, and today is never missing',()=>{
 const rows=Array.from({length:12},(_,n)=>stored(showDays([item({dateFrom:'2027-01-'+String(n+10)})])[0]));
 const p=plan([item({dateFrom:'2027-01-10'})],rows);
 assert.deepEqual([p.gone.length,p.goneUntrusted],[0,11]);
 const now=plan([item({dateFrom:'2027-01-10'})],[stored(showDays([item({dateFrom:TODAY})])[0]),rows[0]]);
 assert.deepEqual([now.gone.length,now.goneUntrusted],[0,0]);
});

test('an empty page of a month that has events is a broken page',()=>{
 const rows=[stored(showDays([item()])[0]),stored(showDays([item({dateFrom:'2027-02-10'})])[0],{status:'archived'})];
 assert.equal(brokenMonth(['2027-01'],rows,TODAY),'2027-01');
 assert.equal(brokenMonth(['2027-02','2027-03'],rows,TODAY),null,'nothing shown in those months');
 assert.equal(brokenMonth([],rows,TODAY),null);
});

test('the same performance from another source',()=>{
 const [i]=showDays([item({title:'STEREOPHONIC',dateFrom:'2027-01-29',timeFrom:'18:30',venue:'Dailes teātris',address:'Dailes teātris, Brīvības iela 75, Rīga'})]);
 const other=(title,o={})=>({title,date_from:'2027-01-29',time_from:'18:30:00',venue_name:'Dailes teātris',...o});
 assert.ok(twinOf(i,[other('Izrāde “Stereophonic”')]));
 assert.equal(twinOf(i,[other('Theatre Night at Dailes Theatre: Premiere of “STEREOPHONIC”',{time_from:'17:30:00'})]),null,'an evening around the premiere is its own event');
 assert.equal(twinOf(i,[other('Stereophonic',{venue_name:'VEF Kultūras pils'})]),null);
 assert.equal(twinOf(i,[other('Stereophonic',{time_from:'12:00:00'})]),null);
 assert.equal(twinOf(i,[other('Stereophonic',{date_from:'2027-01-30'})]),null);
 const [two]=showDays([item({timeFrom:'11:00'}),item({timeFrom:'13:00'})]);
 assert.ok(twinOf(two,[{title:'Putnu opera',date_from:'2027-01-10',time_from:'13:00:00',venue_name:null}]),'any of its hours');
});

test('titles in capitals take the spelling of the page',()=>{
 const page='<p>Andrē un Dorina sapņo par Jūdu Iskariotu.</p><p>Pusnakts šovs ar viesiem, Liepājas teātra izrāde “Neglītenis”.</p>';
 assert.equal(spelledTitle('PUSNAKTS ŠOVS AR JŪDU',page),'Pusnakts šovs ar Jūdu');
 assert.equal(spelledTitle('LIEPĀJAS TEĀTRA IZRĀDE "NEGLĪTENIS"',page),'Liepājas teātra izrāde "Neglītenis"');
 assert.equal(spelledTitle('NEZINĀMS NOSAUKUMS',page),'NEZINĀMS NOSAUKUMS','a word the page does not spell leaves the title');
 assert.equal(spelledTitle('Vecgada koncerts',page),'Vecgada koncerts');
 assert.equal(showOf('x.lv:/lv/izrade/karmena:2027-01-08T19:00','x.lv'),'/lv/izrade/karmena');
 assert.equal(showOf('x.lv:/pasakumi/rokraksts','x.lv'),'/pasakumi/rokraksts');
});

test('summaries: whole sentences without quotations, credits and contacts',()=>{
 const text='Pirmais teikums par izrādi ir pietiekami garš, lai to lasītu. Otrais teikums stāsta, kas notiek ar varoņiem mežā.';
 const page=`<h1 class="main-title">X</h1><p>“${'Garš citāts no grāmatas, pēc kuras tapusi izrāde. '.repeat(2)}”</p><p>Autors, "Avīze" 16.12.2025.</p><p>PAR IZRĀDI</p><p>${text}</p><p>Biļetes pa tālruni 67000000.</p>`
  +'<ul class="restriction"><li><span class="icon"></span> Stroboskops</li><li>Iesakām no 10 gadu vecuma</li></ul><div class="readmore"></div>';
 assert.equal(describeDailes(page),text+' Iesakām no 10 gadu vecuma.');
 assert.equal(describeDailes(page,120),'Pirmais teikums par izrādi ir pietiekami garš, lai to lasītu. Iesakām no 10 gadu vecuma.');
 assert.ok(describeDailes('<h1 class="main-title">X</h1><p>'+'vārds '.repeat(90)+'</p>').endsWith('vārds…'));
 assert.equal(describeOpera('<meta property="og:description" content="Stāsts par Drakulu.\n\nPirmizrāde 2021. gadā." />'),'Stāsts par Drakulu.');
 assert.equal(describeOpera('<meta property="og:description" content="Latvijas Nacionālās Operas un baleta oficiālā mājas lapa" />'),'');
 assert.equal(aboutShow(STAGE_SITES.lelles,{about:'Ieteicamais vecums: 4+.'},'<h2>Par izrādi</h2><p>Stāsts par kiosku.</p></section>'),'Ieteicamais vecums: 4+. Stāsts par kiosku.');
 assert.equal(aboutShow(STAGE_SITES.opera,{about:''},null),null);
});

// The seven of the second round, as they stood on 25.12.2026.
const valmiera=({day='27. decembris',m=12,y=2026,id='180013',time='17:00',path='/izrade/medeja/',title='MĒDEJA',badge='<div class="single-badge hall-badge">KURTUVE, Rīgas iela 25a</div>',length='1h 45min.',note='',price='Biļetes: EUR 32'}={},...more)=>
 `<h4 class="section-title font-bold before-fade-in">Svētdiena, ${day}</h4><div class="section-events">`+[{},...more].map(o=>{const v={id,time,path,title,badge,length,note,price,...o};return `<div data-hall-condition="visible"
 data-external-id="${v.id}" data-month="${m}" data-year="${y}" class="single-event"><div class="event-time">${v.time}</div><a href="https://valmierasteatris.lv${v.path}"><img></a>`
 +`<div class="event-main"><a href="https://valmierasteatris.lv${v.path}" class="event-title d-block">${v.title}</a>${v.badge}<div class="event-duration">${v.length}</div>${v.note&&`<span class="info-field-text">${v.note}</span>`}</div>`
 +`<div class="single-event-row">${v.price}</div><div class="single-event-row single-event-row-warning d-none">Atlikušas mazāk par 10!</div><span class="sold-out-button d-none">Izpārdots</span></div>`;}).join('')+'</div>';
test('Valmiera: halls, sold out from the numbers of tickets left, tours and guests',()=>{
 const tour='<div class="single-badge type-badge">Izbraukuma izrāde</div>';
 const list=parseValmiera(valmiera({},{id:'179817',path:'/izrade/telma-un-luize/',title:'TELMA UN LUĪZE',badge:'<div class="single-badge hall-badge">Lielā zāle</div>',length:'1 h 15',price:'Biļetes: EUR 25/ 30/ 35, bērnam, skol., -50%'})
  +valmiera({day:'1. februāris',m:2,y:2027,id:'1',badge:tour,note:'VIESIZRĀDE DAILES TEĀTRĪ'},{id:'2',note:'VIESIZRĀDE LATGALES VĒSTNIECĪBĀ GORS'},{id:'3',note:'VIESIZRĀDE LKA teātra mājā ZIRGU PASTS'},{id:'4',note:'VIESIZRĀDE TALLINĀ'},
   {id:'5',badge:'',note:'LIEPĀJAS TEĀTRA VIESIZRĀDE'},{id:'6',badge:'',note:'',title:'Teātra gada balva 2026 KAZA KOŽ ZIRGAM PAPĒDĪ'}),TODAY,'',{'180013':26,'179817':0});
 assert.deepEqual(list.slice(0,2).map(i=>[i.key,i.dateFrom,i.timeFrom,i.timeTo,i.address,i.municipality,i.price_text,i.soldOut]),[
  ['/izrade/medeja:2026-12-27','2026-12-27','17:00','18:45','Valmieras teātra “Kurtuve”, Rīgas iela 25A, Valmiera','Valmieras novads','32 €',false],
  ['/izrade/telma-un-luize:2026-12-27','2026-12-27','17:00','18:15','Valmieras teātris, Lāčplēša iela 4, Valmiera','Valmieras novads','25–35 €',true]]);
 assert.deepEqual(list.slice(2).map(i=>[i.address,i.municipality,i.elsewhere||false]),[['Dailes teātris, Brīvības iela 75, Rīga','Rīgas valstspilsēta',false],['Latgales vēstniecība GORS, Pils iela 4, Rēzekne','Rēzeknes valstspilsēta',false],
  ['LKA teātra māja “Zirgu pasts”, Dzirnavu iela 46, Rīga','Rīgas valstspilsēta',false],['VIESIZRĀDE TALLINĀ',null,true],['Valmieras teātris, Lāčplēša iela 4, Valmiera','Valmieras novads',false],['Valmieras teātris, Lāčplēša iela 4, Valmiera','Valmieras novads',false]]);
 assert.deepEqual([list[7].title,list[7].about],['KAZA KOŽ ZIRGAM PAPĒDĪ','Teātra gada balva 2026.']);
 assert.deepEqual(valmieraRequests(TODAY,TO,'{"180013":26}'),[{url:'https://valmierasteatris.lv/kalendars/',extra:{180013:26}}]);
 assert.deepEqual([valmieraRequests(TODAY,TO,'<html>'),valmieraRequests(TODAY,TO,'{}')],[[],[]],'without the numbers nothing is known of sold-out shows, so the list is not read');
});

test('a guest theatre in the list of Dailes is the same show as in its own',()=>{
 const [guest]=parseDailes(dailes({title:'VALMIERAS DRĀMAS TEĀTRA IZRĀDE &quot;LAIPOTĀJI&quot;',path:'/lv/izrades/viesi/laipotaji',start:'2027-02-01T19:00'}));
 assert.deepEqual([guest.title,guest.about],['LAIPOTĀJI','Valmieras drāmas teātra viesizrāde.']);
 const [own]=showDays(parseValmiera(valmiera({day:'1. februāris',m:2,y:2027,time:'19:00',title:'LAIPOTĀJI',note:'VIESIZRĀDE DAILES TEĀTRĪ'}),TODAY,'',{}));
 assert.ok(twinOf(own,[{title:'Laipotāji',date_from:'2027-02-01',date_to:'2027-02-01',time_from:'19:00:00',venue_name:'Dailes teātris'}]));
 assert.ok(twinOf(own,[{title:'Laipotāji',date_from:'2027-02-01',date_to:'2027-02-01',time_from:'13:00:00',time_text_raw:'Laiki: 13:00, 19:00',venue_name:'Dailes teātris'}]),'one of the hours of the day');
 assert.equal(twinOf(own,[{title:'Laipotāji',date_from:'2027-02-01',date_to:'2027-02-01',time_from:'13:00:00',time_text_raw:null,venue_name:'Dailes teātris'}]),null);
});

const gertrude=({href='/lv/events/view/1391',d='30/12/2026',time='19:00',title='ieelpa: izelpa',about='Vizuālā teātra izrāde',place='Ģertrūdes iela 101a',price='20.00',button='Pirkt biļeti'}={})=>
 `<div class="row mt-4 mb-4 events-row row "><a href="${href}" class="stretched-link"></a><span>trešdiena</span><span class="hide-desktop pr-2">${time}</span><span>${d}</span><!-- <span>23:59</span> --><h3 class="font-23 mb-2">${title}</h3><div class="visible-description-div"><p>${about}</p></div>`
 +`<div class="col-12 event-last-row"><div><a href="${href}" class="stretched-link"></a>\n${place}<br>Biļetes cena: <span class="font-weight-bold">${price} €</span></div><a class="events-buy-button" href="${href}">${button}</a></div></div>`;
test('Ģertrūdes ielas teātris: own pages, the ticket shop and the age in the title',()=>{
 const [one,child,moved,gift]=parseGertrude(gertrude()+gertrude({href:'https://www.bilesuparadize.lv/lv/event/182671',d:'31/01/2027',time:'11:00',title:'SIRDSLIETAS (3+)',about:'Izrāde par draudzēšanos',price:'15.00',button:'Vairāk'})
  +gertrude({href:'/lv/events/view/1400',d:'06/02/2027',title:'Monstera Deliciosa',about:'Pārcelta no 14.11.2026. Iepriekš iegādātās biļetes ir derīgas.'})+'<div class="row mt-5 events-row mb-0"><span>Dāvanu karte</span></div>');
 assert.deepEqual([one.key,one.url,one.dateFrom,one.timeFrom,one.price_text,one.address,one.page],['/lv/events/view/1391:2026-12-30','https://git.lv/lv/events/view/1391','2026-12-30','19:00','20 €','Ģertrūdes ielas teātris, Ģertrūdes iela 101A, Rīga',true]);
 assert.deepEqual([child.key,child.url,child.title,child.about,child.tags,child.page],['/izrades/sirdslietas:2027-01-31','https://git.lv/lv/events/program','Sirdslietas','Ieteicamais vecums: 3+.',[FAMILY_TAG],false]);
 assert.deepEqual([moved.dateFrom,moved.cancelled],['2027-02-06',false],'moved to this day, not from it');
 assert.equal(gift,undefined);
});

const dirty=({day='24. Jan',time='12:00',slug='ka-saule-gadijas',title='Kā saule gadījās',length='1h',badges='<li class="kids">Izrāde bērniem</li>',price='18 Eur/ 54 Eur',button='Pirkt biļeti'}={})=>
 `<div class="seanss seanss-full d-lg-none"><time><strong>${day}</strong></time><time>${time}</time><a class="title" href="/lv/izrazu-saraksts/izrades/${slug}">${title}</a></div>`
 +`<div class="d-none seanss seanss-full d-lg-flex"><div><time><strong>${day}</strong></time><div class="text-muted weekday">Svētdiena</div></div><div><time>${time}</time></div><a class="title" href="/lv/izrazu-saraksts/izrades/${slug}">${title}</a><div class="seanss-length"> ${length} </div>`
 +`<ul class="badges">${badges}</ul><div class="price mt-0 mb-0"><svg></svg><span>${price}</span></div><a class="btn btn-primary">${button}</a></div>`;
test('Dirty Deal Teatro: each performance once, badges and lengths',()=>{
 const list=parseDirty(dirty({badges:'<li class="kids">Izrāde bērniem</li><li class="age">6+</li>'})+dirty({day:'18. Jan',time:'19:00',slug:'nevariba',title:'Pieņemt savu nevarību',length:'1 h 15',badges:'<li class=" inform ">PĒDĒJO REIZI</li>',button:'Izpārdots'}),TODAY);
 assert.deepEqual(list.map(i=>[i.dateFrom,i.timeFrom,i.timeTo,i.price_text,i.tags,i.about,i.soldOut]),[
  ['2027-01-24','12:00','13:00','18–54 €',[FAMILY_TAG],'Ieteicamais vecums: 6+.',false],['2027-01-18','19:00','20:15','18–54 €',[],'',true]]);
});

const hanza=({title='Son Lux. Koncerts Hanzas peronā',doors='19:00',price='Biļetes cena: no 25 EUR',slug='son-lux-koncerts-hanzas-perona',at='2027-3-12',kinds='jaunakie-lv koncerts-lv marts-2'}={})=>
 `<div class="qcc-day-event" title="${title}" entrance="Ieeja no:${doors}" price="Cena:${price}" link="https://hanzasperons.lv/event/${slug}/" data-timestamp="${at}" date-year="2027" category="${kinds}"><h2>${title}</h2></div>`;
test('Hanzas perons: private events are left out, the hour is that of the doors',()=>{
 const list=parseHanza(hanza()+hanza()+hanza({title:'Slēgts pasākums',slug:'slegts-pasakums-2027-06-30',kinds:'2027 korporativs-pasakums-lv slegts-pasakums-lv',at:'2027-6-30',doors:'',price:''})
  +hanza({title:'Riga Contemporary Art Fair',doors:'11.00',price:'Bez maksas ar iepriekšēju reģistrāciju',slug:'art-fair',at:'2027-7-3',kinds:'2027 festivals izstade-lv'}));
 assert.deepEqual(list.map(i=>[i.key,i.title,i.timeFrom,i.category,i.price_status,i.price_text]),[['/event/son-lux-koncerts-hanzas-perona:2027-03-12','Son Lux','19:00','Koncerts','paid','no 25 €'],['/event/art-fair:2027-07-03','Riga Contemporary Art Fair','11:00','Izstāde','free','Bezmaksas']]);
 assert.match(list[0].about,/durvis/);
 assert.equal(showDays(list)[0].price_text,'no 25 €','one performance keeps its words');
});

test('Dzintari: Latvian records only, no season tickets, no invented ends',()=>{
 const e=(o={})=>({title:'Brīvdienu mūzika. Aktieri &#8211; kursabiedri',url:'https://dzintarukoncertzale.lv/event/kursabiedri/',start_date:'2027-01-17 14:00:00',end_date:'2027-01-17 23:00:00',all_day:false,status:'publish',cost:'',website:'https://www.bilesuparadize.lv/lv/event/181242',
  categories:[{name:'Brīvdienu mūzika'},{name:'LV'}],description:'<p>Jānis Ozols, koncerta vadītājs</p>\n<p>Koncertā skan dziesmas no teātra izrādēm, ko klausītāji pazīst jau sen.</p>\n<p>Koncerta ilgums: 1 stunda.</p>',...o});
 const body=(events,next)=>JSON.stringify({events,total:events.length,...(next?{next_rest_url:next}:{})});
 const list=parseDzintari(body([e(),e({title:'Holiday Music',categories:[{name:'ENG'}]}),e({title:'Brīvdienu mūzika 2027. ABONEMENTS'}),
  e({title:'Svešinieks',url:'https://dzintarukoncertzale.lv/event/svesinieks-2/',categories:[{name:'LV'}],description:'<p>Šamila Hamatova monoizrāde «Svešinieks»</p>'})]));
 assert.deepEqual(list.map(i=>[i.key,i.title,i.timeFrom,i.timeTo,i.category,i.municipality,i.price_status,i.page]),[
  ['/event/kursabiedri:2027-01-17','Brīvdienu mūzika. Aktieri – kursabiedri','14:00',null,'Koncerts','Jūrmalas valstspilsēta','paid',false],['/event/svesinieks-2:2027-01-17','Svešinieks','14:00',null,'Izrāde','Jūrmalas valstspilsēta','paid',false]]);
 assert.equal(list[0].about,'Koncertā skan dziesmas no teātra izrādēm, ko klausītāji pazīst jau sen.');
 assert.equal(aboutShow(STAGE_SITES.dzintari,list[0],null),list[0].about,'its page is not read');
 assert.deepEqual([parseDzintari('<html>'),tribeNext('<html>'),tribeNext(body([])),tribeNext(body([],'https://dzintarukoncertzale.lv/p2'))],[[],null,null,'https://dzintarukoncertzale.lv/p2']);
});

test('Rīgas cirks: two performances a day, the key does not depend on the section of the page',()=>{
 const c=(time,section='biletes')=>`<!--single instance START --><div data-id="2" data-from="2027-01-02" data-to="2027-01-02"><span class='big-date'>2. </span>Janvāris 2027.<span class='time'>${time}</span><h2><a href="https://cirks.lv/${section}/ziemassvetku-dzires-cirka/" class="x">Ziemassvētku dzīres cirkā</a></h2>`
  +`<p>Žonglēšana un maģiskais galdauts – izrādes visai ģimenei.</p><div class="buy-tickets-wrapper d-flex"><a href="https://www.bezrindas.lv/">BIĻETES</a></div></div><!--single instance END -->`;
 const list=showDays(parseCirks(c('12.00')+c('18.00')));
 assert.deepEqual(list.map(i=>[i.key,i.timeFrom,i.category,i.price_status,i.tags]),[['/izrades/ziemassvetku-dzires-cirka:2027-01-02T12:00','12:00','Cirks','paid',[FAMILY_TAG]],['/izrades/ziemassvetku-dzires-cirka:2027-01-02T18:00','18:00','Cirks','paid',[FAMILY_TAG]]]);
 assert.equal(parseCirks(c('12.00','jaunumi'))[0].key,'/izrades/ziemassvetku-dzires-cirka:2027-01-02');
});

const arena=({cls='col-md-4 col-sm-6 ',slug='rigas-zelli-vs-kalev',when='Sestdiena, 13. marts, 2027',kind='Sports',title='Rīgas Zeļļi vs Bigbank/Kalev (LAT-EST)'}={})=>
 `<article class="${cls}"><div class="canceled">Atcelts</div><div class="moved">Pārcelts</div><a href="https://www.bezrindas.lv/" target="_blank" class="buy-ticket active">Pirkt biļeti</a><a class="event_href" href="https://xiaomi-arena.com/pasakums/${slug}/">`
 +`<div class="info"><div class="date aa">\n${when} &bull; \n<span class="cats">${kind} </span></div><h3 class="entry-title">\n${title} </h3></div></a></article>`;
const arenaPage=(rows,p='Spēle izšķirs vietu tabulā.')=>`<table class="event_details">${rows.map(([a,b])=>`<tr><td>${a}:</td>\n<td>${b}</td></tr>`).join('')}</table><div class="contents"><p>${p}</p></div><div class="footer_details">Rīkotājs: SIA</div>`;
test('Xiaomi Arēna: the class of the card says what is cancelled, the page gives the hours',()=>{
 const [game,off,moved,ballet]=parseArena(arena()+arena({cls:'col-md-4 col-sm-6 atcelts',slug:'a',kind:'Mūzika'})+arena({cls:'col-md-4 parcelts',slug:'b'})+arena({slug:'c',title:'Balets Riekstkodis',kind:'Mūzika Izklaide'}),TODAY);
 assert.deepEqual([game.key,game.dateFrom,game.category,game.cancelled,off.cancelled,moved.cancelled,off.category,ballet.category],['/pasakums/rigas-zelli-vs-kalev:2027-03-13','2027-03-13','Sports',false,true,true,'Koncerts','Izrāde']);
 const full=arenaDetail(game,arenaPage([['Ieeja no','18:00'],['Sākums','19:00'],['Beigas','21:00']]));
 assert.deepEqual([full.timeFrom,full.timeTo,full.category,full.about,full.page],['19:00','21:00','Basketbols','Spēle izšķirs vietu tabulā.',false]);
 assert.equal(arenaDetail(game,arenaPage([['Ieeja no','18:00']])).timeFrom,'18:00');
 assert.equal(arenaDetail({...game,title:'Latvija – Austrija'},arenaPage([['Sākums','19:00'],['Beigas','00:30']],'Hokeja spēle.')).timeTo,null,'past midnight');
 assert.equal(arenaDetail(game,'<html></html>'),null,'a page without its table is not read');
 assert.equal(keysOf(STAGE_SITES.arena),'xiaomi-arena.com/pasakums');
 assert.equal(showOf('xiaomi-arena.com/pasakums:/pasakums/bi-2:2027-03-14','xiaomi-arena.com/pasakums'),'/pasakums/bi-2');
});

test('an event whose page did not answer waits, and is not taken for one that is gone',()=>{
 const a=item(),b={...item({dateFrom:'2027-01-11'}),unread:true},c={...item({dateFrom:'2027-01-12'}),unread:true};
 const p=plan([a,b,c],[stored(showDays([a])[0]),stored(showDays([{...b,timeFrom:'19:00'}])[0])]);
 assert.deepEqual([p.create.length,p.update.length,p.gone.length,p.unread.length,p.unchanged.length],[0,0,0,2,1]);
});

test('a tournament of another source spans its days',()=>{
 const day=d=>showDays([{...item(),title:'Riga Amber Cup 2027',venue:'Xiaomi Arēna',address:null,dateFrom:d,dateTo:d,timeFrom:'10:00',key:'/x:'+d}])[0];
 const cup=[{title:'Riga Amber Cup 2027, sinhronā slidošana',date_from:'2027-01-22',date_to:'2027-01-23',time_from:'15:30:00',venue_name:'Xiaomi Arena'}];
 assert.equal(twinOf(day('2027-01-22'),cup),null,'the first day has its hour');
 assert.ok(twinOf(day('2027-01-23'),cup));
 assert.equal(twinOf(day('2027-01-24'),cup),null);
});

test('GORS: the day of the week gives the year, a guest theatre is the show itself',()=>{
 const card=(path,title,lead,day,month,time,button='Iegādāties biļeti')=>'<div><a href="'+path+'"><picture></picture></a><div class="wrapper"> <a href="'+path+'">'+title+'</a> <div class="field-body">'+lead+'</div>'
  +'<a href="https://www.bilesuparadize.lv/lv/event/1" class="event-ticket-buy">'+button+'</a><a href="'+path+'">Vairāk</a><div class="event-block-date"><span class="event-block-date">'+day+'.</span> <span class="event-block-month">'+month+'</span></div>'
  +'<div class="event-block-time"><span class="event-block-time"> '+time+'</span></div></div></div>';
 const html='<div class="view view-events view-id-events view-display-id-page">'+card('/lv/apburta-princese','APBURTĀ PRINCESE. Sofia Festival Ballet','Klasiskā baleta “Apburtā princese” izrāde.','27','Dec','18:00, svētdiena')
  +card('/lv/kritiens-augsup','KRITIENS AUGŠUP. Jaunā Rīgas teātra viesizrāde','Joahims Meierhofs ir aktieris.','24','Jan','16:00, svētdiena')
  +card('/lv/chanel','CHANEL NR. 1. Teātra izrāde','Izrāde par modi.','23','Apr','19:00, piektdiena','Izpārdots')
  +card('/lv/balle','SNIEGA ROŽU BALLE','Norisināsies Sniega rožu balle.','30','Jan','18:00, sestdiena')
  +card('/lv/balets','GRUZIJAS BALETS','Gruzijas balets viesojas.','05','Dec','18:00, svētdiena')+'<ul><li class="next"><a href="/lv/notikumi?page=2">&gt;</a></li></ul></div>';
 const list=parseGors(html,'2026-12-25');
 assert.deepEqual(list.map(i=>[i.title,i.dateFrom,i.timeFrom,i.category,i.soldOut]),[
  ['Apburtā princese. Sofia Festival Ballet','2026-12-27','18:00','Izrāde',false],['KRITIENS AUGŠUP','2027-01-24','16:00','Teātris',false],['CHANEL NR. 1','2027-04-23','19:00','Teātris',true],
  ['Sniega rožu balle','2027-01-30','18:00','Balle',false],['Gruzijas balets','2027-12-05','18:00','Izrāde',false]]);
 assert.deepEqual([list[1].about,list[2].about],['Jaunā Rīgas teātra viesizrāde. Joahims Meierhofs ir aktieris.','Izrāde par modi.']);
 assert.deepEqual([list[0].venue,list[0].address,list[0].municipality,list[0].price_status],['Latgales vēstniecība GORS','Latgales vēstniecība GORS, Pils iela 4, Rēzekne','Rēzeknes valstspilsēta','paid']);
 assert.ok(twinOf(showDays([list[1]])[0],[{title:'Kritiens augšup',date_from:'2027-01-24',date_to:'2027-01-24',time_from:'16:00:00',venue_name:'Latgales vēstniecība GORS'}]),'the theatre lists its tour itself');
 assert.equal(gorsNext(html),'https://latgalesgors.lv/lv/notikumi?page=2');
 assert.equal(gorsNext('<li class="next"></li>'),null);
});

test('Art museums: houses with their addresses, the fee and the length from the page',()=>{
 const card=(path,house,name,when,title)=>'<div class="col-12 col-md-6 item"><a href="'+path+'" class="image"></a><div class="datetime"><span>'+when[0]+'</span><span class="icon icon-clock"></span><span>'+when[1]+'</span></div>'
  +'<a href="/'+house+'" class="museums">'+name+'</a><h2> <a href="'+path+'">'+title+'</a></h2></div>';
 const lnmm='latvijas-nacionalais-makslas-muzejs',html=card('/'+lnmm+'/pasakumi/notikumi/x-1953',lnmm,'Latvijas Nacionālais mākslas muzejs',['26.12.2026.','12.00'],'Es un māksla I (bērniem):<br/><strong>Ziemas pasaka</strong>')
  +card('/makslas-muzejs-rigas-birza/pasakumi/notikumi/y-1939','makslas-muzejs-rigas-birza','Mākslas muzejs RĪGAS BIRŽA',['03.01.2027.','14.00'],'Buto performance:<br/><strong>Tukšuma pārpilnība</strong>')
  +'<a href="?action=load_events&p=2&museums_id=0" class="load-more-events">Skatīt vairāk</a>';
 const list=parseLnmm(html);
 assert.deepEqual(list.map(i=>[i.key,i.title,i.timeFrom,i.address,i.category,i.tags.length]),[
  ['/'+lnmm+'/pasakumi/notikumi/x-1953:2026-12-26','Es un māksla I (bērniem): Ziemas pasaka','12:00','Latvijas Nacionālais mākslas muzejs, Jaņa Rozentāla laukums 1, Rīga','Radošās darbnīcas',1],
  ['/makslas-muzejs-rigas-birza/pasakumi/notikumi/y-1939:2027-01-03','Buto performance: Tukšuma pārpilnība','14:00','Mākslas muzejs RĪGAS BIRŽA, Doma laukums 6, Rīga','Izrāde',0]]);
 assert.equal(lnmmNext(html),'https://lnmm.gov.lv/pasakumi?action=load_events&p=2&museums_id=0');
 assert.equal(lnmmNext('<p></p>'),null);
 const page=(fee,sign)=>'<p class="intro">Aicinām uz radošu darbošanos.</p><h2>Norises ilgums</h2><div class="content"><div>90 minūtes</div></div><h2>Dalības maksa </h2><div class="content"><div>'+fee+'</div></div><h2>Pieteikšanās</h2><div class="content"><div>'+sign+'</div></div>';
 assert.equal(describeLnmm(page('','Iepriekšēja pieteikšanās nav nepieciešama')),'Aicinām uz radošu darbošanos. Ilgums: 90 minūtes.');
 assert.equal(describeLnmm(page('','Nepieciešama iepriekšēja pieteikšanās')),'Aicinām uz radošu darbošanos. Ilgums: 90 minūtes. Iepriekš jāpiesakās.');
 assert.equal(priceLnmm(page('9,00 EUR pieaugušajiem<br />7,00 EUR bērniem līdz 18 gadu vecumam','')).price_text,'7–9 €');
 assert.deepEqual([page('Ieejas biļete saskaņā ar cenrādi. Gada kartes īpašniekiem bez maksas',''),page('Bez maksas',''),page('','')].map(p=>priceLnmm(p).price_status),['paid','free','unknown']);
});

test('robots.txt pauses: GORS ten seconds, the museums five',()=>{
 assert.deepEqual([STAGE_SITES.gors.delayMs,STAGE_SITES.muzejs.delayMs],[10000,5000]);
});

test('every site has a domain of its own, a list and a parser',()=>{
 const sites=Object.values(STAGE_SITES);
 assert.equal(new Set(sites.map(s=>s.domain)).size,sites.length);
 for(const s of sites){
  assert.ok(s.calendar.includes(s.domain)&&s.municipality&&typeof s.parse==='function'&&(typeof s.describe==='function'||['dzintari','cirks','arena','gors'].some(k=>STAGE_SITES[k]===s)),'its text comes from the page of the show or, for four, from the list');
  const asked=s.requests(TODAY,TO,s===STAGE_SITES.valmiera?'{"1":0}':'php_vars = {"nonce":"a1"}');
  assert.ok(asked.length&&asked.every(r=>r.url.startsWith('https://')&&r.url.includes(s.domain)));
  assert.deepEqual(s.parse('<html></html>',TODAY,'https://opera.lv/lv/kalendars/2027/1/0/list'),[]);
 }
});
