import test from 'node:test';
import assert from 'node:assert/strict';
import {FAMILY_TAG,STAGE_SITES,aboutShow,brokenMonth,describeDailes,describeOpera,differs,endTime,monthly,parseDailes,parseJrt,parseKoncerti,parseLelles,parseMct,
 parseOpera,parseVef,placeAt,planRun,priceRange,showDays,showOf,spelledTitle,twinOf,vefRequests,withHours,withoutHours} from '../supabase/functions/_shared/stage-events.js';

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

test('every site has a domain of its own, a list and a parser',()=>{
 const sites=Object.values(STAGE_SITES);
 assert.equal(new Set(sites.map(s=>s.domain)).size,sites.length);
 for(const s of sites){
  assert.ok(s.calendar.includes(s.domain)&&s.municipality&&typeof s.parse==='function'&&typeof s.describe==='function');
  const asked=s.requests(TODAY,TO,'php_vars = {"nonce":"a1"}');
  assert.ok(asked.length&&asked.every(r=>r.url.startsWith('https://')&&r.url.includes(s.domain)));
  assert.deepEqual(s.parse('<html></html>',TODAY,'https://opera.lv/lv/kalendars/2027/1/0/list'),[]);
 }
});
