import test from 'node:test';
import assert from 'node:assert/strict';
import {brandFacts,brandFactsLine,eventCountLabel} from '../lib/brand-facts.js';
import {MUNICIPALITIES} from '../lib/lv-municipalities.js';

test('the event count never claims more than the catalogue holds',()=>{
 assert.equal(eventCountLabel(3408),'3000+');
 assert.equal(eventCountLabel(3000),'3000+');
 assert.equal(eventCountLabel(2999),'2900+');
 assert.equal(eventCountLabel(140),'100+');
 assert.equal(eventCountLabel(42),'42');
 assert.equal(eventCountLabel(0),'');
});

test('only coming events that are things to do are counted',()=>{
 const events=[
  {date_from:'2026-12-01',municipality:'Cēsu novads',event_type:'concert'},
  {date_from:'2026-11-01',date_to:'2026-12-31',municipality:'Rīgas valstspilsēta',event_type:'exhibition'},
  {date_from:'2026-11-01',municipality:'Cēsu novads',event_type:'concert'},
  {date_from:'2026-12-02',municipality:'Cēsu novads',event_type:'government',title:'Domes sēde'}
 ];
 assert.deepEqual(brandFacts(events,'2026-11-30'),{count:2,municipalities:2});
});

test('"visos 43" only when every local government has an event',()=>{
 assert.deepEqual(brandFactsLine({count:3408,municipalities:MUNICIPALITIES.length}),{events:'3000+',places:'visos 43 novados un valstspilsētās'});
 assert.deepEqual(brandFactsLine({count:3408,municipalities:41}),{events:'3000+',places:'41 novados un valstspilsētās'});
 assert.equal(brandFactsLine({count:50,municipalities:5}),null);
});
