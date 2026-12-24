import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_URL='https://ci.invalid';process.env.SUPABASE_PUBLISHABLE_KEY='ci-test';
const day=new Date(Date.now()+86400000).toISOString().slice(0,10);
const BUILT=['2026-11-27T10:00:00.123456+00:00','2026-11-27T10:05:00.654321+00:00'];

// A fresh copy of the module (its shared catalogue starts empty) and a fake Supabase:
// `version()` answers meets_public_catalog_version, `catalog(n)` the n-th full read.
// `compact(n)` answers meets_public_catalog_compact, `light(n)` meets_public_catalog_light,
// `since(body)` meets_public_catalog_light_since and `event(body)` meets_public_catalog_event,
// `light2(n)` and `since2(body)` the v2 forms (by default: not there, 404), `cdn(n)` the
// site's /api/catalogue-light (read only when SITE_INDEX_ORIGIN is set; by default 503).
async function setup(name,{version,catalog=n=>({fetchedAt:BUILT[0],events:[{id:'e'+n,title:'T',date_from:day,status:'published'}]}),compact=null,light=null,since=null,event=null,page=null,neighbours=null,index=null,ended=null,light2=null,since2=null,cdn=null}){
 const original=globalThis.fetch,realNow=Date.now;
 const calls={full:0,version:0,compact:0,light:0,since:0,event:0,page:0,neighbours:0,index:0,light2:0,since2:0,cdn:0,bodies:[]};
 let now=realNow();
 const missing=()=>new Response('{"code":"PGRST202"}',{status:404});
 globalThis.fetch=async(url,init)=>{
  const u=String(url),body=init?.body?JSON.parse(init.body):null;
  calls.bodies.push([u.split('/rpc/')[1],body]);
  if(u.endsWith('/rpc/meets_public_catalog_version')){calls.version++;return version();}
  if(u.endsWith('/rpc/meets_public_catalog_compact')){calls.compact++;return compact?Response.json(compact(calls.compact)):missing();}
  if(u.endsWith('/rpc/meets_public_catalog_light')){calls.light++;return light?Response.json(light(calls.light)):missing();}
  if(u.endsWith('/rpc/meets_public_catalog_light_v2')){calls.light2++;return light2?Response.json(light2(calls.light2)):missing();}
  if(u.endsWith('/rpc/meets_public_catalog_light_since_v2')){calls.since2++;return since2?since2(body):missing();}
  if(u.endsWith('/rpc/meets_public_catalog_light_since')){calls.since++;return since?since(body):missing();}
  if(u.endsWith('/rpc/meets_public_catalog_event')){calls.event++;return event?event(body):missing();}
  if(u.endsWith('/rpc/meets_public_event_page')){calls.page++;return page?page(body):missing();}
  if(u.endsWith('/rpc/meets_public_event_neighbours')){calls.neighbours++;return neighbours?neighbours(body):missing();}
  if(u.endsWith('/api/site-index')){calls.index++;return index?index():new Response('{}',{status:503});}
  if(u.endsWith('/api/catalogue-light')){calls.cdn++;return cdn?cdn(calls.cdn,init):new Response('{}',{status:503});}
  if(u.endsWith('/rpc/meets_public_ended_event'))return Response.json(ended?ended(body):null);
  calls.full++;
  return Response.json(catalog(calls.full));
 };
 Date.now=()=>now;
 const mod=await fresh(name);
 return {
  mod,calls,
  later(ms){now+=ms;},
  restore(){globalThis.fetch=original;Date.now=realNow;}
 };
}
// Every case starts with an empty copy (the copy lives on globalThis, shared by module instances).
const fresh=name=>{delete globalThis[Symbol.for('meets.catalogue')];return import('../lib/events-server.js?case='+name);};
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));

test('the public catalogue is read once a minute and served stale while refreshing',async()=>{
 const t=await setup('changed',{
  version:()=>Response.json(BUILT[1]),
  catalog:n=>({fetchedAt:BUILT[n===1?0:1],events:[{id:'e'+n,title:'T',date_from:day,status:'published'}]})
 });
 try{
  assert.equal((await t.mod.readEventsCached()).events[0].id,'e1');
  assert.equal((await t.mod.readEventsCached()).events[0].id,'e1');
  assert.equal(t.calls.full,1);
  assert.equal(t.calls.version,0,'the first read loads the catalogue directly');
  t.later(61*1000);
  assert.equal((await t.mod.readEventsCached()).events[0].id,'e1','stale copy while the refresh runs');
  await settle();await settle();
  assert.equal(t.calls.version,1);
  assert.equal(t.calls.full,2,'a new build time loads the whole catalogue');
  assert.equal((await t.mod.readEventsCached()).events[0].id,'e2');
 }finally{t.restore();}
});

test('an unchanged build time keeps the copy without loading the catalogue',async()=>{
 // Same instant as BUILT[0], written differently: compared as time, not as text.
 const t=await setup('unchanged',{version:()=>Response.json('2026-11-27T10:00:00.123+00:00')});
 try{
  await t.mod.readEventsCached();
  t.later(61*1000);
  assert.equal((await t.mod.readEventsCached()).events[0].id,'e1');
  await settle();await settle();
  assert.equal(t.calls.version,1);
  assert.equal(t.calls.full,1,'no second full read');
  // The copy counts as fresh again for a minute: no further calls.
  t.later(30*1000);
  await t.mod.readEventsCached();
  await settle();
  assert.equal(t.calls.version,1);
  assert.equal(t.calls.full,1);
 }finally{t.restore();}
});

test('when the build time cannot be read, the whole catalogue is loaded',async()=>{
 const t=await setup('version-error',{version:()=>new Response('{"message":"not found"}',{status:404})});
 try{
  await t.mod.readEventsCached();
  t.later(61*1000);
  await t.mod.readEventsCached();
  await settle();await settle();
  assert.equal(t.calls.version,1);
  assert.equal(t.calls.full,2);
 }finally{t.restore();}
});

test('an event page finds a current event in the catalogue and an ended one by its own read',async()=>{
 const ended={id:'abcdef12-0000-4000-8000-000000000001',title:'Beidzies',date_from:'2026-01-10',status:'published',map_visible:true};
 const original=globalThis.fetch;
 const bodies=[];
 globalThis.fetch=async(url,init)=>{
  const u=String(url);
  if(u.endsWith('/rpc/meets_public_ended_event')){bodies.push(JSON.parse(init.body));return Response.json(bodies.at(-1).p_key==='abcdef12'?ended:null);}
  return Response.json({fetchedAt:BUILT[0],events:[{id:'12345678-0000-4000-8000-000000000001',title:'T',date_from:day,status:'published'}]});
 };
 try{
  const mod=await fresh('ended');
  const current=await mod.findPublicEvent({kind:'key',prefix:'12345678'});
  assert.equal(current.ended,false);
  assert.equal(bodies.length,0,'a current event needs no extra read');
  const old=await mod.findPublicEvent({kind:'key',prefix:'abcdef12'});
  assert.equal(old.ended,true);
  assert.equal(old.event.title,'Beidzies');
  assert.equal(old.event.cover_image_url,null);
  assert.deepEqual(bodies.at(-1),{p_key:'abcdef12'});
  assert.equal(await mod.findPublicEvent({kind:'uuid',id:'99999999-0000-4000-8000-000000000001'}),null);
  assert.deepEqual(bodies.at(-1),{p_key:'99999999-0000-4000-8000-000000000001'});
  assert.equal(await mod.findPublicEvent({kind:'other',value:'riga'}),null);
 }finally{globalThis.fetch=original;}
});

test('an ended event read that fails gives no page instead of an error',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async url=>String(url).endsWith('/rpc/meets_public_ended_event')
  ?new Response('{"message":"timeout"}',{status:500})
  :Response.json({fetchedAt:BUILT[0],events:[]});
 try{
  const mod=await fresh('ended-error');
  assert.equal(await mod.findPublicEvent({kind:'key',prefix:'abcdef12'}),null);
 }finally{globalThis.fetch=original;}
});

test('the compact catalogue is read when the database has it, and expands to the same events',async()=>{
 const t=await setup('compact',{
  version:()=>Response.json(BUILT[0]),
  compact:()=>({v:1,fetchedAt:BUILT[0],competitions:[{competition_key:'k',name:'Līga'}],
   fields:['date_from','id','map_visible','status','title'],
   rows:[[day,'c1',null,'published','Spēle'],[day,'c2',false,'published','Slēpts']]})
 });
 try{
  const data=await t.mod.readEventsCached();
  assert.equal(t.calls.compact,1);
  assert.equal(t.calls.full,0);
  assert.deepEqual(data.events.map(e=>e.id),['c1']);
  assert.equal(data.events[0].title,'Spēle');
  assert.equal(data.competitions[0].name,'Līga');
  assert.equal(data.fetchedAt,BUILT[0]);
 }finally{t.restore();}
});

test('expandCompactCatalog rejects anything that is not the compact form',async()=>{
 const {expandCompactCatalog}=await fresh('expand');
 assert.equal(expandCompactCatalog(null),null);
 assert.equal(expandCompactCatalog({events:[]}),null);
 assert.equal(expandCompactCatalog({v:2,fields:[],rows:[]}),null);
 assert.deepEqual(expandCompactCatalog({v:1,fetchedAt:'x',competitions:[],fields:['a','b'],rows:[[1,null]]}).events,[{a:1}]);
});

// The light catalogue: list fields as rows, the description cut to 320 cleaned characters.
const LIGHT_FIELDS=['date_from','description','id','map_visible','sources','status','title'];
const longText='Garš apraksts '+'vārds '.repeat(80);
const lightAt=(fetchedAt,rows)=>({v:1,fetchedAt,competitions:[{competition_key:'k',name:'Līga'}],fields:LIGHT_FIELDS,rows});
const id=n=>String(n).padStart(8,'0')+'-0000-4000-8000-000000000000';
const lightRow=(n,extra={})=>{const e={date_from:day,description:'Īss '+n,id:id(n),map_visible:true,sources:[{source:'a.lv',url:'https://a.lv/'+n}],status:'published',title:'T'+n,...extra};return LIGHT_FIELDS.map(f=>e[f]??null);};

test('the light catalogue is read first and gives list descriptions',async()=>{
 const t=await setup('light',{version:()=>Response.json(BUILT[0]),light:()=>lightAt(BUILT[0],[lightRow(2),lightRow(1,{description:longText.slice(0,320)})])});
 try{
  const data=await t.mod.readEventsCached();
  assert.deepEqual([t.calls.light,t.calls.compact,t.calls.full],[1,0,0]);
  assert.equal(data.fullRecords,false);
  assert.deepEqual(data.events.map(e=>e.id),[id(2),id(1)],'catalogue order as sent');
  const long=data.events[1];
  assert.equal(long.description_more,true);
  assert.ok(long.description.endsWith('…')&&long.description.length<=281);
  assert.equal(data.events[0].description,'Īss 2');
  assert.equal(data.events[0].description_more,false);
  assert.equal(data.events[0].terms,null,'detail fields are empty in the list copy');
  assert.equal(data.competitions[0].name,'Līga');
 }finally{t.restore();}
});

test('a new version brings only the changed rows, merged in catalogue order',async()=>{
 const later=new Date(Date.now()+2*86400000).toISOString().slice(0,10);
 const t=await setup('delta',{
  version:()=>Response.json(BUILT[1]),
  light:()=>lightAt(BUILT[0],[lightRow(1),lightRow(2),lightRow(3)]),
  since:body=>Response.json({v:1,since:body.p_since,fetchedAt:BUILT[1],competitions:null,fields:LIGHT_FIELDS,
   rows:[lightRow(2,{title:'Mainīts',date_from:later}),lightRow(0)],removed:[id(3)]})
 });
 try{
  await t.mod.readEventsCached();
  t.later(61*1000);
  await t.mod.readEventsCached();
  await settle();await settle();await settle();
  assert.deepEqual([t.calls.version,t.calls.since,t.calls.light],[1,1,1],'no second whole read');
  assert.deepEqual(t.calls.bodies.find(([name])=>name==='meets_public_catalog_light_since')[1],{p_since:BUILT[0]});
  const data=await t.mod.readEventsCached();
  assert.deepEqual(data.events.map(e=>e.id),[id(0),id(1),id(2)]);
  assert.equal(data.events[2].title,'Mainīts');
  assert.equal(data.fetchedAt,BUILT[1]);
  assert.equal(data.competitions[0].name,'Līga','unchanged competitions are kept');
 }finally{t.restore();}
});

test('without a usable change list the whole light catalogue is read again',async()=>{
 for(const [name,since] of [['delta-null',()=>Response.json(null)],['delta-fields',body=>Response.json({v:1,since:body.p_since,fetchedAt:BUILT[1],fields:['id'],rows:[],removed:[]})],['delta-error',()=>new Response('{}',{status:500})]]){
  const t=await setup(name,{version:()=>Response.json(BUILT[1]),since,
   light:n=>lightAt(BUILT[n===1?0:1],[lightRow(n)])});
  try{
   await t.mod.readEventsCached();
   t.later(61*1000);
   await t.mod.readEventsCached();
   await settle();await settle();await settle();
   assert.equal(t.calls.light,2,name);
   assert.equal((await t.mod.readEventsCached()).events[0].id,id(2),name);
  }finally{t.restore();}
 }
});

test('a new day in Riga filters the same copy again without reading it',async()=>{
 const t=await setup('new-day',{version:()=>Response.json(BUILT[0]),light:()=>lightAt(BUILT[0],[lightRow(1)])});
 try{
  const first=await t.mod.readEventsCached();
  // Pretend the copy was made on another day.
  first.window.from='2000-01-01';
  t.later(61*1000);
  await t.mod.readEventsCached();
  await settle();await settle();
  const data=await t.mod.readEventsCached();
  assert.notEqual(data.window.from,'2000-01-01');
  assert.deepEqual([t.calls.light,t.calls.since],[1,0]);
 }finally{t.restore();}
});

test('an event page reads the full record of a light event',async()=>{
 const full={id:id(1),title:'T1',description:longText,date_from:day,status:'published',map_visible:true,terms:'Ieeja ar biļetēm'};
 const t=await setup('full-record',{version:()=>Response.json(BUILT[0]),light:()=>lightAt(BUILT[0],[lightRow(1,{description:longText.slice(0,320)})]),
  event:body=>Response.json(body.p_id===id(1)?full:null)});
 try{
  const found=await t.mod.findPublicEvent({kind:'key',prefix:id(1).slice(0,8)});
  assert.equal(found.ended,false);
  assert.equal(found.event.description,longText);
  assert.equal(found.event.terms,'Ieeja ar biļetēm');
  assert.deepEqual(t.calls.bodies.find(([name])=>name==='meets_public_catalog_event')[1],{p_id:id(1)});
  // The list fields alone: no record read.
  const light=await t.mod.findPublicEvent({kind:'uuid',id:id(1)},{full:false});
  assert.equal(light.event.description_more,true);
  assert.equal(t.calls.event,1);
  assert.equal((await t.mod.readPublicEvent(id(1).toUpperCase())).terms,'Ieeja ar biļetēm');
  assert.equal(await t.mod.readPublicEvent(id(9)),null);
 }finally{t.restore();}
});

test('when the full record cannot be read, the page uses the list fields',async()=>{
 const t=await setup('full-record-error',{version:()=>Response.json(BUILT[0]),light:()=>lightAt(BUILT[0],[lightRow(1)]),
  event:()=>new Response('{}',{status:500})});
 try{
  const found=await t.mod.findPublicEvent({kind:'uuid',id:id(1)});
  assert.equal(found.event.title,'T1');
 }finally{t.restore();}
});

test('a share image on a fresh server reads one event, not the catalogue',async()=>{
 const t=await setup('share-image',{version:()=>Response.json(BUILT[0]),light:()=>lightAt(BUILT[0],[lightRow(1)]),
  event:body=>Response.json(body.p_id===id(1)?{id:id(1),title:'T1',date_from:day,status:'published'}:null)});
 try{
  const found=await t.mod.findPublicEvent({kind:'uuid',id:id(1)},{full:false,load:false});
  assert.equal(found.event.title,'T1');
  assert.equal(await t.mod.findPublicEvent({kind:'uuid',id:id(2)},{full:false,load:false}),null);
  assert.deepEqual([t.calls.light,t.calls.compact,t.calls.full],[0,0,0]);
  assert.equal(t.mod.peekEventsCached(),null);
  // With a copy in memory the copy answers.
  await t.mod.readEventsCached();
  await t.mod.findPublicEvent({kind:'uuid',id:id(1)},{full:false,load:false});
  assert.equal(t.calls.event,2);
 }finally{t.restore();}
});

test('the Excel export gets the fields the list leaves out, from the compact form',async()=>{
 const t=await setup('details',{version:()=>Response.json(BUILT[0]),light:()=>lightAt(BUILT[0],[lightRow(1)]),
  compact:()=>({v:1,fetchedAt:BUILT[0],competitions:[],fields:['date_from','description','id','status','terms','title'],rows:[[day,longText,id(1),'published','Noteikumi','T1']]})});
 try{
  await t.mod.readEventsCached();
  const details=await t.mod.readCatalogDetails();
  assert.equal(details.fetchedAt,BUILT[0]);
  assert.equal(details.events[0].id,id(1));
  assert.equal(details.events[0].description,longText);
  assert.equal(details.events[0].terms,'Noteikumi');
  assert.ok(!('title' in details.events[0]),'list fields stay out');
  await t.mod.readCatalogDetails();
  assert.equal(t.calls.compact,1,'kept while the version is the same');
 }finally{t.restore();}
});

test('sortCatalog and applyCatalogDelta keep the database order and reject other copies',async()=>{
 const {sortCatalog,applyCatalogDelta}=await fresh('pure');
 assert.deepEqual(sortCatalog([{id:'b',date_from:'2026-01-02'},{id:'c'},{id:'a',date_from:'2026-01-02'},{id:'z',date_from:'2026-01-01'}]).map(e=>e.id),['z','a','b','c']);
 const source={mode:'light',fetchedAt:BUILT[0],fields:['id','date_from'],competitions:[],events:[{id:'a',date_from:'2026-01-01'}]};
 const delta={v:1,since:BUILT[0],fetchedAt:BUILT[1],competitions:null,fields:['id','date_from'],rows:[['b','2025-12-31']],removed:[]};
 assert.deepEqual(applyCatalogDelta(source,delta).events.map(e=>e.id),['b','a']);
 assert.equal(applyCatalogDelta({...source,mode:'compact'},delta),null);
 assert.equal(applyCatalogDelta(source,{...delta,since:BUILT[1]}),null);
 assert.equal(applyCatalogDelta(source,{...delta,rows:[[null,'2026-01-01']]}),null);
 assert.equal(applyCatalogDelta(source,{...delta,removed:null}),null);
 assert.deepEqual(applyCatalogDelta(source,{...delta,rows:[],removed:['a']}).events,[]);
});

test('page and route bundles of one server share one copy of the catalogue',async()=>{
 const t=await setup('bundle-a',{version:()=>Response.json(BUILT[0]),light:()=>lightAt(BUILT[0],[lightRow(1)])});
 try{
  await t.mod.readEventsCached();
  // A second instance of the module, as another Next.js bundle in the same process has.
  const other=await import('../lib/events-server.js?case=bundle-b');
  assert.equal((await other.readEventsCached()).events[0].id,id(1));
  assert.equal(t.calls.light,1);
 }finally{t.restore();}
});


// An event page on a server without a catalogue copy.
const pageEvent={id:id(5),title:'T5',date_from:day,status:'published',municipality:'Siguldas novads',home_team:'A',away_team:'B',terms:'Noteikumi'};
const pageAnswer=body=>Response.json({v:1,fetchedAt:BUILT[0],event:body.p_key===id(5).slice(0,8)||body.p_key===id(5)?pageEvent:null,fields:LIGHT_FIELDS,
 day:[lightRow(6,{}),lightRow(7,{date_from:'2000-01-01',date_to:'2000-01-01'})],teams:[lightRow(8,{})]});

test('a fresh server reads an event page in one small read, not the catalogue',async()=>{
 const t=await setup('event-page',{version:()=>Response.json(BUILT[0]),light:()=>lightAt(BUILT[0],[lightRow(1)]),page:pageAnswer});
 try{
  const found=await t.mod.findEventForPage({kind:'key',prefix:id(5).slice(0,8)});
  assert.equal(found.event.terms,'Noteikumi');
  assert.equal(found.ended,false);
  assert.deepEqual(found.context.day.map(e=>e.id),[id(6)],'rows outside the window are left out');
  assert.equal(found.context.day[0].description_more,false);
  assert.deepEqual(found.context.teams.map(e=>e.id),[id(8)]);
  assert.deepEqual(t.calls.bodies.find(([n])=>n==='meets_public_event_page')[1].p_key,id(5).slice(0,8));
  assert.deepEqual([t.calls.light,t.calls.full,t.calls.compact],[0,0,0]);
  // Not current: the ended event is read, with no rows.
  const old=await setup('event-page-ended',{version:()=>Response.json(BUILT[0]),page:pageAnswer,ended:()=>({id:id(9),title:'Beidzies',date_from:'2026-01-01',status:'published'})});
  try{
   const ended=await old.mod.findEventForPage({kind:'uuid',id:id(9)});
   assert.equal(ended.ended,true);
   assert.deepEqual(ended.context,{});
  }finally{old.restore();}
  // The same read gives the ended event: no second call.
  let endedCalls=0;
  const one=await setup('event-page-ended-one',{version:()=>Response.json(BUILT[0]),
   page:()=>Response.json({v:1,fetchedAt:BUILT[0],event:null,ended:{id:id(9),title:'Beidzies',date_from:'2026-01-01',status:'published'}}),
   ended:()=>{endedCalls++;return null;}});
  try{
   const ended=await one.mod.findEventForPage({kind:'key',prefix:id(9).slice(0,8)});
   assert.equal(ended.event.title,'Beidzies');
   assert.equal(ended.ended,true);
   assert.equal(endedCalls,0);
   const none=await setup('event-page-none',{version:()=>Response.json(BUILT[0]),page:()=>Response.json({v:1,fetchedAt:BUILT[0],event:null,ended:null})});
   try{assert.equal(await none.mod.findEventForPage({kind:'key',prefix:'abcdef12'}),null);assert.equal(none.calls.light,0);}finally{none.restore();}
  }finally{one.restore();}
 }finally{t.restore();}
});

test('with a catalogue copy, or before the migration, the page reads as before',async()=>{
 const t=await setup('event-page-copy',{version:()=>Response.json(BUILT[0]),light:()=>lightAt(BUILT[0],[lightRow(5)]),page:pageAnswer,
  event:body=>Response.json(body.p_id===id(5)?{id:id(5),title:'T5',date_from:day,status:'published'}:null)});
 try{
  await t.mod.readEventsCached();
  const found=await t.mod.findEventForPage({kind:'key',prefix:id(5).slice(0,8)});
  assert.equal(found.context,undefined);
  assert.equal(t.calls.page,0);
 }finally{t.restore();}
 const m=await setup('event-page-missing',{version:()=>Response.json(BUILT[0]),light:()=>lightAt(BUILT[0],[lightRow(5)]),
  event:body=>Response.json(body.p_id===id(5)?{id:id(5),title:'T5',date_from:day,status:'published'}:null)});
 try{
  const found=await m.mod.findEventForPage({kind:'key',prefix:id(5).slice(0,8)});
  assert.equal(found.event.title,'T5');
  assert.equal(m.calls.page,1,'tried once');
  assert.equal(m.calls.light,1,'then the catalogue, as before');
 }finally{m.restore();}
});

test('the site index is read from the production site and kept for five minutes',async()=>{
 const before=process.env.SITE_INDEX_ORIGIN;
 process.env.SITE_INDEX_ORIGIN='https://example.test/';
 const t=await setup('site-index',{version:()=>Response.json(BUILT[0]),index:()=>Response.json({v:1,fetchedAt:BUILT[0],listings:['/pasakumi/k/sports'],competitions:['Līga']})});
 try{
  const index=await t.mod.readSiteIndex();
  assert.ok(index.listings.has('/pasakumi/k/sports'));
  assert.ok(index.competitions.has('Līga'));
  await t.mod.readSiteIndex();
  assert.equal(t.calls.index,1);
  assert.ok(t.calls.bodies.some(([n])=>n===undefined));
  t.later(5*60*1000+1);
  await t.mod.readSiteIndex();
  assert.equal(t.calls.index,2);
 }finally{t.restore();if(before===undefined)delete process.env.SITE_INDEX_ORIGIN;else process.env.SITE_INDEX_ORIGIN=before;}
 delete process.env.SITE_INDEX_ORIGIN;
 const n=await setup('site-index-none',{version:()=>Response.json(BUILT[0])});
 try{assert.equal(await n.mod.readSiteIndex(),null);assert.equal(n.calls.index,0);}finally{n.restore();}
});

test('after about 1.5 MB of single pages a server reads the catalogue instead',async()=>{
 const big={...pageEvent,description:'x'.repeat(600_000)};
 const t=await setup('event-page-budget',{version:()=>Response.json(BUILT[0]),light:()=>lightAt(BUILT[0],[lightRow(5)]),
  page:()=>Response.json({v:1,fetchedAt:BUILT[0],event:big,fields:LIGHT_FIELDS,day:[],teams:[]}),
  event:body=>Response.json(body.p_id===id(5)?{id:id(5),title:'T5',date_from:day,status:'published'}:null)});
 try{
  for(let i=0;i<3;i++)assert.ok((await t.mod.findEventForPage({kind:'key',prefix:id(5).slice(0,8)})).context);
  assert.equal(t.calls.light,0);
  const found=await t.mod.findEventForPage({kind:'key',prefix:id(5).slice(0,8)});
  assert.equal(found.context,undefined);
  assert.deepEqual([t.calls.page,t.calls.light],[3,1]);
 }finally{t.restore();}
});

// Form v2 as meets_private.light_catalog_v2 writes it: every field with a dictionary holds
// the value's number (1, 2, ...; 0 for null); sources as [number of the name, url].
function toV2(payload,dictOf=f=>f==='id'||f==='title'?null:f==='sources'?'source':f){
 const enc=payload.fields.map(dictOf),dicts={},index={};
 const number=(name,value)=>{
  if(value===null||value===undefined)return 0;
  const key=JSON.stringify(value);
  (dicts[name]??=[]);(index[name]??=new Map());
  if(!index[name].has(key)){dicts[name].push(value);index[name].set(key,dicts[name].length);}
  return index[name].get(key);
 };
 const rows=payload.rows.map(row=>row.map((cell,i)=>{
  if(!enc[i])return cell;
  if(payload.fields[i]==='sources')return cell.map(s=>s&&typeof s==='object'&&!Array.isArray(s)&&typeof s.source==='string'&&'url' in s&&Object.keys(s).length===2?[number('source',s.source),s.url]:s);
  return number(enc[i],cell);
 }));
 return {...payload,v:2,dicts,enc,rows};
}

test('form v2 expands to the same events as form v1',async()=>{
 const {expandCompactCatalog}=await fresh('v2-expand');
 const rows=[
  lightRow(1),
  lightRow(2,{map_visible:false,description:'',sources:[]}),
  lightRow(3,{sources:[{source:'a.lv',url:'https://a.lv/x'},{source:'b.lv',url:null},{url:'https://c.lv'},'x',{source:'d.lv',url:'u',extra:1}]}),
  lightRow(4,{description:null,status:'published',date_from:day}),
  lightRow(5,{description:'Īss 1'})
 ];
 // As Postgres writes a jsonb source: the shorter key first ({url, source}).
 const db=list=>list.map(s=>s&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).length===2&&'source' in s&&'url' in s?{url:s.url,source:s.source}:s);
 const si=LIGHT_FIELDS.indexOf('sources');
 const v1=lightAt(BUILT[0],rows.map(r=>r.map((c,i)=>i===si?db(c):c))),v2=toV2(v1);
 assert.ok(JSON.stringify(v2).length<JSON.stringify(v1).length*1.2);
 const a=expandCompactCatalog(v1),b=expandCompactCatalog(v2);
 assert.equal(JSON.stringify(b),JSON.stringify(a));
 // Decoded values are copies: changing one event does not change another.
 b.events[0].sources[0].url='changed';
 assert.equal(expandCompactCatalog(v2).events[0].sources[0].url,'https://a.lv/1');
 // A number without a value, or a missing dictionary list, is not this form.
 assert.equal(expandCompactCatalog({...v2,rows:[...v2.rows,v2.rows[0].map((c,i)=>v2.enc[i]&&v2.fields[i]!=='sources'?99:c)]}),null);
 assert.equal(expandCompactCatalog({...v2,enc:v2.enc.slice(1)}),null);
 assert.equal(expandCompactCatalog({...v2,v:3}),null);
});

test('the server reads form v2 first, its changes in v2, and form v1 while the database lacks v2',async()=>{
 const t=await setup('v2-read',{version:()=>Response.json(BUILT[1]),
  light2:()=>toV2(lightAt(BUILT[0],[lightRow(1),lightRow(2)])),
  since2:body=>Response.json(toV2({v:1,since:body.p_since,fetchedAt:BUILT[1],competitions:null,fields:LIGHT_FIELDS,rows:[lightRow(2,{title:'Jauns'})],removed:[id(1)]}))});
 try{
  const first=await t.mod.readEventsCached();
  assert.deepEqual(first.events.map(e=>e.title),['T1','T2']);
  assert.deepEqual([t.calls.light2,t.calls.light],[1,0]);
  t.later(61_000);await t.mod.readEventsCached();await settle();await settle();
  const next=await t.mod.readEventsCached();
  assert.deepEqual(next.events.map(e=>e.title),['Jauns']);
  assert.deepEqual([t.calls.since2,t.calls.since,t.calls.light2],[1,0,1]);
 }finally{t.restore();}
 const old=await setup('v2-missing',{version:()=>Response.json(BUILT[1]),light:()=>lightAt(BUILT[0],[lightRow(1)]),
  since:body=>Response.json({v:1,since:body.p_since,fetchedAt:BUILT[1],competitions:null,fields:LIGHT_FIELDS,rows:[lightRow(1,{title:'Jauns'})],removed:[]})});
 try{
  assert.equal((await old.mod.readEventsCached()).events[0].title,'T1');
  assert.deepEqual([old.calls.light2,old.calls.light],[1,1]);
  old.later(61_000);await old.mod.readEventsCached();await settle();await settle();
  assert.equal((await old.mod.readEventsCached()).events[0].title,'Jauns');
  // A copy read in form v1 asks for its changes in v1.
  assert.deepEqual([old.calls.since2,old.calls.since],[0,1]);
 }finally{old.restore();}
});

// New instances read the light catalogue through the CDN (/api/catalogue-light) and catch up
// with the changes since; Supabase sends the version and the changes only.
async function withCdn(name,options,check){
 const before=process.env.SITE_INDEX_ORIGIN;
 process.env.SITE_INDEX_ORIGIN='https://example.test';
 const t=await setup(name,options);
 try{await check(t);}
 finally{t.restore();if(before===undefined)delete process.env.SITE_INDEX_ORIGIN;else process.env.SITE_INDEX_ORIGIN=before;}
}
const cdnCopy=(at,rows)=>()=>Response.json(toV2(lightAt(at,rows)));

test('a new instance reads the light catalogue through the CDN when it is current',async()=>{
 await withCdn('cdn-same',{version:()=>Response.json(BUILT[0]),cdn:cdnCopy(BUILT[0],[lightRow(1),lightRow(2)])},async t=>{
  const data=await t.mod.readEventsCached();
  assert.deepEqual(data.events.map(e=>e.title),['T1','T2']);
  assert.equal(data.fullRecords,false);
  assert.deepEqual([t.calls.cdn,t.calls.version,t.calls.light2,t.calls.since2,t.calls.full],[1,1,0,0,0]);
  // Later refreshes work on the copy as before: changes only.
  t.later(61_000);await t.mod.readEventsCached();await settle();await settle();
  assert.deepEqual([t.calls.cdn,t.calls.version,t.calls.light2],[1,2,0]);
 });
});

test('an older CDN copy is brought up to date with the changes since its build time',async()=>{
 await withCdn('cdn-delta',{version:()=>Response.json(BUILT[1]),cdn:cdnCopy(BUILT[0],[lightRow(1),lightRow(2),lightRow(3)]),
  since2:body=>Response.json(toV2({v:1,since:body.p_since,fetchedAt:BUILT[1],competitions:null,fields:LIGHT_FIELDS,rows:[lightRow(2,{title:'Jauns'})],removed:[id(3)]}))},async t=>{
  const data=await t.mod.readEventsCached();
  assert.deepEqual(data.events.map(e=>e.title),['T1','Jauns']);
  assert.equal(data.fetchedAt,BUILT[1]);
  assert.deepEqual([t.calls.cdn,t.calls.since2,t.calls.light2],[1,1,0]);
  const [,body]=t.calls.bodies.find(([n])=>n==='meets_public_catalog_light_since_v2');
  assert.equal(body.p_since,BUILT[0]);
 });
});

test('the catalogue is read from Supabase when the CDN copy cannot be had or caught up',async()=>{
 const supabase=()=>toV2(lightAt(BUILT[1],[lightRow(9)]));
 // The changes since the copy are no longer kept (the database answers null).
 await withCdn('cdn-no-delta',{version:()=>Response.json(BUILT[1]),cdn:cdnCopy(BUILT[0],[lightRow(1)]),since2:()=>Response.json(null),light2:supabase},async t=>{
  assert.deepEqual((await t.mod.readEventsCached()).events.map(e=>e.title),['T9']);
  assert.deepEqual([t.calls.cdn,t.calls.since2,t.calls.light2],[1,1,1]);
 });
 // The CDN or the site does not answer.
 await withCdn('cdn-down',{version:()=>Response.json(BUILT[1]),light2:supabase},async t=>{
  assert.deepEqual((await t.mod.readEventsCached()).events.map(e=>e.title),['T9']);
  assert.deepEqual([t.calls.cdn,t.calls.light2],[1,1]);
 });
 // A copy newer than the version the database gives is not trusted.
 await withCdn('cdn-newer',{version:()=>Response.json(BUILT[0]),cdn:cdnCopy(BUILT[1],[lightRow(1)]),light2:()=>toV2(lightAt(BUILT[0],[lightRow(9)]))},async t=>{
  assert.deepEqual((await t.mod.readEventsCached()).events.map(e=>e.title),['T9']);
  assert.deepEqual([t.calls.since2,t.calls.light2],[0,1]);
 });
 // The version cannot be read: the CDN read is let go and Supabase is read as before.
 let signal=null;
 await withCdn('cdn-no-version',{version:()=>new Response('{}',{status:500}),cdn:(n,init)=>{signal=init.signal;return Response.json(toV2(lightAt(BUILT[0],[lightRow(1)])));},light2:supabase},async t=>{
  assert.deepEqual((await t.mod.readEventsCached()).events.map(e=>e.title),['T9']);
  assert.equal(t.calls.light2,1);
  assert.equal(signal?.aborted,true);
 });
});

test('without the site address (previews, local builds) the CDN is not read',async()=>{
 delete process.env.SITE_INDEX_ORIGIN;
 const t=await setup('cdn-none',{version:()=>Response.json(BUILT[0]),cdn:cdnCopy(BUILT[0],[lightRow(1)]),light2:()=>toV2(lightAt(BUILT[0],[lightRow(9)]))});
 try{
  assert.deepEqual((await t.mod.readEventsCached()).events.map(e=>e.title),['T9']);
  assert.deepEqual([t.calls.cdn,t.calls.version],[0,0]);
 }finally{t.restore();}
});
