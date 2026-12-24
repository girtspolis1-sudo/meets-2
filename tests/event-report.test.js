import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {REPORT_KINDS,addReported,cleanReport,openReports,reportKindLabel,reportedKinds} from '../lib/event-report.js';

const ID='9847198C-66d5-4bd1-8f2e-3b2f3a86bb51',id=ID.toLowerCase();
const sql=readFileSync(new URL('../supabase/migrations/20261225091000_event_reports.sql',import.meta.url),'utf8');

test('a report is checked and its text made one line',()=>{
 assert.deepEqual(cleanReport({event_id:ID,kind:'time',message:'  Sākas\n plkst. 19  '}),{event:id,kind:'time',message:'Sākas plkst. 19'});
 assert.deepEqual(cleanReport({event_id:id,kind:'place'}),{event:id,kind:'place',message:''});
 assert.equal(cleanReport({event_id:id,kind:'time',message:'x'.repeat(900)}).message.length,500);
 assert.match(cleanReport({event_id:'1',kind:'time'}).error,/pasākums/);
 assert.match(cleanReport({event_id:id,kind:'spam'}).error,/Izvēlies/);
 assert.match(cleanReport({event_id:id,kind:'other',message:' '}).error,/Uzraksti/);
 assert.deepEqual(cleanReport({event_id:id,kind:'time',website:'http://x'}),{ignored:true});
 for(const bad of [null,'x',[],{}])assert.ok(cleanReport(bad).error);
});

test('the browser remembers what it reported, for at most 100 events',()=>{
 let raw=addReported('',id,'time');
 raw=addReported(raw,id,'place');raw=addReported(raw,id,'time');
 assert.deepEqual(reportedKinds(raw,id),['time','place']);
 assert.deepEqual(reportedKinds('not json',id),[]);
 assert.deepEqual(reportedKinds('[1]',id),[]);
 for(let i=0;i<150;i++)raw=addReported(raw,'e'+i,'time');
 assert.equal(Object.keys(JSON.parse(raw)).length,100);
 assert.deepEqual(reportedKinds(raw,'e149'),['time']);
});

test('the kinds are the same in the form and in the database',()=>{
 const kinds=REPORT_KINDS.map(k=>k.key);
 for(const [,list] of sql.matchAll(/kind (?:not )?in \(([^)]*)\)/g))assert.deepEqual([...list.matchAll(/'(\w+)'/g)].map(m=>m[1]),kinds);
 assert.equal(reportKindLabel('time'),'Nepareizs datums vai laiks');
 assert.equal(reportKindLabel('x'),'Kļūda');
 assert.deepEqual(openReports([{status:'new'},{status:'fixed'},null]).length,1);
 assert.deepEqual(openReports(null),[]);
});

test('reports keep nothing about the visitor and queue no e-mail',()=>{
 assert.doesNotMatch(sql.replace(/--.*$/gm,''),/queue_email|email_outbox|inet|user_id/i);
 const route=readFileSync(new URL('../app/api/event-report/route.js',import.meta.url),'utf8');
 assert.doesNotMatch(route,/x-forwarded-for|x-real-ip|user-agent/i);
});
