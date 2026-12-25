import test from 'node:test';
import assert from 'node:assert/strict';
import {NEXT_KEY,NEXT_MS,clearNext,readNext,rememberNext} from '../lib/next-step.js';

const storage=(value=null)=>{const map=new Map(value?[[NEXT_KEY,value]]:[]);return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};};
test('the page where making an account began is offered for two days',()=>{
 for(const [path,label] of [['/organizators/pieteikt?event=1','Turpināt pieteikumu'],['/organizators?org=a&invite=b','Pieņemt uzaicinājumu'],['/registre-pasakumu/vienkarsi','Turpināt pasākumu'],
  ['/registre-vietu/grafiks','Turpināt grafiku'],['/registre-vietu?org=1','Turpināt vietu'],['/registre-turnira?event=1','Turpināt turnīru']]){
  const s=storage();rememberNext(s,path,1000);
  assert.equal(readNext(s,2000).label,label,path);assert.equal(readNext(s,2000).path,path);
  assert.equal(readNext(s,1000+NEXT_MS),null);
  clearNext(s);assert.equal(readNext(s,2000),null);
 }
});
test('other pages are not remembered and a changed entry leads nowhere else',()=>{
 for(const path of ['/profils','/','/organizators','/organizators?panel=events','/registre-turnira','/karte?q=x','/organizators/pieteikt?'+'x'.repeat(700)]){const s=storage();rememberNext(s,path,1);assert.equal(readNext(s,2),null,path);}
 for(const raw of ['{','null','{"path":"https://evil.example/registre-vietu","at":1}','{"path":"//evil.example","at":1}','{"path":"javascript:1","at":1}','{"path":5,"at":1}','{"path":"/registre-vietu"}'])assert.equal(readNext(storage(raw),2),null,raw);
 assert.equal(readNext(null),null);
});
