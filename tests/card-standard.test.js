import test from 'node:test';
import assert from 'node:assert/strict';
import {LUCIDE,cardCategoryInfo,cardTopic} from '../lib/card-standard.js';
import {HOME_CATEGORY_FILTERS,HOME_GROUP_KEYS} from '../lib/home-category-filters.js';

const FILTERS=HOME_GROUP_KEYS.map(k=>HOME_CATEGORY_FILTERS[k].title);

test('the chip always shows one of the 8 home filters or "Pasākums"',()=>{
 const samples=[
  {event_type:'sports_match',primary_category:'Basketbols',title:'BK Saldus – Kandavas Anzāģe/Turība'},
  {event_type:'concert',primary_category:'Koncerts',title:'Koncerts'},
  {title:'Domes sēde'},
  {title:'Pirmās Adventa sveces iedegšana',primary_category:'Ziemassvētki'},
  {title:'Kaut kas',primary_category:''}
 ];
 for(const e of samples){
  const info=cardCategoryInfo(e);
  assert.ok([...FILTERS,'Pasākums'].includes(info.label),info.label);
  assert.ok(LUCIDE[info.icon],info.icon);
 }
});
test('sports keep the sport on the meta line, not on the chip',()=>{
 const e={event_type:'sports_match',primary_category:'Florbols',title:'FBK Baloži – Kuldīga NSS/Linde Grupa'};
 assert.equal(cardCategoryInfo(e).label,'Sports');
 assert.equal(cardTopic(e),'Florbols');
});
test('council meetings belong to "Tikšanās un kopiena"',()=>{
 assert.equal(cardCategoryInfo({title:'Domes sēde'}).label,'Tikšanās un kopiena');
});
test('a theme found in the title fills in a missing group',()=>{
 assert.equal(cardCategoryInfo({title:'Ziemassvētku tirdziņš',primary_category:'Pasākums'}).label,'Tirdziņi un svētki');
 assert.equal(cardCategoryInfo({title:'Vingrošana',primary_category:'Sports, aktīvā atpūta'}).label,'Aktīvā atpūta un labsajūta');
});
