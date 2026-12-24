import test from 'node:test';
import assert from 'node:assert/strict';
import {PRICE_LABEL_MAX,euroAmount,priceDetail,priceKind,priceLabel} from '../lib/event-price.js';

// UX audit 24.12.2026, round 3.1: every row of the table.
const TABLE=[
 [{price_status:'paid',price_text:'From 15.50 EUR',price_min:15.5},'no 15,50 €'],
 [{price_status:'paid',price_text:'From 15.50 EUR',price_min:15.5,price_max:25.5},'no 15,50 €'],
 [{price_status:'paid',price_min:15,price_max:15},'15 €'],
 [{price_status:'paid',price_min:9,price_text:'Dalības maksa – 9,00 EUR, maksā uz vietas'},'9 €'],
 [{price_status:'paid',price_min:10,price_max:12},'no 10 €'],
 [{price_status:'mixed',price_text:'From 35 EUR, bez maksas'},'bez maksas vai no 35 €'],
 [{price_status:'paid',price_text:'0.00 eiro'},'Bezmaksas'],
 [{price_status:'unknown',price_text:'8.00 eiro'},'8 €'],
 [{price_status:'paid',price_text:'15€'},'15 €'],
 [{price_status:'paid',price_text:'€309.00'},'309 €'],
 [{price_status:'paid',price_text:'10,00–12.00 €'},'10–12 €'],
 [{price_status:'paid',price_text:'0,75-1,50 Eiro'},'0,75–1,50 €'],
 [{price_status:'paid',price_text:'Biļetes iepriekšpārdošanā un pasākuma dienā pie ieejas'},'Maksas'],
 [{price_status:'free'},'Bezmaksas'],
 [{price_status:'paid'},''],
 [{price_status:'unknown',price_text:'Nav norādīts'},'']
];

test('the price label for each row of the audit table',()=>{
 for(const [event,label] of TABLE){
  const got=priceLabel(event);
  assert.equal(got,label,JSON.stringify(event));
  assert.ok(got.length<=PRICE_LABEL_MAX,got);
  assert.doesNotMatch(got,/from|eur\b|eiro/i,'no English or source words in the label: '+got);
 }
});

test('cents always with two digits, whole euros without',()=>{
 assert.equal(euroAmount(15.5),'15,50');
 assert.equal(euroAmount(15),'15');
 assert.equal(euroAmount('9.00'),'9');
 assert.equal(euroAmount(0.75),'0,75');
 assert.equal(euroAmount(12.999),'13');
});

test('the source text is shown once in the facts only when it says more than the amount',()=>{
 assert.equal(priceDetail({price_text:'From 15.50 EUR'}),'');
 assert.equal(priceDetail({price_text:'8.00 eiro'}),'');
 assert.equal(priceDetail({price_text:'10,00–12.00 €'}),'');
 assert.equal(priceDetail({price_text:'Bez maksas'}),'');
 assert.equal(priceDetail({price_text:'Dalības maksa – 9,00 EUR, maksā uz vietas'}),'Dalības maksa – 9,00 EUR, maksā uz vietas');
 assert.equal(priceDetail({price_text:'From 35 EUR, bez maksas bērniem līdz 7 gadiem'}),'From 35 EUR, bez maksas bērniem līdz 7 gadiem');
 assert.equal(priceDetail({price_text:'Nav norādīts'}),'');
 assert.equal(priceDetail({}),'');
});

test('free or paid as the label shows it',()=>{
 assert.equal(priceKind({price_status:'paid',price_text:'0.00 eiro'}),'free');
 assert.equal(priceKind({price_status:'free'}),'free');
 assert.equal(priceKind({price_status:'paid'}),'paid');
 assert.equal(priceKind({price_status:'unknown',price_text:'8.00 eiro'}),'paid');
 assert.equal(priceKind({price_status:'unknown'}),'');
});
