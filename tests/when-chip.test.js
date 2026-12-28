import test from 'node:test';
import assert from 'node:assert/strict';
import {datesLabel,whenChipView,whenEvent,WHEN_FIELDS} from '../lib/when-chip.js';
import {liveBadge,shortDate,whenLabel} from '../lib/map-nearby.js';
import {eventTerm} from '../lib/event-term.js';
import {isBackgroundLong,isLastDays} from '../lib/event-duration.js';

// Rows like the light catalogue's: one-day, timed, multi-day, long exhibitions, no time.
const base={id:'e1',title:'X',municipality:'Cēsu novads',venue_name:'Nams',sources:[{url:'https://a.lv'}],tags:['a'],primary_category:'music',status:'approved'};
const events=[
 {...base,date_from:'2026-12-17',time_from:'18:00',time_to:'20:00',location_precision:'exact'},
 {...base,date_from:'2026-12-15',time_from:'10:00'},
 {...base,date_from:'2026-12-16'},
 {...base,date_from:'2026-12-14',date_to:'2026-12-18',time_from:'11:00',time_to:'17:00'},
 {...base,date_from:'2026-12-15',date_to:'2026-12-17'},
 {...base,date_from:'2026-10-01',date_to:'2027-01-20',location_precision:'settlement'},
 {...base,date_from:'2026-11-01',date_to:'2026-12-19'},
 {...base,date_from:'2027-02-10',date_to:'2027-02-12',time_from:'19:30'},
 {...base,date_from:'2026-12-15',time_from:'08:00',time_to:'09:00'}
];
const todays=['2026-12-14','2026-12-15','2026-12-16','2026-12-20'];
const clocks=[null,7*60,9*60+30,18*60+15,23*60];

// The chip as it was before: computed on the server from the whole event.
function before(event,today,clock){
 const multiDay=event.date_to&&event.date_to>event.date_from&&String(event.date_from)>=String(today);
 const live=clock==null?'':liveBadge(event,today,clock);
 const over=String(event.date_to||event.date_from)<today;
 const tone=over?'ended':isBackgroundLong(event,today)?'long':isLastDays(event,today)?'lastdays':eventTerm(event,today).tone;
 return {label:(live==='now'?'Notiek tagad':whenLabel(event,today))+(multiDay?' – '+shortDate(event.date_to):''),tone};
}

test('in the browser the chip says what it said before, from the date fields alone',()=>{
 for(const event of events)for(const today of todays)for(const clock of clocks){
  const expected=before(event,today,clock);
  assert.deepEqual(whenChipView(event,today,clock),expected,JSON.stringify({event,today,clock}));
  assert.deepEqual(whenChipView(whenEvent(event),today,clock),expected,'slim '+JSON.stringify({event,today,clock}));
 }
});

test('without today the chip shows only dates, the same on every day',()=>{
 assert.deepEqual(whenChipView(events[0],null),{label:'C 17.12. 18:00',tone:'later'});
 assert.equal(datesLabel(events[2]),'T 16.12.');
 assert.equal(datesLabel(events[3]),'14.12. – 18.12.');
 assert.equal(datesLabel({}),'');
 assert.equal(datesLabel(null),'');
 // Nothing in it depends on the day the page was built.
 for(const event of events)assert.equal(whenChipView(event,null).label,datesLabel(event));
});

test('server pages pass only the date fields to the chip',()=>{
 const slim=whenEvent(events[0]);
 assert.deepEqual(Object.keys(slim).sort(),['date_from','location_precision','time_from','time_to']);
 for(const key of Object.keys(whenEvent({...events[3],location_precision:'exact'})))assert.ok(WHEN_FIELDS.includes(key));
 assert.deepEqual(whenEvent(undefined),{});
});
