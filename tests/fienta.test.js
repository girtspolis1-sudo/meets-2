import test from 'node:test';
import assert from 'node:assert/strict';
import {COUNTRY_RULES,attendanceMode,cancelledTitle,classify,descriptionText,eventTimes,feedCountry,hiddenByImport,importKey,mapCategory,missingEvents,needsWrite,
 normalizeAddress,normalizeTitle,pageIsPastWindow,pageUrl,parsePrice,possibleDuplicate,sampleOf,stripPersonal}
 from '../supabase/functions/_shared/fienta.js';

// Records shaped as the API returned them on 30.11.2026; organiser contacts are made up.
const base=over=>({
 id:216364,title:'THE MUSIC OF STING | Arvils Rihards Bernāts',
 starts_at:'2026-12-17 20:00:00',starts_at_utc:'2026-12-17T18:00:00Z',starts_at_local:'2026-12-17T20:00:00',
 ends_at:'2026-12-17 23:59:59',ends_at_utc:'2026-12-17T21:59:59Z',ends_at_local:'2026-12-17T23:59:59',
 timezone:'Europe/Riga',duration_string:'C. 17. decembris 2026 plkst. 20:00',notes_about_time:'',
 event_status:'scheduled',sale_status:'onSale',sale_starts_at_utc:null,sale_starts_at_local:null,attendance_mode:'offline',
 venue:'M/Darbnīca - M/House of JAZZ',venue_id:'ChIJkddsG_TP7kYRtckeWESUbB4',address:'Aristida Briāna iela 9, 1001 Rīga',
 address_postal_code:'1001',description:'<p>Stinga dziesmas pazīstamas ar spēcīgām melodijām.</p>',
 url:'https://fienta.com/lv/music-of-sting-by-arvils-rihards-bernats-216364',
 buy_tickets_url:'https://fienta.com/lv/music-of-sting-by-arvils-rihards-bernats-216364',
 image_url:'https://fienta.com/cf/img/?width=1070&format=jpeg&gcs=true&file=/org/12477/x.jpg',
 image_small_url:'https://fienta.com/cf/img/?width=690&format=jpeg&gcs=true&file=/org/12477/x.jpg',
 series_id:'music-of-sting-by-arvils-rihards-bernats',organizer_name:'M/House of Jazz',
 organizer_phone:'+37120000000',organizer_email:'info@example.lv',organizer_id:12477,organzer_id:12477,
 categories:['music'],is_public:true,duration_time_string:'3 st. 59 min.',price_from_string:'From 20 EUR',...over});
const OPT={feedId:7,today:'2026-11-30',windowTo:'2027-02-28'};

test('page address',()=>{
 assert.equal(pageUrl(2),'https://fienta.com/api/v1/public/events?country=LV&locale=lv&page=2&per_page=100');
 assert.equal(pageUrl(1,{country:'EE'}),'https://fienta.com/api/v1/public/events?country=EE&locale=lv&page=1&per_page=100');
});

test('country of a feed: from its address, Latvia when unknown',()=>{
 assert.equal(feedCountry('https://fienta.com/api/v1/public/events?country=LT&locale=lv'),'LT');
 assert.equal(feedCountry('https://fienta.com/api/v1/public/events?country=ee&locale=lv'),'EE');
 assert.equal(feedCountry('https://fienta.com/api/v1/public/events?country=LV&locale=lv'),'LV');
 assert.equal(feedCountry('https://fienta.com/api/v1/public/events?country=FI'),'LV');
 assert.equal(feedCountry('not a url'),'LV');
 assert.equal(COUNTRY_RULES.EE.tz,'Europe/Tallinn');
});

// Records shaped as the EE and LT lists returned them on 1.12.2026.
const ee=over=>base({id:300001,title:'Tartu talveõhtu kontsert',series_id:'tartu-talveohtu',timezone:'Europe/Tallinn',
 venue:'Vanemuise kontserdimaja',venue_id:'ChIJ-ee',address:'Vanemuise 6, 51003 Tartu, Tartu maakond',
 address_postal_code:'51003',categories:['music'],...over});
const lt=over=>base({id:400001,title:'Kalėdinis koncertas',series_id:'kaledinis',timezone:'Europe/Vilnius',
 venue:'Kultūros centras',venue_id:'ChIJ-lt',address:'Laisvės al. 1, 44001 Kaunas',address_postal_code:'44001',...over});

test('Estonia: only the southern counties, no online events; the address stays as given',()=>{
 const r=classify([
  ee(),
  ee({id:2,series_id:'valga',address:'Kesk 1, 68203 Valga, Valga maakond'}),
  ee({id:3,series_id:'voru',address:'Jüri 12, 65605 Võru, Võru maakond'}),
  ee({id:4,series_id:'parnu',address:'Aida 4, 80011 Pärnu, Pärnu maakond'}),
  ee({id:5,series_id:'viljandi',address:'Tasuja pst 6, 71020 Viljandi, Viljandi maakond'}),
  ee({id:6,series_id:'tallinn',address:'Narva mnt 7, 10117 Tallinn, Harju maakond'}),
  ee({id:7,series_id:'nocounty',address:'Rüütli 1, Tartu'}),
  ee({id:8,series_id:'online',attendance_mode:'online',venue:'Online',address:''}),
  ee({id:9,series_id:'gift',title:'Kinkekaart spaasse',address:'Kesk 1, 68203 Valga, Valga maakond'})
 ],{...OPT,country:'EE'});
 assert.deepEqual(r.items.map(i=>i.fientaIds[0]).sort((a,b)=>a-b),[2,3,4,5,300001]);
 assert.deepEqual(r.skipped,{outside_region:2,online_abroad:1,gift_card:1});
 const tartu=r.items.find(i=>i.fientaIds[0]===300001);
 assert.equal(tartu.addressRaw,'Vanemuise 6, 51003 Tartu, Tartu maakond');
 assert.equal(tartu.venueName,'Vanemuise kontserdimaja');
});

test('Lithuania: every place, hybrid kept, online left out',()=>{
 const r=classify([
  lt(),
  lt({id:2,series_id:'hybrid',attendance_mode:'mixed',address:'Gedimino pr. 1, 01103 Vilnius'}),
  lt({id:3,series_id:'online',attendance_mode:'online',venue:'Online',address:''}),
  lt({id:4,series_id:'gift',title:'Dovanų kuponas koncertui'})
 ],{...OPT,country:'LT'});
 assert.deepEqual(r.items.map(i=>[i.fientaIds[0],i.attendance]).sort((a,b)=>a[0]-b[0]),[[2,'hybrid'],[400001,'in_person']]);
 assert.deepEqual(r.skipped,{online_abroad:1,gift_card:1});
 assert.equal(r.items.find(i=>i.fientaIds[0]===400001).addressRaw,'Laisvės al. 1, 44001 Kaunas');
 assert.equal(classify([lt({id:3,series_id:'online',attendance_mode:'online',venue:'Online',address:''})],OPT).items.length,1,
  'Latvia keeps online events');
});

test('no personal data abroad: local Estonian and Lithuanian numbers out, other numbers stay',()=>{
 assert.equal(descriptionText('<p>Info 5123 4567, piletid 15 EUR, 120 kohta.</p>','EE'),'Info, piletid 15 EUR, 120 kohta.');
 assert.equal(descriptionText('<p>Tel. +372 5123 4567 või 51234567.</p>','EE'),'Tel. või.');
 assert.equal(descriptionText('<p>Tel. 8 612 34567, bilietai 20 EUR, 2026-12-17.</p>','LT'),'Tel., bilietai 20 EUR, 2026-12-17.');
 assert.equal(descriptionText('<p>Įmonės kodas 302345678.</p>','LT'),'Įmonės kodas 302345678.');
 assert.equal(descriptionText('<p>Zvani 5123 4567</p>'),'Zvani 5123 4567','Latvian rules unchanged');
});

test('times: 23:59:59 is no end time, a real end is kept, the next morning is the same night',()=>{
 assert.deepEqual(eventTimes(base()),{dateFrom:'2026-12-17',dateTo:'2026-12-17',timeFrom:'20:00',timeTo:null});
 assert.deepEqual(eventTimes(base({ends_at_local:'2026-12-17T21:30:00'})),
  {dateFrom:'2026-12-17',dateTo:'2026-12-17',timeFrom:'20:00',timeTo:'21:30'});
 assert.deepEqual(eventTimes(base({ends_at_local:'2026-12-17T20:00:00'})).timeTo,null);
 assert.deepEqual(eventTimes(base({starts_at_local:'2026-12-31T22:00:00',ends_at_local:'2027-01-01T04:00:00'})),
  {dateFrom:'2026-12-31',dateTo:'2026-12-31',timeFrom:'22:00',timeTo:null});
 assert.deepEqual(eventTimes(base({starts_at_local:'2026-12-20T10:00:00',ends_at_local:'2026-12-22T18:00:00'})),
  {dateFrom:'2026-12-20',dateTo:'2026-12-22',timeFrom:'10:00',timeTo:null});
 // An end before the start is ignored.
 assert.equal(eventTimes(base({ends_at_local:'2026-12-17T18:00:00'})).dateTo,'2026-12-17');
 // Another time zone: the UTC instant in Riga.
 assert.deepEqual(eventTimes(base({timezone:'Europe/Tallinn',starts_at_local:'2026-12-17T20:00:00',starts_at_utc:'2026-12-17T18:00:00Z',
  ends_at_local:null,ends_at_utc:null})),{dateFrom:'2026-12-17',dateTo:'2026-12-17',timeFrom:'20:00',timeTo:null});
});

test('prices as Fienta writes them',()=>{
 assert.deepEqual(parsePrice('From 20 EUR'),{price_status:'paid',price_text:'From 20 EUR',price_min:20,price_max:null,currency:'EUR'});
 assert.deepEqual(parsePrice('58 EUR'),{price_status:'paid',price_text:'58 EUR',price_min:58,price_max:58,currency:'EUR'});
 assert.deepEqual(parsePrice('From 5 EUR, bez maksas'),{price_status:'mixed',price_text:'From 5 EUR, bez maksas',price_min:0,price_max:null,currency:'EUR'});
 assert.equal(parsePrice('Bez maksas').price_status,'free');
 assert.equal(parsePrice('0 EUR').price_status,'free');
 assert.equal(parsePrice('From 12,50 EUR').price_min,12.5);
 assert.deepEqual(parsePrice(null),{price_status:'unknown',price_text:null,price_min:null,price_max:null,currency:'EUR'});
 assert.equal(parsePrice('Ziedojums').price_status,'unknown');
});

test('categories: known codes to MEETS names, the rest kept for review',()=>{
 assert.deepEqual(mapCategory(['music']),{category:'Koncerts',raw:'fienta: music',codes:['music']});
 assert.equal(mapCategory(['art','spirituality','other']).category,'Kultūra un māksla');
 assert.equal(mapCategory(['business','family']).category,null);
 // A specific code wins over the broad 'art' organisers often put first.
 assert.equal(mapCategory(['art','family','theatre']).category,'Teātris');
 assert.equal(mapCategory(['art','dance','music']).category,'Koncerts');
 assert.equal(mapCategory(['business','conference']).category,'Seminārs');
 assert.equal(mapCategory(['food']).raw,'fienta: food');
 assert.equal(mapCategory([]).raw,null);
});

test('online: by mode, by an "Online" place even with mode offline, hybrid kept',()=>{
 assert.equal(attendanceMode(base({attendance_mode:'online',venue:null,address:''})),'online');
 assert.equal(attendanceMode(base({venue:'Online',address:''})),'online');
 assert.equal(attendanceMode(base({venue:'Tiešsaistē',address:''})),'online');
 assert.equal(attendanceMode(base({attendance_mode:'hybrid'})),'hybrid');
 assert.equal(attendanceMode(base({attendance_mode:'mixed'})),'hybrid');
 assert.equal(attendanceMode(base()),'in_person');
});

test('addresses: postal codes as LV-XXXX, repeats dropped',()=>{
 assert.equal(normalizeAddress('Stabu iela 42, 1011 Rīga'),'Stabu iela 42, LV-1011 Rīga');
 assert.equal(normalizeAddress('Aristida Briāna iela 9, LV-1001 Rīga'),'Aristida Briāna iela 9, LV-1001 Rīga');
 assert.equal(normalizeAddress('Kempings Daugavas lokos, 5462 LV5462, Naujenes pagasts'),'Kempings Daugavas lokos, LV-5462, Naujenes pagasts');
 assert.equal(normalizeAddress('Likteņdārzs, Koknese, 5113 Koknese, Aizkraukles novads'),'Likteņdārzs, Koknese, LV-5113 Koknese, Aizkraukles novads');
 assert.equal(normalizeAddress('Miera iela 29/31, 1001 Riga'),'Miera iela 29/31, LV-1001 Riga');
 assert.equal(normalizeAddress(''),'');
});

test('no personal data: contacts out of the description, dates, times and prices stay',()=>{
 const text=stripPersonal('Pieteikties: info@example.lv vai +371 29 999 999, tālr. 29999999. 17.12.2026 plkst. 18:00–21:00, 20 EUR. Sezona 2026-2027.');
 assert.ok(!/@|29\s?999/.test(text),text);
 assert.match(text,/17\.12\.2026 plkst\. 18:00–21:00, 20 EUR/);
 assert.match(text,/2026-2027/);
 assert.equal(descriptionText('<p>Zvani 67 284 516!</p><p>Otrā rinda 🎁</p>'),'Zvani!\nOtrā rinda 🎁');
});

test('classify: filters and their counts',()=>{
 const events=[
  base(),
  base({id:1,title:'DĀVANU KARTE UZ MEISTARKLASI',starts_at_local:'2026-12-01T00:00:00',ends_at_local:'2026-12-20T23:59:59',series_id:'g1'}),
  base({id:2,title:'Ziemas izstāde',starts_at_local:'2026-12-01T10:00:00',ends_at_local:'2027-01-15T18:00:00',series_id:'x2'}),
  base({id:3,title:'Ruma Izlase vol. 5',sale_status:'soldOut',series_id:'r3'}),
  base({id:4,title:'Privāts',is_public:false,series_id:'p4'}),
  base({id:5,title:'Atcelts koncerts',event_status:'cancelled',series_id:'c5'}),
  base({id:6,title:'Tālu nākotnē',starts_at_local:'2027-05-02T16:00:00',ends_at_local:'2027-05-02T17:00:00',series_id:'f6'}),
  base({id:7,title:'',series_id:'e7'}),
  base({id:8,title:'Vakardiena',starts_at_local:'2026-11-29T18:00:00',ends_at_local:'2026-11-29T20:00:00',series_id:'y8'})
 ];
 const r=classify(events,OPT);
 assert.deepEqual(r.items.map(i=>i.title),['THE MUSIC OF STING | Arvils Rihards Bernāts']);
 assert.deepEqual(r.skipped,{gift_card:1,too_long:1,sold_out:1,not_public:1,cancelled:1,outside_window:2,invalid:1});
 assert.deepEqual(r.soldOutKeys,['fienta:7:r3:2026-12-17']);
 assert.deepEqual(r.cancelledKeys,['fienta:7:c5:2026-12-17']);
 assert.equal(r.values.sale_status.soldOut,1);
 assert.equal(r.values.categories.music,9);
});

test('classify: the item MEETS writes, without organiser contacts',()=>{
 const [item]=classify([base({description:'<p>Biļetes: info@example.lv</p>'})],OPT).items;
 assert.deepEqual(item,{
  key:'fienta:7:music-of-sting-by-arvils-rihards-bernats:2026-12-17',fientaIds:[216364],
  title:'THE MUSIC OF STING | Arvils Rihards Bernāts',description:'Biļetes:',
  dateFrom:'2026-12-17',dateTo:'2026-12-17',timeFrom:'20:00',timeTo:null,
  dateText:'C. 17. decembris 2026 plkst. 20:00',timeText:null,attendance:'in_person',
  venueName:'M/Darbnīca - M/House of JAZZ',addressRaw:'Aristida Briāna iela 9, LV-1001 Rīga',
  price_status:'paid',price_text:'From 20 EUR',price_min:20,price_max:null,currency:'EUR',
  category:'Koncerts',categoryRaw:null,
  url:'https://fienta.com/lv/music-of-sting-by-arvils-rihards-bernats-216364',
  imageUrl:'https://fienta.com/cf/img/?width=1070&format=jpeg&gcs=true&file=/org/12477/x.jpg'});
 const json=JSON.stringify(classify([base()],OPT));
 assert.ok(!json.includes('info@example.lv')&&!json.includes('+37120000000')&&!json.includes('organizer'),'no organiser fields');
 assert.deepEqual(sampleOf(item).description,'Biļetes:');
});

test('cancelledTitle: a mark set apart, not a word in the title',()=>{
 for(const t of ['[JÄÄB ÄRA] Jõuluaja kelgumatk','JÄÄB ÄRA: Kontsert','ATCELTS! Ziemas koncerts','Koncerts (atcelts)','Improv night - CANCELLED','(CANCELED) Yoga',
  'Tühistatud – Talvelaager','ATŠAUKTA: Koncertas','Koncertas (atšauktas)','Спектакль – ОТМЕНЕН'])assert.equal(cancelledTitle(t),true,t);
 for(const t of ['Cancelled Culture stand-up','Atceltais lidojums','Kui kõik jääb ära minemata','Koncerts','','Atceltās kāzas: komēdija'])assert.equal(cancelledTitle(t),false,t);
 const r=classify([base({id:9,title:'[JÄÄB ÄRA] Kelgumatk',series_id:'k9'})],OPT);
 assert.deepEqual([r.items.length,r.skipped,r.cancelledKeys],[0,{cancelled:1},['fienta:7:k9:2026-12-17']]);
 // One session is off, the other is on: the day stays.
 const part=classify([base({id:1,title:'[ATCELTS] Ekskursija',series_id:'s'}),base({id:2,title:'Ekskursija',series_id:'s'})],OPT);
 assert.equal(part.items.length,1);assert.deepEqual(part.cancelledKeys,[]);
});

test('classify: sessions of one series on one day are one event; sold out sessions drop out',()=>{
 const trip=(id,h,sale='onSale')=>base({id,title:'Koknese no Daugavas: 60 minūšu brauciens ar kuģīti GULBIS',series_id:'gulbis',
  starts_at_local:`2026-12-20T${h}:00:00`,ends_at_local:`2026-12-20T${String(Number(h)+1).padStart(2,'0')}:00:00`,sale_status:sale,
  categories:['tour'],venue:'Likteņdārzs',address:'Likteņdārzs, Koknese, 5113 Koknese, Aizkraukles novads',price_from_string:'From 5 EUR, bez maksas'});
 const r=classify([trip(3,'17'),trip(1,'15'),trip(2,'16','soldOut')],OPT);
 assert.equal(r.items.length,1);
 const [i]=r.items;
 assert.equal(i.key,'fienta:7:gulbis:2026-12-20');
 assert.deepEqual(i.fientaIds,[1,3]);
 assert.equal(i.timeFrom,'15:00');assert.equal(i.timeTo,'18:00');
 assert.equal(i.timeText,'Laiki: 15:00, 17:00');
 assert.equal(i.category,'Ekskursija');
 assert.equal(i.price_status,'mixed');
 assert.equal(r.skipped.sold_out,1);
 // All sessions sold out: the day is skipped and its key reported.
 const all=classify([trip(1,'15','soldOut'),trip(2,'16','soldOut')],OPT);
 assert.equal(all.items.length,0);
 assert.deepEqual(all.soldOutKeys,['fienta:7:gulbis:2026-12-20']);
 assert.deepEqual(all.skipped,{sold_out:2});
 // Sales ended: no ticket can be bought either, counted on its own.
 const ended=classify([trip(1,'15','salesEnded'),trip(2,'16','soldOut')],OPT);
 assert.equal(ended.items.length,0);
 assert.deepEqual(ended.skipped,{sales_ended:1,sold_out:1});
 assert.deepEqual(ended.soldOutKeys,['fienta:7:gulbis:2026-12-20']);
});

test('classify: online event with an offline mode and notes about time',()=>{
 const [i]=classify([base({id:16370,title:'"IERAKSTS" - Online Viskija Meistarklase',venue:'Online',address:'',venue_id:'',
  series_id:'ieraksts',categories:['food'],notes_about_time:'Ieeja atvērta no 18:00',price_from_string:'From 35 EUR'})],OPT).items;
 assert.equal(i.attendance,'online');
 assert.equal(i.venueName,'Tiešsaistē');assert.equal(i.addressRaw,'Tiešsaistē');
 assert.equal(i.category,null);assert.equal(i.categoryRaw,'fienta: food');
 assert.equal(i.timeText,'Ieeja atvērta no 18:00');
});

test('page reading stops after the window',()=>{
 assert.equal(pageIsPastWindow([base({starts_at_local:'2027-03-13T19:15:00'}),base({starts_at_local:'2027-05-01T11:00:00'})],'2027-02-28'),true);
 assert.equal(pageIsPastWindow([base(),base({starts_at_local:'2027-03-13T19:15:00'})],'2027-02-28'),false);
 assert.equal(pageIsPastWindow([],'2027-02-28'),true);
});

test('possible duplicate from another source',()=>{
 const [item]=classify([base()],OPT).items;
 assert.equal(normalizeTitle('„Ziemassvētku” TIRDZIŅŠ!'),'ziemassvetku tirdzins');
 assert.equal(possibleDuplicate(item,[{id:'a',title:'The Music of Sting | Arvils Rihards Bernāts',date_from:'2026-12-17',venue_name:'M/House of Jazz'}]),'a');
 assert.equal(possibleDuplicate(item,[{id:'b',title:'The Music of Sting',date_from:'2026-12-17',venue_name:'M/Darbnīca'}]),'b');
 assert.equal(possibleDuplicate(item,[{id:'c',title:'The Music of Sting | Arvils Rihards Bernāts',date_from:'2026-12-18',venue_name:'M/Darbnīca'}]),null);
 assert.equal(possibleDuplicate(item,[{id:'d',title:'The Music of Sting | Arvils Rihards Bernāts',date_from:'2026-12-17',venue_name:'Lielā ģilde'}]),null);
 assert.equal(possibleDuplicate(item,[{id:'e',title:'Koncerts',date_from:'2026-12-17',venue_name:'M/Darbnīca'}]),null);
});

test('change detection: unchanged rows are not written again, a verified place is not compared',()=>{
 const [item]=classify([base()],OPT).items;
 const stored={title:item.title,description:item.description,date_from:'2026-12-17',date_to:'2026-12-17',time_from:'20:00:00',time_to:null,
  time_text_raw:null,date_text_raw:item.dateText,attendance_mode:'in_person',price_text:'From 20 EUR',primary_category:'Koncerts',
  event_locations:[{venue_name:item.venueName,address_raw:item.addressRaw,verified_at:null}]};
 assert.equal(needsWrite(item,stored),false);
 assert.equal(needsWrite(item,{...stored,time_from:'19:00:00'}),true);
 assert.equal(needsWrite(item,{...stored,event_locations:[{venue_name:'Cita vieta',address_raw:'x',verified_at:'2026-11-01'}]}),false);
 assert.equal(needsWrite(item,{...stored,event_locations:[{venue_name:'Cita vieta',address_raw:'x',verified_at:null}]}),true);
 assert.equal(needsWrite(item,null),true);
});

test('hidden by the import, restored only then; missing events with a guard',()=>{
 assert.equal(hiddenByImport({status:'archived',quality_flags:['fienta','sold_out']}),true);
 assert.equal(hiddenByImport({status:'archived',quality_flags:['fienta']}),false);
 assert.equal(hiddenByImport({status:'pending_review',quality_flags:['sold_out']}),false);
 const stored=Array.from({length:10},(_,i)=>({import_key:'k'+i,status:'pending_review',date_from:'2026-12-1'+i}));
 assert.deepEqual(missingEvents(stored,['k0','k1','k2','k3','k4','k5','k6','k7'],{today:'2026-11-30'}).gone.map(s=>s.import_key),['k8','k9']);
 assert.equal(missingEvents(stored,['k0'],{today:'2026-11-30'}).trusted,false);
 assert.equal(missingEvents([...stored,{import_key:'old',status:'pending_review',date_from:'2026-11-01'}],[],{today:'2026-11-30'}).gone.length,10);
});

test('import key',()=>{
 assert.equal(importKey(7,{id:5,series_id:'abc'},'2026-12-01'),'fienta:7:abc:2026-12-01');
 assert.equal(importKey(7,{id:5,series_id:null},'2026-12-01'),'fienta:7:5:2026-12-01');
});
