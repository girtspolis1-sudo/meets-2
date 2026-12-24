import test from 'node:test';
import assert from 'node:assert/strict';
import {cardArt,cardCategory,cardDate,cardDescription,cardImage,cardLocation,cardPlace,meaningfulCategory} from '../lib/discovery-card.js';
import {priceLabel as cardPrice} from '../lib/event-price.js';

test('card keeps real event title, category and location',()=>{
 const event={title:'Pasākums Rīgā',event_type:'concert',venue_name:'Kultūras pils',date_from:'2026-11-02',time_from:'19:00'};
 assert.match(cardCategory(event),/Mūzika/);
 assert.equal(cardLocation(event),'Kultūras pils');
 assert.match(cardDate(event),/2026/);
 assert.match(cardDate(event),/19:00/);
});
test('price labels are grounded and do not invent price',()=>{
 assert.equal(cardPrice({price_status:'free'}),'Bezmaksas');
 assert.equal(cardPrice({price_status:'paid',price_min:8,price_max:15}),'no 8 €');
 assert.equal(cardPrice({price_status:'paid',price_min:12,price_max:12}),'12 €');
 assert.equal(cardPrice({price_status:'unknown'}),'');
});
test('missing image returns empty and content is condensed',()=>{
 assert.equal(cardImage({}), '');
 assert.equal(cardImage({cover_image_url:'javascript:alert(1)'}),'');
 assert.equal(cardImage({cover_image_url:'https://example.com/event.jpg'}),'https://example.com/event.jpg');
 assert.equal(cardDescription({description:'Pirmais  <strong>otrais</strong>   trešais'}),'Pirmais otrais trešais');
});
test('standard picture follows the event group',()=>{
 assert.deepEqual(cardArt({event_type:'concert'}),{palette:'karmins',icon:'note'});
 assert.deepEqual(cardArt({event_type:'sports_match'}),{palette:'priede',icon:'ball'});
 assert.deepEqual(cardArt({event_type:'exhibition'}),{palette:'tinte',icon:'frame'});
 assert.deepEqual(cardArt({event_type:'workshop'}),{palette:'slate',icon:'bulb'});
 assert.deepEqual(cardArt({}),{palette:'tinte',icon:'spark'});
});

test('card place: venue, town, and the country outside Latvia',()=>{
 assert.equal(cardPlace({venue_name:'Kultūras pils',municipality:'Ogres novads',country_code:'LV'}),'Kultūras pils, Ogres novads');
 assert.equal(cardPlace({venue_name:'Teater TEMUFI',settlement:'Vīlande',country_code:'EE'}),'Teater TEMUFI, Vīlande, Igaunija');
 assert.equal(cardPlace({venue_name:'Loftas',country_code:'LT'}),'Loftas, Lietuva');
 assert.equal(cardPlace({}),'Vieta nav norādīta');
});

test('categories that say nothing are not shown under the address',()=>{
 for(const v of ['Dažādi','Pasākums','Pasākumi','Cits','Citi pasākumi','citi notikumi'])assert.equal(meaningfulCategory(v),'',v);
 assert.equal(meaningfulCategory('Dažādi','Koncerts'),'Koncerts');
 assert.equal(meaningfulCategory('Izstāde'),'Izstāde');
 assert.equal(meaningfulCategory(null,undefined),'');
});
