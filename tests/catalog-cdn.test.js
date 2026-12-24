import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOGUE_CDN_CACHE,CATALOGUE_CDN_PATH,catalogueBuiltAt,catalogueCopyPlan} from '../lib/catalog-cdn.js';

test('the build time is read from the start of the answer text',()=>{
 const at='2026-12-24T06:31:00.127096+00:00';
 assert.equal(catalogueBuiltAt(`{"v":2,"fetchedAt":"${at}","rows":[]}`),Date.parse(at));
 assert.equal(catalogueBuiltAt('{"v":2,"fetchedAt" : "2026-12-24T06:31:00Z"}'),Date.parse('2026-12-24T06:31:00Z'));
 assert.equal(catalogueBuiltAt('null'),null);
 assert.equal(catalogueBuiltAt(''),null);
 assert.equal(catalogueBuiltAt('{"fetchedAt":"nav"}'),null);
 assert.equal(catalogueBuiltAt(undefined),null);
});

test('a CDN copy is used as it is, caught up, or rejected',()=>{
 assert.equal(catalogueCopyPlan(1000,1000),'same');
 assert.equal(catalogueCopyPlan(1000,2000),'delta');
 assert.equal(catalogueCopyPlan(2000,1000),'reject');
 assert.equal(catalogueCopyPlan(NaN,1000),'reject');
 assert.equal(catalogueCopyPlan(1000,null),'reject');
});

test('the CDN keeps the copy for hours, never past the two days of kept changes',()=>{
 assert.equal(CATALOGUE_CDN_PATH,'/api/catalogue-light');
 const fresh=Number(/s-maxage=(\d+)/.exec(CATALOGUE_CDN_CACHE)[1]);
 const stale=Number(/stale-while-revalidate=(\d+)/.exec(CATALOGUE_CDN_CACHE)[1]);
 assert.match(CATALOGUE_CDN_CACHE,/max-age=0/);
 assert.ok(fresh>=3600);
 assert.ok(fresh+stale<2*86400,'older copies could not be caught up');
});

test('/api/catalogue-light passes the light catalogue on and refuses query strings',async()=>{
 process.env.SUPABASE_URL='https://ci.invalid';process.env.SUPABASE_PUBLISHABLE_KEY='ci-test';
 const original=globalThis.fetch;
 const text='{"v":2,"fetchedAt":"2026-12-24T06:31:00+00:00","fields":[],"rows":[]}';
 let calls=0,status=200;
 globalThis.fetch=async url=>{calls++;assert.match(String(url),/rpc\/meets_public_catalog_light_v2$/);return new Response(status===200?text:'{}',{status});};
 try{
  const {GET}=await import('../app/api/catalogue-light/route.js');
  const ok=await GET(new Request('https://www.meets.lv/api/catalogue-light'));
  assert.equal(ok.status,200);
  assert.equal(await ok.text(),text);
  assert.equal(ok.headers.get('Cache-Control'),CATALOGUE_CDN_CACHE);
  const query=await GET(new Request('https://www.meets.lv/api/catalogue-light?x=1'));
  assert.equal(query.status,404);
  assert.match(query.headers.get('Cache-Control'),/s-maxage/);
  assert.equal(calls,1,'a query string reads nothing');
  status=500;
  const down=await GET(new Request('https://www.meets.lv/api/catalogue-light'));
  assert.equal(down.status,503);
  assert.equal(down.headers.get('Cache-Control'),'no-store');
  status=200;
  globalThis.fetch=async()=>Response.json(null);
  const empty=await GET(new Request('https://www.meets.lv/api/catalogue-light'));
  assert.equal(empty.status,503,'an answer without a build time is not cached');
 }finally{globalThis.fetch=original;}
});
