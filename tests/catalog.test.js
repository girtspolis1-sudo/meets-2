import test from 'node:test';
import assert from 'node:assert/strict';
import {display,filterEvents,filterEventsByColumns,initialFilters,publicEvent,safeUrl,timeLabel,dateLabel} from '../lib/catalog.js';
import {eventDateRangeLabel,eventDateState,groupDateTone,hasEventEnded,rigaClockMinutes} from '../lib/event-date.js';
import {createWorkbook} from '../lib/excel.js';
import {requestedMapMode} from '../lib/leaflet-runtime.js';
import {eventMapIcon,groupedMapIcon,GENERAL_EVENT_ICON} from '../lib/event-map-icons.js';
import {coordinates,navigationLinks,rigaDate,eventOverlapsDate,recommendEvents,icsContent,distanceKm} from '../lib/meets-personal.js';
import {readEvents} from '../lib/events-server.js';
import ExcelJS from 'exceljs';
const hasLiveSupabase=process.env.MEETS_LIVE_TESTS==='1'&&Boolean(process.env.SUPABASE_URL&&process.env.SUPABASE_PUBLISHABLE_KEY);
process.env.SUPABASE_URL ||= 'https://ci.invalid';
process.env.SUPABASE_PUBLISHABLE_KEY ||= 'ci-test';
test('all dates and statuses included; intervals overlap; Latvian search; invalid date range',()=>{
 const rows=[{id:'1',title:'Mārupes koncerts',date_from:'2020-01-01',date_to:'2020-01-05',status:'pending_review'},{id:'2',title:'Nākamais',date_from:'2030-01-01',status:'cancelled'}];
 assert.equal(filterEvents(rows,initialFilters).length,2);
 assert.equal(filterEvents(rows,{...initialFilters,search:'marupes'}).length,1);
 assert.equal(filterEvents(rows,{...initialFilters,from:'2020-01-03',to:'2020-01-03'}).length,1);
 assert.equal(filterEvents(rows,{...initialFilters,from:'2030-01-01',to:'2020-01-01'}).length,0);
});
test('public projection excludes administrative data and unsafe URLs',()=>{
 const e=publicEvent({title:'A',comment:'private',notes:'private',import_key:'x',last_change_summary:'private',sources:[{url:'javascript:alert(1)',token:'secret'}]});
 assert(!('comment' in e));assert(!('notes' in e));assert(!('import_key' in e));assert(!('last_change_summary' in e));assert(!('token' in e.sources[0]));assert.equal(e.sources[0].url,'');assert.equal(safeUrl('https://example.com'),'https://example.com/');
});
test('live Supabase data and Excel round trip include every row; no formulas',{skip:!hasLiveSupabase},async()=>{
 const data=await readEvents(); assert(data.events.every(e=>e.status==='published'));assert.equal(new Set(data.events.map(e=>e.id)).size,data.total);
 const buf=await createWorkbook([...data.events,{id:'test',title:'=HYPERLINK("https://example.com")',sources:[],tags:[],date_from:'2026-09-28'}],data.fetchedAt);
 const wb=new ExcelJS.Workbook();await wb.xlsx.load(buf);const sheet=wb.getWorksheet('Pasākumi');const details=wb.getWorksheet('Detaļas');
 assert.equal(sheet.rowCount,data.total+2);assert.equal(details.rowCount,data.total+2);assert.equal(sheet.getCell(`D${data.total+2}`).value,'=HYPERLINK("https://example.com")');assert.equal(sheet.getCell(`D${data.total+2}`).type,ExcelJS.ValueType.String);assert(sheet.getCell(`A${data.total+2}`).value instanceof Date);assert.equal(details.getCell(`A${data.total+2}`).value,'test');
 const publicRpc=await fetch(process.env.SUPABASE_URL+'/rest/v1/rpc/meets_public_catalog',{method:'POST',headers:{apikey:process.env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({})});assert(publicRpc.ok);
 const publicPayload=await publicRpc.json();assert(Array.isArray(publicPayload.events));assert(publicPayload.events.every(e=>e.status==='published'));
 const table=await fetch(process.env.SUPABASE_URL+'/rest/v1/events?select=id&limit=1',{headers:{apikey:process.env.SUPABASE_PUBLISHABLE_KEY}});assert(!table.ok);
 // The separate admin password is gone: anonymous callers cannot reach it.
 const passwordReady=await fetch(process.env.SUPABASE_URL+'/rest/v1/rpc/meets_admin_password_ready',{method:'POST',headers:{apikey:process.env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:'{}'});assert(!passwordReady.ok);
 const mappingCatalog=await fetch(process.env.SUPABASE_URL+'/rest/v1/rpc/meets_admin_location_mapping_catalog',{method:'POST',headers:{apikey:process.env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_session_token:'invalid-ci-session'})});assert(!mappingCatalog.ok);
 console.log(`Verified ${data.total} live rows, public published-only RPC, no direct anonymous table access, no anonymous admin password endpoint and protected mapping catalogue.`);
});

test('each shared filter matches, excludes, combines and resets',()=>{
 const row=publicEvent({id:'fixture',title:'Mārupes tests',date_from:'2026-09-29',status:'published',municipality:'Mārupes novads',primary_category:'Izglītība',price_status:'free'});
 const cases={search:['marupes','absent'],municipality:['Mārupes novads','Cits novads'],category:['Izglītība','Sports'],status:['published','draft'],price:['free','paid'],from:['2026-09-29','2026-09-30'],to:['2026-09-29','2026-09-28']};
 const combined={...initialFilters};
 for(const [key,[match,miss]] of Object.entries(cases)){
  assert.equal(filterEvents([row],{...initialFilters,[key]:match}).length,1,key);
  assert.equal(filterEvents([row],{...initialFilters,[key]:miss}).length,0,key);
  combined[key]=match;
 }
 assert.equal(filterEvents([row],combined).length,1);
 assert.equal(filterEvents([row],initialFilters).length,1);
 assert.equal(filterEvents([],initialFilters).length,0);
});

test('server enforces published, excludes internal fields and tolerates optional blanks',async()=>{
 const original=globalThis.fetch;
 try {
  const futureDate=new Date(Date.now()+86400000).toISOString().slice(0,10);
  globalThis.fetch=async()=>Response.json({fetchedAt:new Date().toISOString(),events:['published','draft','pending_review','cancelled','archived'].map(status=>({id:status,title:'Test',date_from:futureDate,status,review_status:'needs_review',notes:'private',sources:[]}))});
  const data=await readEvents();assert.equal(data.total,1);assert.equal(data.events[0].status,'published');assert(!('review_status' in data.events[0]));assert(!('notes' in data.events[0]));assert.equal(data.events[0].address_raw,null);
  const wb=new ExcelJS.Workbook();await wb.xlsx.load(await createWorkbook(data.events,data.fetchedAt));assert.equal(wb.getWorksheet('Pasākumi').rowCount,2);assert(!JSON.stringify(wb.model).includes('needs_review'));
  globalThis.fetch=async()=>Response.json({events:[],fetchedAt:'2026-09-28T10:00:00Z'});assert.equal((await readEvents()).total,0);
 } finally {globalThis.fetch=original;}
});

test('API sanitizes unavailable upstream, query errors and invalid payloads',async()=>{
 const {GET}=await import('../app/api/events/route.js');
 const {GET:health}=await import('../app/api/health/route.js');
 const original=globalThis.fetch;
 try {
  for(const mock of [async()=>{throw new Error('secret SQL stack SUPABASE_URL');},async()=>new Response('sensitive SQL',{status:500}),async()=>Response.json({events:null})]){
   globalThis.fetch=mock;
   const response=await GET();assert.equal(response.status,503);assert.equal(response.headers.get('cache-control'),'no-store');assert.deepEqual(await response.json(),{error:'Pasākumu datus neizdevās ielādēt. Lūdzu, mēģini vēlreiz.'});
   const h=await health();assert.equal(h.status,503);assert.deepEqual(await h.json(),{application:'meets 2',status:'degraded',database:'unavailable'});
  }
 } finally {globalThis.fetch=original;}
});

test('dates and optional times preserve local event meaning',()=>{
 assert.equal(dateLabel('2026-09-29'),'29.09.2026');assert.equal(timeLabel({time_from:'18:30:00',time_to:'19:45:00'}),'18:30–19:45');assert.equal(timeLabel({time_type:'end_only',time_to:'19:45:00'}),'Līdz 19:45');assert.equal(timeLabel({}),'Nav norādīts');
});

test('client error reporting accepts only small same-site JSON payloads',async()=>{
 const {POST}=await import('../app/api/client-error/route.js');
 const originalError=console.error;
 const logs=[];
 console.error=(...args)=>logs.push(args.join(' '));
 try {
  const ok=await POST(new Request('http://localhost/api/client-error',{
   method:'POST',
   headers:{'Content-Type':'application/json','Sec-Fetch-Site':'same-origin'},
   body:JSON.stringify({message:'Render failed\nwith detail',digest:'abc123',path:'/karte'})
  }));
  assert.equal(ok.status,204);
  assert(logs.some(line=>line.includes('client_render_error')));
  assert(logs.every(line=>!line.includes('\nwith detail')));

  const crossSite=await POST(new Request('http://localhost/api/client-error',{
   method:'POST',
   headers:{'Content-Type':'application/json','Sec-Fetch-Site':'cross-site'},
   body:'{}'
  }));
  assert.equal(crossSite.status,403);

  const invalid=await POST(new Request('http://localhost/api/client-error',{
   method:'POST',
   headers:{'Content-Type':'application/json','Sec-Fetch-Site':'same-origin'},
   body:'not-json'
  }));
  assert.equal(invalid.status,400);
 } finally {
  console.error=originalError;
 }
});

test('map date badges distinguish today, tomorrow, future, ranges and ended events',()=>{
 const today='2026-10-03';
 assert.deepEqual(
  eventDateState({date_from:'2026-10-03'},today),
  {tone:'today',label:'Šodien',badge:'Šodien',days:0,isOpenToday:true}
 );
 assert.deepEqual(
  eventDateState({date_from:'2026-10-04'},today),
  {tone:'tomorrow',label:'Rīt',badge:'Rīt',days:1,isOpenToday:false}
 );
 assert.deepEqual(
  eventDateState({date_from:'2026-10-08'},today),
  {tone:'future',label:'5 dienas līdz pasākumam',badge:'5d',days:5,isOpenToday:false}
 );
 assert.deepEqual(
  eventDateState({date_from:'2026-09-28',date_to:'2026-09-30'},today),
  {tone:'past',label:'Pasākums beidzās pirms 3 dienām',badge:'-3d',days:-3,isOpenToday:false}
 );
 assert.equal(eventDateState({date_from:'2026-10-01',date_to:'2026-10-05'},today).tone,'today');

 const beforeEnd=new Date('2026-10-03T15:29:00Z');
 const afterEnd=new Date('2026-10-03T15:31:00Z');
 assert.equal(rigaClockMinutes(beforeEnd),18*60+29);
 assert.equal(
  eventDateState({date_from:'2026-10-03',time_to:'18:30:00'},today,beforeEnd).tone,
  'today'
 );
 assert.deepEqual(
  eventDateState({date_from:'2026-10-03',time_to:'18:30:00'},today,afterEnd),
  {tone:'ended-today',label:'Iespējams noslēdzies · beigu laiks 18:30',badge:'Noslēdzies?',days:0,isOpenToday:true,isPossiblyEnded:true}
 );
 assert.equal(
  eventDateState({date_from:'2026-10-02',date_to:'2026-10-04',time_to:'10:00:00'},today,afterEnd).tone,
  'today'
 );
 assert.equal(groupDateTone([
  {date_from:'2026-10-03',time_to:'18:00:00'},
  {date_from:'2026-10-03',time_to:'18:30:00'}
 ],today,afterEnd),'ended-today');

 assert.equal(eventDateRangeLabel({date_from:'2026-10-01',date_to:'2026-10-05'},value=>value),'2026-10-01–2026-10-05');
 assert.equal(groupDateTone([{date_from:'2026-10-08'},{date_from:'2026-10-04'}],today),'tomorrow');
 assert.equal(groupDateTone([{date_from:'2026-09-29'}],today),'');
 assert.equal(hasEventEnded({date_from:'2026-09-28',date_to:'2026-09-30'},today),true);
 assert.equal(hasEventEnded({date_from:'2026-10-01',date_to:'2026-10-05'},today),false);
});

test('column filters apply only to their own catalogue column',()=>{
 const rows=[
  publicEvent({id:'1',title:'Rudens koncerts',date_from:'2026-10-02',status:'published',municipality:'Mārupes novads',country_code:'LV',price_status:'free',venue_name:'Mārupes kultūras nams'}),
  publicEvent({id:'2',title:'Basketbola spēle',date_from:'2026-10-03',status:'published',municipality:'Rīgas valstspilsēta',country_code:'LV',price_status:'paid',venue_name:'Arēna'})
 ];
 assert.equal(filterEventsByColumns(rows,{title:'rudens'}).length,1);
 assert.equal(filterEventsByColumns(rows,{municipality:'Mārupes novads'}).length,1);
 assert.equal(filterEventsByColumns(rows,{date_from:'2026-10-03'}).length,1);
 assert.equal(filterEventsByColumns(rows,{venue_name:'arēna',price_status:'paid'}).length,1);
 assert.equal(filterEventsByColumns(rows,{title:'arēna'}).length,0);
});

test('admin session endpoint checks the signed-in account token',async()=>{
 const {POST}=await import('../app/api/admin/session/route.js');
 const original=globalThis.fetch;let seen=null;
 globalThis.fetch=async(url,init)=>{seen={url,init};return new Response('true',{status:200});};
 try{
  const response=await POST(new Request('http://localhost/api/admin/session',{method:'POST',headers:{Authorization:'Bearer account-jwt'}}));
  assert.deepEqual(await response.json(),{valid:true});
 }finally{globalThis.fetch=original;}
 assert.match(String(seen.url),/meets_admin_session_valid$/);
 assert.equal(seen.init.headers.Authorization,'Bearer account-jwt');
 assert.deepEqual(JSON.parse(seen.init.body),{p_session_token:null});
});

test('admin session endpoint rejects missing tokens without upstream access',async()=>{
 const {POST}=await import('../app/api/admin/session/route.js');
 const response=await POST(new Request('http://localhost/api/admin/session',{method:'POST'}));
 assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{valid:false});
});




test('map diagnostics select raster and failure modes deterministically',()=>{
 assert.equal(requestedMapMode('?map=raster'),'raster');
 assert.equal(requestedMapMode('?map=fail'),'fail');
 assert.equal(requestedMapMode('?map=vector'),'auto');
 assert.equal(requestedMapMode(''),'auto');
});

test('event type labels stay user friendly',()=>{
 assert.equal(display({event_type:'sports_match'},'event_type'),'Sporta spēle');
 assert.equal(display({event_type:'concert'},'event_type'),'Koncerts');
 assert.equal(display({event_type:'custom'},'event_type'),'custom');
});

test('home categories use verified taxonomy, include municipal sport and do not guess family suitability',async()=>{
 const {homeCategoryKey,sourceType}=await import('../lib/home-category-filters.js');
 const {matchesHomeCategory}=await import('../lib/event-group.js');
 assert(matchesHomeCategory({event_type:'concert',primary_category:'Koncerts'},'music'));
 assert(!matchesHomeCategory({event_type:'exhibition'},'music'));
 assert(matchesHomeCategory({event_type:'sports',sources:[{source:'marupe.lv'}]},'sport'));
 assert(matchesHomeCategory({primary_category:'Velobrauciens'},'active'));
 assert(!matchesHomeCategory({primary_category:'Velobrauciens'},'sport'));
 assert(matchesHomeCategory({governing_body:'LFF'},'sport'));
 assert(matchesHomeCategory({sources:[{source:'athletics.lv'}]},'sport'));
 assert.equal(sourceType({sport_format:'basketball'}),'basketball');
 assert(matchesHomeCategory({event_type:'performance'},'stage'));
 assert(!matchesHomeCategory({event_type:'performance'},'culture'));
 assert(!matchesHomeCategory({title:'Bērnu koncerts',event_type:'concert'},'family'));
 assert.equal(homeCategoryKey('__proto__'),'');
 assert.equal(homeCategoryKey(null),'');
 assert(matchesHomeCategory({event_type:'concert'},'invalid'));
});


test('discovery separates event kind, audience and civic content; audience is never guessed from the title',async()=>{
 const {HOME_GROUP_KEYS,sourceGroup:eventGroup,matchesAudience}=await import('../lib/home-category-filters.js');
 const {matchesHomeCategory}=await import('../lib/event-group.js');
 assert.equal(HOME_GROUP_KEYS.length,8);
 assert.equal(eventGroup({event_type:'exhibition',primary_category:'Izklaide'}),'culture');
 assert.equal(eventGroup({event_type:'cinema',primary_category:'Bibliotēka'}),'stage');
 assert.equal(eventGroup({event_type:'sports',primary_category:'Veselība'}),'active');
 assert.equal(eventGroup({event_type:'market',primary_category:'Kultūra'}),'markets');
 assert.equal(eventGroup({primary_category:'Bibliotēka'}),'');
 assert.equal(eventGroup({primary_category:'Balle'}),'music');
 assert.equal(eventGroup({primary_category:'Erudīcijas spēle'}),'learning');
 assert(matchesAudience({primary_category:'Senioriem'},'seniors'));
 assert(matchesAudience({primary_category:'Senioru pasākums'},'seniors'));
 assert(!matchesAudience({title:'Visai ģimenei',event_type:'concert'},'family'));
 // The family audience: the category or a tag the source gave, in any letter case.
 for(const label of ['Ģimenēm ar bērniem','Ģimenēm un bērniem','Ģimenei un bērniem','Ģimenēm','Bērniem','Pasākums bērniem','Pasākumi bērniem','Bērnu ballīte','ĢIMENĒM AR BĒRNIEM ']){
  assert(matchesAudience({primary_category:label},'family'),label);
  assert(matchesHomeCategory({primary_category:label},'family'),label);
 }
 assert(matchesAudience({primary_category:'Kultūra',tags:['Bērniem']},'family'));
 // ventspils.lv puts this label on competitions too: there it does not count (24.12.2026).
 const ventspils=(title,source='ventspils.lv')=>matchesAudience({title,primary_category:'Ģimenēm ar bērniem',sources:[{source,url:'https://www.ventspils.lv/notikumi/gimenem-ar-berniem/x'}]},'family');
 for(const title of ['Baltijas Atklātais čempionāts loka šaušanā telpās 2027','Gada atzinība sportā 2026 pasniegšanas ceremonija','Latvijas florbola čempionāta 2. līgas spēle VFK/Ventspils pret Saldu',
  'Latvijas čempionāts svarcelšanā pieaugušajiem','Latvijas Jauniešu čempionāts loka šaušanā telpās 2027','Latvijas- Igaunijas Basketbola Līgas spēle BK „Ventspils” – Bigbank/Kalev (Igaunija)'])assert(!ventspils(title),title);
 for(const title of ['Izstādes “Cepuri nost! Galvassegas Kurzemē” atklāšana','Pirkstiņdarbi “Ziemas putnu darbnīca” Bērnu bibliotēkā','VIZIUM ziemas STEM skoliņa “Gada nogales brīnumu laboratorijas”',
  'Ģimeņu turnīrs volejbolā','Bērnu sacensības stafetēs','Ģimeņu sporta diena','Līgosvētki pilī'])assert(ventspils(title),title);
 assert(ventspils('Šaha turnīrs','kalendars.kuldigasnovads.lv'),'other sources keep their label');
 for(const label of ['Jauniešiem','Senioriem','Izglītība','',null])assert(!matchesAudience({primary_category:label},'family'),String(label));
 assert(!matchesAudience({primary_category:'Ģimenēm ar bērniem'},'adults'));
 assert(!matchesAudience({event_type:'sports_match',age_group:'40+'},'adults'));
 assert(!matchesHomeCategory({event_type:'government'},''));
 assert(matchesHomeCategory({event_type:'government'},'civic'));
 assert(matchesHomeCategory({event_type:'exhibition'},''));
});

test('council and committee meetings are civic whatever label the municipality gives them',async()=>{
 const {sourceGroup:eventGroup,isCouncilMeeting}=await import('../lib/home-category-filters.js');
 const {matchesHomeCategory}=await import('../lib/event-group.js');
 for(const title of ['Sociālās un veselības komitejas sēde','Jūrmalas domes sēde','Pāles pagasta iedzīvotāju padomes sēde',
  'Administratīvās komisijas sēde','Talsu novada domes ārkārtas sēdē','Domes deputātu pieņemšana: J. Bērziņš']){
  assert(isCouncilMeeting(title),title);
 }
 assert.equal(eventGroup({title:'Vides un attīstības komitejas sēde',primary_category:'Pašvaldība'}),'civic');
 assert.equal(eventGroup({title:'Birzgales pagasta iedzīvotāju padomes sēde',primary_category:'Sanāksme'}),'civic');
 assert(!matchesHomeCategory({title:'Finanšu komitejas sēde',primary_category:'Tikšanās'},''));
 // Events that only mention the municipality or a sitting are not meetings.
 for(const title of ['Papildu ekskursijas atjaunotajās pašvaldības ēkās','Saruna par sevis pieņemšanu un drosmi',
  'Sēdes vingrošana senioriem','Komitejas organizēts koncerts','Domes laukuma Ziemassvētku tirgus']){
  assert(!isCouncilMeeting(title),title);
 }
 assert.equal(eventGroup({title:'Papildu ekskursijas atjaunotajās pašvaldības ēkās',primary_category:'Pašvaldība'}),'');
});

test('map markers use approved meets.lv category icons and generic fallback',()=>{
 const cases=[
  [{event_type:'concert'},'music'],
  [{event_type:'performance'},'stage'],
  [{event_type:'exhibition'},'culture'],
  [{event_type:'sports_match'},'sport'],
  [{event_type:'health'},'active'],
  [{event_type:'market'},'markets'],
  [{event_type:'workshop'},'learning'],
  [{event_type:'community'},'community'],
  [{title:'Nezināms notikums'},GENERAL_EVENT_ICON]
 ];
 for(const [event,icon] of cases)assert.equal(eventMapIcon(event).icon,icon,JSON.stringify(event));
});

test('map marker sports use named icons and do not label a sports film as football',()=>{
 const cases=[
  [{governing_body:'LFF',event_type:'sports_match',title:'Spēle'},'football'],
  [{sport_format:'basketball',title:'LJBL'},'basketball'],
  [{title:'Rudens velobrauciens',primary_category:'Velobrauciens'},'cycling'],
  [{title:'Riteņbraukšanas sacensības',event_type:'sports_competition'},'cycling'],
  [{title:'Volejbola sacensības',event_type:'sports_competition'},'volleyball'],
  [{title:'Handbola spēle',event_type:'sports_match'},'handball'],
  [{title:'Hokeja spēle',event_type:'sports_match'},'hockey'],
  [{title:'Tenisa turnīrs',event_type:'sports_competition'},'tennis'],
  [{title:'Peldēšanas sacensības',event_type:'sports_competition'},'swimming'],
  [{title:'Rudens skrējiens',event_type:'sports_competition'},'running'],
  [{title:'Mākslas izstāde par futbolu',event_type:'exhibition'},'culture']
 ];
 for(const [event,icon] of cases)assert.equal(eventMapIcon(event).icon,icon,JSON.stringify(event));
});

test('shared map pins show neutral icon for mixed event types',()=>{
 const concert={event_type:'concert'},sports={sport_format:'basketball'};
 assert.equal(groupedMapIcon([concert,concert]).icon,'music');
 assert.equal(groupedMapIcon([concert,sports]).icon,GENERAL_EVENT_ICON);
 assert.equal(groupedMapIcon([]).icon,GENERAL_EVENT_ICON);
});

test('saved events navigate to Google Maps and Waze safely',()=>{
 const pinpointed={latitude:56.95,longitude:24.10,address_raw:'Rīga'};
 assert.deepEqual(coordinates(pinpointed),{latitude:56.95,longitude:24.1});
 const nav=navigationLinks(pinpointed);
 assert(nav.google.includes('56.95%2C24.1'));
 assert(nav.waze.includes('navigate=yes'));
 assert.equal(navigationLinks({address_raw:'Rīga, Latvija'}).waze,null);
 assert(navigationLinks({address_raw:'Rīga, Latvija'}).google.includes('R%C4%ABga'));
 assert.equal(coordinates({latitude:null,longitude:null}),null);
 assert.equal(coordinates({latitude:56.9,longitude:24.1,location_precision:'municipality_center'}),null);
 assert.equal(coordinates({latitude:999,longitude:30}),null);
});

test('personal calendar retains multi-day events and Latvian date boundaries',()=>{
 assert.equal(eventOverlapsDate({date_from:'2030-01-01',date_to:'2030-01-04'},'2030-01-03'),true);
 assert.equal(eventOverlapsDate({date_from:'2030-01-01',date_to:'2030-01-04'},'2030-01-05'),false);
 assert(/^\d{4}-\d{2}-\d{2}$/.test(rigaDate()));
});

test('recommendations use opted-in interests without repeating saved events',()=>{
 const rows=[
  {id:'concert1',event_type:'concert',date_from:'2035-01-15'},
  {id:'basket1',event_type:'sports_match',date_from:'2035-01-17'},
  {id:'concert2',event_type:'concert',date_from:'2035-01-16'},
  {id:'theatre1',event_type:'performance',date_from:'2035-01-18'}
 ];
 assert.deepEqual(recommendEvents(rows,[{category:'music'}],['concert1'],[],6).map(e=>e.id),['concert2']);
 assert.deepEqual(recommendEvents(rows,[{category:'sport'}],[],['basket1'],6),[]);
 assert.deepEqual(recommendEvents(rows,[],[],[],6),[]);
});

test('Apple/Google/Outlook calendar export uses correct dates and escaped content',()=>{
 const allDay=icsContent({id:'sample',title:'Koncerts, balle',date_from:'2030-04-15',date_to:'2030-04-16'});
 assert(allDay.includes('DTSTART;VALUE=DATE:20300415'));
 assert(allDay.includes('DTEND;VALUE=DATE:20300417'));
 assert(allDay.includes('SUMMARY:Koncerts\\, balle'));
 const timed=icsContent({id:'sample2',title:'Sports',date_from:'2030-04-15',time_from:'18:30'});
 assert(timed.includes('DTSTART;TZID=Europe/Riga:20300415T183000'));
 assert(timed.includes('DTEND;TZID=Europe/Riga:20300415T193000'));
});

test('nearby personalized recommendations require opted-in location and verified coordinates',()=>{
 const origin={latitude:56.95,longitude:24.1};
 assert.equal(distanceKm(origin,origin),0);
 assert(distanceKm(origin,{latitude:57.0,longitude:24.1})<10);
 const list=[
  {id:'near',event_type:'concert',date_from:'2035-06-01',latitude:56.96,longitude:24.11},
  {id:'far',event_type:'concert',date_from:'2035-06-01',latitude:55.9,longitude:26.7},
  {id:'fallback',event_type:'concert',date_from:'2035-06-01',latitude:56.95,longitude:24.1,location_precision:'municipality_center'}
 ];
 assert.deepEqual(recommendEvents(list,['music'],[],[],9,{origin,radiusKm:30}).map(e=>e.id),['near']);
 assert.deepEqual(recommendEvents(list,['music'],[],[],9).map(e=>e.id),['near','far','fallback']);
});

import {SOURCE_TYPES,SOURCE_TYPE_LABELS,SPORT_TYPES} from '../lib/home-category-filters.js';
test('"Sporta veids" offers sports only; every ?types= value keeps a chip name',()=>{
 assert.ok(SPORT_TYPES.every(t=>SOURCE_TYPES.includes(t.value)&&t.label&&t.icon));
 assert.ok(!SPORT_TYPES.some(t=>t.value==='municipality'));
 assert.deepEqual(Object.keys(SOURCE_TYPE_LABELS).sort(),[...SOURCE_TYPES].sort());
});
