import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// vercel.json: the Vercel Firewall rule that denies visitors from Russia and
// Belarus (decided 2026-12-02). It must stay narrow: one country header, deny.
const config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));

test('visitors from Russia and Belarus are denied, nobody else',()=>{
 const rules=(config.routes||[]).filter(r=>r.mitigate);
 assert.equal(rules.length,1);
 const [rule]=rules;
 assert.equal(rule.src,'/(.*)');
 assert.deepEqual(rule.mitigate,{action:'deny'});
 assert.deepEqual(rule.has,[{type:'header',key:'x-vercel-ip-country',value:{inc:['RU','BY']}}]);
 assert.equal(rule.dest,undefined,'the rule only blocks, it does not route');
});

test('the rest of the configuration is kept',()=>{
 assert.deepEqual(config.regions,['fra1']);
 assert.ok(config.crons.some(c=>c.path==='/api/indexnow'));
});
