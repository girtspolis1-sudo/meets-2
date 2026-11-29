import test from 'node:test';
import assert from 'node:assert/strict';
import {LIST_FIELDS,LIST_DESCRIPTION_CHARS,calendarDescription,decodeCatalog,encodeCatalog,listEvent,catalogEtag,sameEtag} from '../lib/catalog-wire.js';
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
