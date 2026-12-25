import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {DOORS,STEPS,maskPath,pageLocation,pageReferrer,pageTitle,stepParams,track,trackStep} from '../lib/analytics.js';

const TOKEN='9847198c-66d5-4bd1-8f2e-3b2f3a86bb51';

test('tournament and court secretary tokens never leave in an address',()=>{
 assert.equal(pageLocation('https://meets.lv/turniri/'+TOKEN),'https://meets.lv/turniri/:token');
 assert.equal(pageLocation('https://meets.lv/turniri/'+TOKEN+'/druka?lapa=visas'),'https://meets.lv/turniri/:token/druka');
 assert.equal(pageLocation('https://meets.lv/rezultati/'+TOKEN+'?x=1#a'),'https://meets.lv/rezultati/:token');
 assert.equal(maskPath('/rezultati/'+TOKEN),'/rezultati/:token');
 // A share button passes the bare path.
 assert.equal(maskPath('/turniri/'+TOKEN),'/turniri/:token');
});
test('the public tournament pages keep their addresses',()=>{
 for(const path of ['/turniri','/turniri/paraugs','/rikotajiem','/vietam'])assert.equal(maskPath(path),path);
 assert.equal(pageLocation('https://meets.lv/turniri/paraugs?q=x'),'https://meets.lv/turniri/paraugs');
 // Only exactly this word is the sample.
 assert.equal(maskPath('/turniri/paraugs-'+TOKEN),'/turniri/:token');
});
test('titles of token pages do not name the tournament',()=>{
 assert.equal(pageTitle('/turniri/'+TOKEN,'Mārupes ziemas kauss — grafiks un rezultāti'),'Turnīrs');
 assert.equal(pageTitle('/turniri/'+TOKEN+'/druka','Mārupes ziemas kauss'),'Turnīrs');
 assert.equal(pageTitle('/rezultati/'+TOKEN,'Mārupes ziemas kauss'),'Rezultātu ievade');
 assert.equal(pageTitle('/saraksts/abc','Andra saraksts'),'Kopīgots saraksts');
 assert.equal(pageTitle('/sludinajums/abc','Jubileja'),'Sludinājums drukai');
 assert.equal(pageTitle('/turniri','Turnīra grafiks un tabulas | meets.lv'),'Turnīra grafiks un tabulas | meets.lv');
});
test('the page a visitor came from is masked when it is ours',()=>{
 assert.equal(pageReferrer('https://meets.lv/rezultati/'+TOKEN),'https://meets.lv/rezultati/:token');
 assert.equal(pageReferrer('https://www.meets.lv/organizators?invite=secret&org=1'),'https://www.meets.lv/organizators');
 assert.equal(pageReferrer('https://www.google.com/'),'https://www.google.com/');
 assert.equal(pageReferrer(''),'');
});
// Every page behind a token in its address must be masked, also one added later.
test('every [token] page in app/ is masked',()=>{
 const pages=[];
 (function walk(dir,path){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
   if(!entry.isDirectory())continue;
   const next=path+'/'+entry.name;
   if(entry.name==='[token]')pages.push(next);else walk(join(dir,entry.name),next);
  }
 })('app','');
 assert.ok(pages.length>=5,'found '+pages.length);
 for(const page of pages)assert.ok(!maskPath(page.replace('[token]',TOKEN)).includes(TOKEN),page);
});

test('a step sends only its listed parameters and values',()=>{
 assert.deepEqual(stepParams('door_start',{door:'turniri',action:'create',title:'Ziemas kauss'}),{door:'turniri',action:'create'});
 assert.deepEqual(stepParams('door_open',{door:'Mārupes kultūras nams'}),{});
 assert.deepEqual(stepParams('venue_search',{found:false,q:'Mārupes kultūras nams'}),{found:false});
 assert.deepEqual(stepParams('tournament_save',{first:true,id:TOKEN,token:TOKEN}),{first:true});
 assert.deepEqual(stepParams('tournament_publish',{token:TOKEN}),{});
 assert.deepEqual(stepParams('org_create',{from:'event',name:'Biedrība'}),{from:'event'});
 assert.deepEqual(stepParams('org_create',{from:'claim'}),{from:'claim'});
 assert.deepEqual(stepParams('claim_submit',{message:'janis@example.com'}),{});
 for(const params of Object.values(STEPS))for(const values of Object.values(params))assert.ok(Array.isArray(values)&&values.length);
 assert.deepEqual(DOORS,['turniri','rikotajiem','vietam']);
});
test('steps are sent only with consent, and unknown ones never',()=>{
 const sent=[];let consent='denied';
 globalThis.window={gtag:(...args)=>sent.push(args)};
 globalThis.localStorage={getItem:()=>consent};
 try{
  trackStep('tournament_publish');assert.equal(sent.length,0);
  consent='granted';
  trackStep('tournament_save',{first:true,title:'Kauss'});
  trackStep('tournament_delete',{id:TOKEN});
  assert.deepEqual(sent,[['event','tournament_save',{first:true}]]);
  track('login',{method:'email'});assert.equal(sent.length,2);
 }finally{delete globalThis.window;delete globalThis.localStorage;}
});
// The steps are written in the code by name: a typo would silently send nothing.
test('every trackStep call names a known step',()=>{
 const names=[];
 (function walk(dir){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
   const path=join(dir,entry.name);
   if(entry.isDirectory())walk(path);
   else if(/\.jsx?$/.test(entry.name))for(const m of readFileSync(path,'utf8').matchAll(/trackStep\('([a-z_]+)'/g))names.push(m[1]);
  }
 })('app');
 for(const name of names)assert.ok(Object.hasOwn(STEPS,name),name);
 for(const name of ['tournament_save','tournament_publish','org_create','claim_submit'])assert.ok(names.includes(name),name+' is not sent anywhere');
});
