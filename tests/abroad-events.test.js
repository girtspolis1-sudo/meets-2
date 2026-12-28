import test from 'node:test';
import assert from 'node:assert/strict';
import {ABROAD_SITES,birzaiNext,hourInText,kindAbroad,parseBirzai,span} from '../supabase/functions/_shared/abroad-events.js';
import {FAMILY_TAG,STAGE_SITES,planRun,showDays,twinOf} from '../supabase/functions/_shared/stage-events.js';

const TODAY='2026-12-25',TO='2027-03-25';
// Records as the calendars sent them on 25.12.2026, shortened.
const event=(o={})=>({title:'Endla teater: &#8220;Heinapalavik&#8221;',url:'https://paide.ee/sundmus/endla-teater-heinapalavik/',start_date:'2027-01-12 19:00:00',end_date:'2027-01-12 21:30:00',all_day:false,status:'publish',cost:'',description:'',categories:[],
 venue:{venue:'Paide Muusika- ja Teatrimaja',address:'Pärnu tn 18',city:''},...o});
const read=(site,...events)=>ABROAD_SITES[site].parse(JSON.stringify({events}),TODAY,'');

test('The Events Calendar: hours, the town after the street, the kind from the title',()=>{
 const [one]=read('paide',event());
 assert.deepEqual([one.key,one.url,one.title,one.dateFrom,one.timeFrom,one.timeTo,one.venue,one.address,one.category,one.page],['/sundmus/endla-teater-heinapalavik:2027-01-12','https://paide.ee/sundmus/endla-teater-heinapalavik/','Endla teater: “Heinapalavik”',
  '2027-01-12','19:00','21:30','Paide Muusika- ja Teatrimaja','Paide Muusika- ja Teatrimaja, Pärnu tn 18, Paide','Teātris',false]);
 assert.deepEqual([kindAbroad('Rahvusteater Vanemuine: Filmimuusika Gala 2027'),kindAbroad('Aastalõpupidu Paide Muusika- ja Teatrimajas'),kindAbroad('Filmas „Barakuda“'),kindAbroad('Kreeka salongiõhtu'),kindAbroad('Teatro komedija „Teismas“','renginiai')],
  ['Koncerts','Balle','Kino',null,'Teātris']);
 assert.deepEqual(read('johvi',event({venue:{venue:'Jõhvi keskraamatukogu',address:'Rakvere 13a , Ida-Virumaa',city:'Jõhvi'}}))[0].address,'Jõhvi keskraamatukogu, Rakvere 13a, Ida-Virumaa, Jõhvi');
});

test('an event entered as a whole day takes its hour from the text; the day of a calendar may begin at six',()=>{
 const day={start_date:'2027-01-07 06:00:00',end_date:'2027-01-08 05:59:59',all_day:true};
 const [one]=read('lyganuse',event({...day,title:'Kolmekuningapäeva kontsert',description:'<p>7. jaanuaril 2027 kell 19.00 toimub kontsert. Uksed avatakse kell 18.00.</p>'}));
 assert.deepEqual([one.dateFrom,one.dateTo,one.timeFrom,one.timeTo],['2027-01-07','2027-01-07','19:00',null]);
 const [week]=read('kihnu',event({start_date:'2027-01-20 06:00:00',end_date:'2027-01-25 05:59:59',all_day:true,description:'<p>Iga päev kell 11:00-17:00</p>'}));
 assert.deepEqual([week.dateFrom,week.dateTo,week.timeFrom,week.key],['2027-01-20','2027-01-24',null,'/sundmus/endla-teater-heinapalavik']);
 assert.deepEqual([hourInText('algusega kell 18'),hourInText('Sausio 5 d. 18 val. centre'),hourInText('17.12. kell 19.00'),hourInText('Info tulekul!'),hourInText('lell 18.00')],['18:00','18:00','19:00',null,'18:00']);
 assert.deepEqual(span('2026-12-31','2027-01-01','21:00','02:00'),{dateFrom:'2026-12-31',dateTo:'2026-12-31',timeFrom:'21:00',timeTo:null},'a party past midnight is one evening');
 assert.deepEqual(span('2027-01-05','2027-01-05','18:00','18:00').timeTo,null,'an end that repeats the start is not known');
});

test('prices, meetings and calendars that name no house',()=>{
 assert.deepEqual(read('kihnu',event({description:'<p>Piletid: 10€ / 5€ (õpilanõ, pensionär)</p>'}),event({cost:'Tasuta'}),event({description:'<p>Sissepääs on tasuta.</p>'}),event({cost:'40€ – 60€'}),event({description:'<p>Pileti hind: 3 eurot.</p>'})).map(i=>[i.price_status,i.price_text]),
  [['paid','5–10 €'],['free','Bezmaksas'],['free','Bezmaksas'],['paid','40–60 €'],['paid','3 €']]);
 assert.deepEqual(read('lyganuse',event({title:'Lüganuse valla jäätmekava 2027-2031 eelnõu avalik arutelu'}),event({title:'Vallavolikogu istung'})),[]);
 const [film,fair]=read('telsiai',event({title:'Filmas „Tėvas“',venue:[],description:'<p style="text-align: center;">Atsiprašome. Šiuo metu nėra artimiausių seansų.</p>'}),event({title:'Kalėdinis miestelis',venue:[],all_day:true,start_date:'2026-12-26 00:00:00',end_date:'2026-12-27 23:59:59'}));
 assert.deepEqual([film.address,film.about,film.category],['Telšių kultūros centras, Respublikos g. 18, Telšiai','','Kino']);
 assert.deepEqual([fair.address,fair.dateTo],['Telšiai','2026-12-27'],'an event of whole days is not taken for one in the house');
 assert.equal(read('kohtlajarve',event({title:'Aastavahetus Ahtmes. Info tulekul!',venue:[],description:'<p>Info tulekul!</p>'}))[0].title,'Aastavahetus Ahtmes');
 assert.equal(read('paide',event({title:'TÜHISTATUD: Kontsert'}))[0].cancelled,true);
});

test('Biržai: pages, exhibitions without hours, quotation marks',()=>{
 const b=(id,days,place,hours,title)=>`<a class="item_container event_item no_image" href="/gyventojams/renginiu-kalendorius/36/x/event-${id}"><span class="inner_wrapper"><span class="meta_info"><span class="info_item"><span class="icon icon-calendar"></span>${days}</span>
 <span class="info_item pin"><span class="icon icon-pin"></span>${place}</span> <span class="info_item"><span class="icon icon-clock"></span>Nuo<span class="date">${hours[0]}</span>iki<span class="date">${hours[1]}</span></span> </span>
 <span class="title">${title}</span><span class="read_more"><span class="text">Skaityti daugiau</span></span></span></a>`;
 const list=parseBirzai(b(2232,'2026-12-26 - 2026-12-26','Vabalninko kultūros namai',['17:00','18:30'],'Kalėdinis koncertas ,,Kai suskambės varpai“')+b(2110,'2026-10-02 - 2027-03-03','Biržų kultūros centras',['08:00','08:00'],'Tapybos paroda')
  +b(2250,'2026-12-31 - 2027-01-01','Nepriklausomybės aikštė',['23:50','00:00'],'Sutikime 2027-uosius')+b(1,'2027-01-28 - 2027-01-28','Savivaldybė',['09:00','11:00'],'Tarybos posėdis')
  +b(2262,'2027-01-19 - 2027-01-19','Biržų kultūros centras',['18:00','19:57'],'Kino filmas. N-13. 7-12 m. vaikams būtina palyda')+b(2279,'2027-01-30 - 2027-01-30','Vabalninko kultūros namai',['17:00','18:30'],'Vaikų talentų šou'));
 assert.deepEqual(list.map(i=>[i.key,i.dateFrom,i.dateTo,i.timeFrom,i.timeTo,i.category]),[['/event-2232:2026-12-26','2026-12-26','2026-12-26','17:00','18:30','Koncerts'],['/event-2110','2026-10-02','2027-03-03',null,null,'Izstāde'],
  ['/event-2250:2026-12-31','2026-12-31','2026-12-31','23:50',null,null],['/event-2262:2027-01-19','2027-01-19','2027-01-19','18:00','19:57','Kino'],['/event-2279:2027-01-30','2027-01-30','2027-01-30','17:00','18:30',null]]);
 assert.deepEqual([list[0].title,list[0].address],['Kalėdinis koncertas „Kai suskambės varpai“','Vabalninko kultūros namai, Biržų r.']);
 assert.deepEqual(list.slice(3).map(i=>i.tags),[[],[FAMILY_TAG]]);
 const page='<a href="/gyventojams/renginiu-kalendorius/36/eventssearch/p20">2</a><a href="/gyventojams/renginiu-kalendorius/36/eventssearch/p40">3</a>',base=ABROAD_SITES.birzai.calendar;
 assert.deepEqual([birzaiNext(page,base),birzaiNext(page,base+'/p20'),birzaiNext(page,base+'/p40')],[base+'/p20',base+'/p40',null]);
});

test('every calendar abroad has a country, a domain of its own and an answer to an empty page',()=>{
 const sites=Object.entries(ABROAD_SITES),domains=[...sites.map(([,s])=>s.domain),...Object.values(STAGE_SITES).map(s=>s.domain)];
 assert.equal(new Set(domains).size,domains.length);
 for(const [name,s] of sites){
  assert.ok(!Object.hasOwn(STAGE_SITES,name)&&['LT','EE'].includes(s.country)&&!s.municipality);
  assert.ok(s.requests(TODAY,TO).every(r=>r.url.startsWith('https://')&&r.url.includes(s.domain)));
  assert.deepEqual(s.parse('<html></html>',TODAY,''),[]);
 }
 assert.equal(planRun(read('paide',event()),[],{domain:'paide.ee',today:TODAY,windowTo:TO}).create.length,1);
});

test('the same party in two village halls is two events',()=>{
 const [own]=showDays(read('vinni',event({title:'Aastavahetuse pidu Laekvere Rahvamajas',start_date:'2026-12-31 20:00:00',end_date:'2026-12-31 23:30:00',venue:{venue:'Laekvere Rahvamaja',address:'Kesk 12',city:'Laekvere alevik'}})));
 const other={title:'Aastavahetuse pidu',date_from:'2026-12-31',date_to:'2026-12-31',time_from:'21:00:00'};
 assert.equal(twinOf(own,[{...other,venue_name:'Lüganuse Rahvamaja'}]),null);
 assert.ok(twinOf(own,[{...other,title:'Aastavahetuse pidu Laekveres',venue_name:'Laekvere Rahvamaja'}]));
});
