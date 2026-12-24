import test from 'node:test';
import assert from 'node:assert/strict';
import {HIGHLIGHT_Z,PIN_HOVER_Z,pinStartKey,pinZOffsets} from '../lib/map-pin-order.js';

test('sooner events get a higher pin offset, by date then time', ()=>{
 const today='2026-11-30';
 const keys=[
  pinStartKey({date_from:'2026-12-04',time_from:'19:00:00'},today),
  pinStartKey({date_from:'2026-12-01',time_from:'18:00:00'},today),
  pinStartKey({date_from:'2026-12-01',time_from:'10:30:00'},today),
  pinStartKey({date_from:'2026-12-01'},today),
  pinStartKey({date_from:'2026-11-20',time_from:'09:00:00'},today)
 ];
 assert.deepEqual(keys,['2026-12-04T19:00','2026-12-01T18:00','2026-12-01T10:30','2026-12-01T24:00','2026-11-30T09:00']);
 const z=pinZOffsets(keys);
 assert.ok(z[4]>z[2]&&z[2]>z[1]&&z[1]>z[3]&&z[3]>z[0]);
 assert.ok(Math.max(...z)<PIN_HOVER_Z);
 assert.deepEqual(pinZOffsets(['a','a']),[10000,10000]);
});

test('national teams and finals sit above the other pins, under a hovered one',()=>{
 // About a year of days with several start times each: still under the highlight lift.
 const keys=[];
 for(let d=0;d<365;d++)for(const t of ['10:00','12:00','14:00','16:00','18:00','19:00','20:00','24:00'])keys.push('2027-'+String(d).padStart(3,'0')+'T'+t);
 const z=pinZOffsets(keys);
 assert.ok(Math.max(...z)<HIGHLIGHT_Z);
 assert.ok(HIGHLIGHT_Z+Math.max(...z)<PIN_HOVER_Z);
 assert.ok(HIGHLIGHT_Z+Math.min(...z)>Math.max(...z));
});
