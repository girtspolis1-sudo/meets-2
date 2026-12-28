import test from 'node:test';
import assert from 'node:assert/strict';
import {isSkipped} from '../supabase/functions/sync-calendar-feeds/rss.js';
import {contentLines,expandDates,occurrences,parseDateValue} from '../supabase/functions/sync-calendar-feeds/ics.js';

const feed=events=>['BEGIN:VCALENDAR','VERSION:2.0',...events.flatMap(e=>['BEGIN:VEVENT',...e,'END:VEVENT']),'END:VCALENDAR'].join('\r\n');

test('folded lines are joined and text is unescaped',()=>{
 const lines=contentLines('SUMMARY:Koncerts\r\n  Rīgā\r\nLOCATION;LANGUAGE=lv:Kalēju iela 9\\, Rīga\r\n');
 assert.equal(lines[0].value,'Koncerts Rīgā');
 assert.deepEqual(lines[1].params,{LANGUAGE:'lv'});
 const [event]=occurrences(feed([['UID:a','DTSTART;VALUE=DATE:20261105','SUMMARY:Tirgus','LOCATION:Kalēju iela 9\\, Rīga','DESCRIPTION:Pirmā rinda\\nOtrā']]),{from:'2026-10-30',to:'2027-01-30'});
 assert.equal(event.location,'Kalēju iela 9, Rīga');
 assert.equal(event.description,'Pirmā rinda\nOtrā');
});

test('times are shown in Riga whatever zone the feed uses',()=>{
 assert.deepEqual(parseDateValue('20261105T170000Z'),{date:'2026-11-05',time:'19:00',allDay:false},'UTC in winter: +2');
 assert.deepEqual(parseDateValue('20260705T170000Z'),{date:'2026-07-05',time:'20:00',allDay:false},'UTC in summer: +3');
 assert.deepEqual(parseDateValue('20261105T180000',{TZID:'Europe/Berlin'}),{date:'2026-11-05',time:'19:00',allDay:false});
 assert.deepEqual(parseDateValue('20261105T180000',{TZID:'Europe/Riga'}),{date:'2026-11-05',time:'18:00',allDay:false});
 assert.deepEqual(parseDateValue('20261105T180000'),{date:'2026-11-05',time:'18:00',allDay:false},'floating time');
 assert.deepEqual(parseDateValue('20261105',{VALUE:'DATE'}),{date:'2026-11-05',time:null,allDay:true});
 assert.deepEqual(parseDateValue('20261231T230000Z'),{date:'2027-01-01',time:'01:00',allDay:false},'next day in Riga');
});

test('all-day and timed events get their dates and times',()=>{
 const items=occurrences(feed([
  ['UID:fair','DTSTART;VALUE=DATE:20261106','DTEND;VALUE=DATE:20261109','SUMMARY:Gadatirgus'],
  ['UID:talk','DTSTART:20261110T160000Z','DTEND:20261110T173000Z','SUMMARY:Lekcija'],
  ['UID:old','DTSTART:20261001T160000Z','SUMMARY:Pagājis'],
  ['UID:off','DTSTART:20261112T160000Z','SUMMARY:Atcelts','STATUS:CANCELLED']
 ]),{from:'2026-10-30',to:'2027-01-30'});
 assert.deepEqual(items.map(i=>[i.key,i.dateFrom,i.dateTo,i.timeFrom,i.timeTo]),[
  ['fair','2026-11-06','2026-11-08',null,null],
  ['talk','2026-11-10','2026-11-10','18:00','19:30']
 ]);
});

test('weekly rules expand with BYDAY, COUNT, EXDATE and overrides',()=>{
 assert.deepEqual(expandDates('2026-11-02','FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4','2027-01-30'),['2026-11-02','2026-11-04','2026-11-09','2026-11-11']);
 assert.deepEqual(expandDates('2026-11-02','FREQ=WEEKLY;INTERVAL=2;UNTIL=20261201T000000Z','2027-01-30'),['2026-11-02','2026-11-16','2026-11-30']);
 assert.deepEqual(expandDates('2026-01-31','FREQ=MONTHLY;COUNT=3','2027-01-30'),['2026-01-31','2026-03-31','2026-05-31'],'months without day 31 are skipped');
 const items=occurrences(feed([
  ['UID:yoga','DTSTART;TZID=Europe/Riga:20261102T180000','DTEND;TZID=Europe/Riga:20261102T190000','RRULE:FREQ=WEEKLY;COUNT=4','EXDATE;TZID=Europe/Riga:20261109T180000','SUMMARY:Joga'],
  ['UID:yoga','RECURRENCE-ID;TZID=Europe/Riga:20261116T180000','DTSTART;TZID=Europe/Riga:20261117T190000','SUMMARY:Joga (pārcelta)']
 ]),{from:'2026-10-30',to:'2027-01-30'});
 assert.deepEqual(items.map(i=>[i.key,i.dateFrom,i.timeFrom]),[
  ['yoga@2026-11-02','2026-11-02','18:00'],
  ['yoga@2026-11-16','2026-11-17','19:00'],
  ['yoga@2026-11-23','2026-11-23','18:00']
 ]);
});

test('occurrences before the window are dropped, long runs stay',()=>{
 const items=occurrences(feed([['UID:daily','DTSTART:20261001T080000Z','RRULE:FREQ=DAILY','SUMMARY:Rīta skrējiens']]),{from:'2026-10-30',to:'2026-11-02'});
 assert.deepEqual(items.map(i=>i.dateFrom),['2026-10-30','2026-10-31','2026-11-01','2026-11-02']);
});

test('Events Manager calendars (jkp.lv): no end is DTEND = DTSTART, no hours is midnight to midnight',()=>{
 const items=occurrences(feed([
  ['UID:9849@jkp.lv','DTSTART:20261204T220000Z','DTEND:20270214T220000Z','SUMMARY:Izstāde','CATEGORIES:Lielie notikumi'],
  ['UID:9990@jkp.lv','DTSTART:20270116T150000Z','DTEND:20270116T150000Z','SUMMARY:Koncertuzvedums'],
  ['UID:9984@jkp.lv','DTSTART:20261231T213000Z','DTEND:20270101T000000Z','SUMMARY:Divi krasti pusnaktī'],
  ['UID:9991@jkp.lv','DTSTART:20261231T221500Z','DTEND:20261231T231500Z','SUMMARY:Gadumijas gaismas raksti']
 ]),{from:'2026-12-24',to:'2027-03-24'});
 assert.deepEqual(items.map(i=>[i.title,i.dateFrom,i.dateTo,i.timeFrom,i.timeTo]),[
  ['Izstāde','2026-12-05','2027-02-15',null,null],
  ['Divi krasti pusnaktī','2026-12-31','2027-01-01','23:30',null],
  ['Gadumijas gaismas raksti','2027-01-01','2027-01-01','00:15','01:15'],
  ['Koncertuzvedums','2027-01-16','2027-01-16','17:00',null]]);
 assert.deepEqual(items[0].categories,[],'"Lielie notikumi" is no kind of event');
});

test('jkp.lv notices and cancelled events are skipped',()=>{
 const skip=['aktualitātes','atcelt','pārcelts uz nenoteiktu'];
 const item=(title,cat)=>({title,categories:cat?[cat]:[]});
 assert.equal(isSkipped(item('Izsludinām vakanci Tautas nama vadītāja amatam','Aktualitātes'),skip),true);
 assert.equal(isSkipped(item('ATCELTA - Kriminālā komēdija "Patiesais kailums"'),skip),true);
 assert.equal(isSkipped(item('Ziemassvētku balle Asarē'),skip),false);
});

test('The Events Calendar: a site with a wrong time zone shows the hours of its UID',()=>{
 const items=occurrences(feed([
  ['UID:93025-1798394400-1798394400@rezekne.lv','DTSTART:20261227T150000Z','DTEND:20261227T150000Z','SUMMARY:APBURTĀ PRINCESE'],
  ['UID:93328-1798210800-1798228800@rezekne.lv','DTSTART:20261225T120000Z','DTEND:20261225T170000Z','SUMMARY:Eglītes svētki'],
  ['UID:1-1798394400-1798401600@cits.lv','DTSTART;TZID=Europe/Riga:20261227T180000','DTEND;TZID=Europe/Riga:20261227T200000','SUMMARY:Pareiza zona'],
  ['UID:2-1798329600-1798415999@cits.lv','DTSTART;VALUE=DATE:20261227','DTEND;VALUE=DATE:20261228','SUMMARY:Visu dienu'],
  ['UID:3-1700000000-1700000000@cits.lv','DTSTART:20261228T160000Z','SUMMARY:UID no cita laika']
 ]),{from:'2026-12-20',to:'2027-01-30'});
 assert.deepEqual(items.map(i=>[i.title,i.dateFrom,i.timeFrom,i.timeTo]),[
  ['Eglītes svētki','2026-12-25','15:00','20:00'],['Visu dienu','2026-12-27',null,null],['APBURTĀ PRINCESE','2026-12-27','18:00',null],
  ['Pareiza zona','2026-12-27','18:00','20:00'],['UID no cita laika','2026-12-28','18:00',null]]);
});
