import test from 'node:test';
import assert from 'node:assert/strict';
import {eventSharePath,eventShareUrl,eventShareTargets,listActionEvent,LIST_ACTION_FIELDS,nearbyMapPath,officialEventUrl} from '../lib/event-sharing.js';
import {icsContent} from '../lib/meets-personal.js';
const event={id:'9847198c-66d5-4bd1-8f2e-3b2f3a86bb51',title:'MEETS koncerts & draugi'};
test('individual share links are safe and do not expose account or location parameters',()=>{
 // Name plus the first 8 characters of the id; nothing else from the page or account.
 assert.equal(eventSharePath(event),'/pasakumi/meets-koncerts-draugi-9847198c');
 assert.equal(eventShareUrl(event,'https://meets.lv'), 'https://meets.lv/pasakumi/meets-koncerts-draugi-9847198c');
 assert.equal(eventSharePath({id:'invalid'}),'/pasakumi');
});
test('social links use properly encoded public event URL',()=>{
 const url=eventShareUrl(event);
 const targets=eventShareTargets(event,url);
 assert.equal(new URL(targets.whatsapp).searchParams.get('text'),'MEETS koncerts & draugi '+url);
 assert.equal(new URL(targets.telegram).searchParams.get('url'),url);
 assert.equal(new URL(targets.facebook).searchParams.get('u'),url);
 assert.equal(new URL(targets.x).searchParams.get('url'),url);
 assert.ok(targets.messenger.startsWith('fb-messenger://share/'));
});
test('official link only accepts HTTP(S)',()=>{
 assert.equal(officialEventUrl({sources:[{url:'javascript:alert(1)'},{url:'https://example.org/event'}]}),'https://example.org/event');
 assert.equal(officialEventUrl({sources:[]}),null);
});
test('nearby map link centres on the event place with a 20 km circle',()=>{
 assert.equal(nearbyMapPath({latitude:56.65123456,longitude:23.72,attendance_mode:'offline'}),'/karte?lat=56.65123&lon=23.72000&radius=20');
 assert.equal(nearbyMapPath({latitude:null,longitude:23.7}),null);
 assert.equal(nearbyMapPath({latitude:56.6,longitude:23.7,attendance_mode:'online'}),null);
});

test('a list row passes only the fields its calendar and share buttons read',()=>{
 // A light catalogue row as listing pages have it: everything else stays on the server.
 const row={id:'9847198c-66d5-4bd1-8f2e-3b2f3a86bb51',title:'Koncerts; ar, draugiem',date_from:'2027-01-09',date_to:'2027-01-10',time_from:'19:00',time_to:'21:30',
  venue_name:'Kultūras nams',address_raw:'Rīgas iela 1, Cēsis',description:'Īss apraksts',description_more:true,municipality:'Cēsu novads',settlement:'Cēsis',
  sources:[{source:'cesis.lv',url:'https://cesis.lv/x'}],latitude:57.3,longitude:25.27,tags:['mūzika'],primary_category:'music',status:'approved',updated_at:'2026-12-15T06:38:06Z',
  home_team:null,away_team:'',location_precision:'exact'};
 const slim=listActionEvent(row);
 assert.deepEqual(Object.keys(slim).sort(),LIST_ACTION_FIELDS.filter(k=>row[k]!=null&&row[k]!=='').sort());
 assert.equal(icsContent(slim),icsContent(row));
 assert.equal(eventShareUrl(slim,'https://meets.lv'),eventShareUrl(row,'https://meets.lv'));
 assert.deepEqual(eventShareTargets(slim),eventShareTargets(row));
 // Without a time, venue or description the buttons still get what they had.
 const bare={id:'5e0b2c1a-0000-4000-8000-000000000001',title:'Tirdziņš',date_from:'2027-02-01',municipality:'Rīgas valstspilsēta'};
 assert.equal(icsContent(listActionEvent(bare)),icsContent(bare));
 assert.equal(eventShareUrl(listActionEvent(bare)),eventShareUrl(bare));
 assert.deepEqual(listActionEvent(null),{});
});
