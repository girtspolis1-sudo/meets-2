import test from 'node:test';
import assert from 'node:assert/strict';
import {LIST_FIELDS,LIST_DESCRIPTION_CHARS,calendarDescription,decodeCatalog,encodeCatalog,listEvent,listDescription,catalogEtag,sameEtag} from '../lib/catalog-wire.js';
import {publicEvent} from '../lib/catalog.js';

const longText='Vārds '.repeat(120).trim();
const full=publicEvent({
 id:'e1',title:'Basketbols: VEF Rīga — Ventspils',description:'<p>'+longText+'</p>',terms:'Ieeja ar biļetēm',
 location_note:'Ieeja no sētas',date_from:'2026-11-02',time_from:'19:00:00',status:'published',
 latitude:56.95,longitude:24.1,tags:['Sports'],sources:[{source:'LBL',url:'https://example.lv/spele'}]
});

test('list form keeps list fields, drops detail-only fields and shortens the description',()=>{
 const row=listEvent(full);
 assert.deepEqual(Object.keys(row).filter(k=>k!=='description_more').sort(),[...LIST_FIELDS].sort());
 assert.equal('terms' in row,false);
 assert.equal('location_note' in row,false);
 assert.equal(row.description_more,true);
 assert.ok(row.description.length<=LIST_DESCRIPTION_CHARS+1);
 assert.ok(row.description.endsWith('…'));
 assert.equal(row.description.includes('<p>'),false);
});

test('short descriptions are kept whole and not flagged',()=>{
 const row=listEvent({...full,description:'Īss apraksts.'});
 assert.equal(row.description,'Īss apraksts.');
 assert.equal(row.description_more,undefined);
});

test('encode → decode round-trips the list fields',()=>{
 const wire=encodeCatalog({events:[full,{...full,id:'e2',description:null,tags:null,sources:null}],competitions:[{competition_key:'lbl',name:'LBL'}],fetchedAt:'x',window:{from:'2026-11-02',to:'2027-02-02'}});
 assert.equal(wire.v,2);
 assert.equal(wire.rows.length,2);
 const back=decodeCatalog(JSON.parse(JSON.stringify(wire)));
 assert.equal(back.total,2);
 assert.equal(back.events[0].title,full.title);
 assert.equal(back.events[0].latitude,56.95);
 assert.deepEqual(back.events[0].sources,full.sources);
 assert.equal(back.events[0].description_more,true);
 assert.deepEqual(back.events[1].tags,[]);
 assert.deepEqual(back.events[1].sources,[]);
 assert.equal(back.events[1].description_more,false);
 assert.deepEqual(back.window,{from:'2026-11-02',to:'2027-02-02'});
});

test('list form is much smaller than the full records',()=>{
 const events=Array.from({length:200},(_,i)=>({...full,id:'e'+i}));
 const before=JSON.stringify({events}).length;
 const after=JSON.stringify(encodeCatalog({events})).length;
 assert.ok(after<before*0.5,`list ${after} vs full ${before}`);
});

test('decode accepts the old object form and rejects garbage',()=>{
 assert.deepEqual(decodeCatalog({events:[]}).events,[]);
 assert.equal(decodeCatalog({v:99,rows:[]}),null);
 assert.equal(decodeCatalog(null),null);
});

test('calendar description points to the event page when shortened',()=>{
 const row={...listEvent(full),id:'9847198c-66d5-4bd1-8f2e-3b2f3a86bb51'};
 // The event address carries the name and the first 8 characters of the id.
 assert.match(calendarDescription(row,'https://meets.lv'),/Pilns apraksts: https:\/\/meets\.lv\/pasakumi\/[a-z0-9-]+-9847198c$/);
 assert.equal(calendarDescription({id:'x',description:'Īss.'}),'Īss.');
});

test('the list keeps each source once, with its first link',()=>{
 const row=listEvent({id:'1',title:'A',sources:[{source:'ljbl.basket.lv',url:'https://ljbl.basket.lv/a'},{source:'ljbl.basket.lv',url:'https://ljbl.basket.lv/a?~w=long'},{source:'lff.lv',url:'https://lff.lv/x'}]});
 assert.deepEqual(row.sources,[{source:'ljbl.basket.lv',url:'https://ljbl.basket.lv/a'},{source:'lff.lv',url:'https://lff.lv/x'}]);
});

test('the catalogue version is its build time, and a matching If-None-Match is recognised',()=>{
 const etag=catalogEtag({fetchedAt:'2026-11-29T06:00:00.000Z'});
 assert.match(etag,/^W\/"c\d+-[0-9a-z]+"$/);
 assert.notEqual(catalogEtag({fetchedAt:'2026-11-29T06:00:00.000Z'},true),etag);
 assert.equal(catalogEtag({}),'');
 assert.equal(sameEtag(etag,etag),true);
 assert.equal(sameEtag('"x", '+etag.slice(2),etag),true);
 assert.equal(sameEtag('W/"other"',etag),false);
 assert.equal(sameEtag('',etag),false);
});

// The light server catalogue cleans and cuts descriptions in Postgres (tags and runs of
// JavaScript's \s characters to one space, btrim, left(…, 320) characters).
// The list built from it must be the list built from the full description.
function databaseCut(text){
 const clean=String(text||'').replace(/<[^>]*>/g,' ').replace(/[\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+/g,' ').replace(/^ +| +$/g,'');
 return clean?Array.from(clean).slice(0,320).join(''):null;
}
test('a description cut by the database gives the same list description',()=>{
 const word='vārds ';
 const cases=[
  null,'','Īss apraksts',' <b>Treknraksts</b>  un\n\nrindas ',
  word.repeat(46).trim(),word.repeat(47).trim(),word.repeat(48).trim(),word.repeat(200),
  'A'.repeat(279),'A'.repeat(280),'A'.repeat(281),'A'.repeat(400),
  ('Teksts ar nedalāmām atstarpēm '.repeat(20)),
  '<p>'+'<span>x</span> '.repeat(300)+'</p>',
  'Ziema 🎄 '+word.repeat(60),
  ' \t'+word.repeat(50)+'<br/>'+'beigas'
 ];
 for(const text of cases){
  const full=listEvent({id:'x',description:text});
  const fromDatabase=listDescription(databaseCut(text));
  const light=listEvent({id:'x',description:fromDatabase.description,description_more:fromDatabase.more});
  assert.deepEqual([light.description,light.description_more??null],[full.description,full.description_more??null],JSON.stringify(text).slice(0,40));
 }
});

test('a light record already in list form keeps its description and flag',()=>{
 const row=listEvent({id:'x',description:'Sākums…',description_more:true});
 assert.equal(row.description,'Sākums…');
 assert.equal(row.description_more,true);
 assert.deepEqual(listDescription('<i>a</i>  b'),{description:'a b',more:false});
 assert.equal(listDescription('x '.repeat(LIST_DESCRIPTION_CHARS)).more,true);
});

test('the light server catalogue has every list field and matches its migration',async()=>{
 const fs=await import('node:fs');
 const {LIGHT_FIELDS}=await import('../lib/catalog-wire.js');
 // cover_image_url is made on the server from cover_image_path.
 for(const field of LIST_FIELDS.filter(f=>f!=='cover_image_url'))assert.ok(LIGHT_FIELDS.includes(field),field+' is in the light catalogue');
 const dir=new URL('../supabase/migrations/',import.meta.url);
 const latest=fs.readdirSync(dir).sort().reverse().map(f=>fs.readFileSync(new URL(f,dir),'utf8'))
  .find(sql=>sql.includes('function meets_private.light_catalog_fields'));
 const sqlFields=latest.match(/light_catalog_fields\(\)[\s\S]*?array\[([\s\S]*?)\]::text\[\]/)[1].match(/'([a-z_]+)'/g).map(f=>f.slice(1,-1));
 assert.deepEqual(sqlFields,LIGHT_FIELDS);
 // Every field has its own expression in the row builder, in the same order.
 const rows=latest.match(/function meets_private\.light_catalog_rows[\s\S]*?array_to_json\(array\[([\s\S]*?)\]\)::text as row_text/)[1];
 const order=[...rows.matchAll(/e->>?'([a-z_]+)'/g)].map(m=>m[1]).filter((f,i,a)=>a.indexOf(f)===i&&f!=='source');
 assert.deepEqual(order,LIGHT_FIELDS);
});

test('form v2 of the light catalogue names a dictionary for every light field, by position',async()=>{
 const fs=await import('node:fs');
 const {LIGHT_FIELDS}=await import('../lib/catalog-wire.js');
 const dir=new URL('../supabase/migrations/',import.meta.url);
 const latest=fs.readdirSync(dir).sort().reverse().map(f=>fs.readFileSync(new URL(f,dir),'utf8'))
  .find(sql=>sql.includes('function meets_private.light_catalog_dicts'));
 const names=latest.match(/light_catalog_dicts\(\)[\s\S]*?array\[([\s\S]*?)\]::text\[\]/)[1].split(',').map(x=>x.trim()).map(x=>x==='null'?null:x.slice(1,-1));
 assert.equal(names.length,LIGHT_FIELDS.length);
 const shared={home_team:'team',away_team:'team',date_from:'date',date_to:'date',time_from:'time',time_to:'time',sources:'source'};
 assert.deepEqual(names,LIGHT_FIELDS.map(f=>f==='id'||f==='title'?null:shared[f]||f));
 // The encoder reads each row cell by its position and puts it in that field's dictionary.
 const body=latest.match(/function meets_private\.light_catalog_v2[\s\S]*?\$function\$([\s\S]*?)\$function\$/)[1];
 const cells=[...body.matchAll(/\('([a-z_]+)', ev\.r->(\d+)\)/g)],lookups=[...body.matchAll(/mp\."([a-z_]+)"->>\(ev\.r->(\d+)\)/g)];
 const encoded=names.filter(Boolean).length-1;   // all but sources
 assert.deepEqual([cells.length,lookups.length],[encoded,encoded]);
 for(const [, name, at] of cells)assert.equal(names[Number(at)],name,'cell '+at);
 for(const [, name, at] of lookups)assert.equal(names[Number(at)],name,'row cell '+at);
 assert.match(body,new RegExp(`ev\\.r->${LIGHT_FIELDS.indexOf('sources')}\\b`));
});

