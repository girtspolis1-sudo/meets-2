import test from 'node:test';
import assert from 'node:assert/strict';
import {PHONE_ROWS,dayGroups,phoneSplit} from '../lib/phone-more.js';

const ev=(id,date)=>({id,date_from:date});
const day=(date,n)=>({date,events:Array.from({length:n},(_,i)=>ev(date+'-'+i,date))});

test('whole days while they fit in 30 rows, the rest folds',()=>{
 // /pasakumi/riga on 24.12.2026: 8, 4, 10, 10, 2 … rows a day.
 const groups=[day('2026-12-24',8),day('2026-12-25',4),day('2026-12-26',10),day('2026-12-27',10),day('2026-12-28',2)];
 const {shown,rest,hidden}=phoneSplit(groups);
 assert.deepEqual(shown.map(g=>g.date),['2026-12-24','2026-12-25','2026-12-26']);
 assert.equal(shown.reduce((n,g)=>n+g.events.length,0),22);
 assert.deepEqual(rest.map(g=>g.date),['2026-12-27','2026-12-28']);
 assert.equal(hidden,12);
 assert.ok(rest.every(g=>!g.continued));
});

test('a first day longer than 30 rows shows its first 30, and its rest continues folded',()=>{
 const {shown,rest,hidden}=phoneSplit([day('2026-12-24',61),day('2026-12-25',4)]);
 assert.equal(shown.length,1);
 assert.equal(shown[0].events.length,PHONE_ROWS);
 assert.equal(rest[0].date,'2026-12-24');
 assert.equal(rest[0].continued,true);
 assert.equal(rest[0].events.length,31);
 assert.equal(hidden,35);
 // No row is lost or repeated.
 const ids=[...shown,...rest].flatMap(g=>g.events.map(e=>e.id));
 assert.equal(new Set(ids).size,65);
});

test('a short list folds nothing',()=>{
 assert.deepEqual(phoneSplit([day('2026-12-24',5),day('2026-12-25',25)]).hidden,0);
 assert.deepEqual(phoneSplit([]),{shown:[],rest:[],hidden:0});
 assert.deepEqual(phoneSplit(null),{shown:[],rest:[],hidden:0});
});

test('a flat list is grouped by consecutive days, running events under the first day',()=>{
 const groups=dayGroups([ev('a','2026-12-20'),ev('b','2026-12-24'),ev('c','2026-12-24'),ev('d','2026-12-26')],'2026-12-24');
 assert.deepEqual(groups.map(g=>[g.date,g.events.map(e=>e.id).join('')]),[['2026-12-24','abc'],['2026-12-26','d']]);
 assert.deepEqual(dayGroups(null),[]);
});
