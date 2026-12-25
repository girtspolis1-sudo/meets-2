import test from 'node:test';
import assert from 'node:assert/strict';
import {paced} from '../supabase/functions/_shared/paced.js';
import {SITES} from '../supabase/functions/_shared/city-events.js';

function clock(){
 let t=1000;
 return {now:()=>t,wait:async ms=>{t+=ms;},pass:ms=>{t+=ms;}};
}

test('requests asked for together start one after another, the delay apart',async()=>{
 const c=clock(),ask=paced(5000,c),starts=[];
 const answers=await Promise.all(['a','b','c'].map(x=>ask(async()=>{starts.push([x,c.now()]);return x+'!';})));
 assert.deepEqual(answers,['a!','b!','c!']);
 assert.deepEqual(starts,[['a',1000],['b',6000],['c',11000]]);
 c.pass(60000);
 await ask(async()=>starts.push(['d',c.now()]));
 assert.deepEqual(starts[3],['d',71000],'after a longer break nobody waits');
});

test('a request that fails does not stop the next one, and without a delay nothing waits',async()=>{
 const c=clock(),ask=paced(2000,c);
 await assert.rejects(ask(async()=>{throw new Error('503');}),/503/);
 assert.equal(await ask(async()=>c.now()),3000);
 assert.equal(await paced(0,c)(async()=>c.now()),3000);
});

test('the sites with a Crawl-delay in robots.txt keep it (25.12.2026)',()=>{
 assert.deepEqual(Object.entries(SITES).filter(([,s])=>s.delayMs).map(([k,s])=>[k,s.delayMs]),[['daugavpils',10000],['jelgava',5000],['rezekne',2000],['aluksne',1000]]);
 // The list alone has to fit into the 150 seconds of a function.
 assert.ok(SITES.daugavpils.maxPages*10<=90);
});
