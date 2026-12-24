import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {SERVER_EVENT_FIELDS,clientEvent} from '../lib/client-event.js';
import {PUBLIC_FIELDS} from '../lib/catalog.js';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

test('clientEvent leaves out the fields no client component reads and keeps the rest',()=>{
 const event=Object.fromEntries(PUBLIC_FIELDS.map(f=>[f,f+'-value']));
 const shown=clientEvent(event);
 for(const f of SERVER_EVENT_FIELDS)assert.equal(f in shown,false,f);
 for(const f of PUBLIC_FIELDS.filter(f=>!SERVER_EVENT_FIELDS.includes(f)))assert.equal(shown[f],f+'-value',f);
 assert.equal(event.updated_at,'updated_at-value','the record itself is not changed');
 assert.equal(clientEvent(null),null);
 for(const f of SERVER_EVENT_FIELDS)assert.ok(PUBLIC_FIELDS.includes(f),f+' is a public field');
});

test('the event page gives every client component the event without server fields',()=>{
 const page=fs.readFileSync(path.join(ROOT,'app/pasakumi/[id]/page.jsx'),'utf8');
 for(const name of ['EventCardMedia','EventVenueFavorite','OnlineJoin','EventPicture','EventQuickActions']){
  const tags=[...page.matchAll(new RegExp('<'+name+'\\s[^>]*>','g'))].map(m=>m[0]);
  assert.ok(tags.length>0,name+' is on the page');
  for(const tag of tags)assert.doesNotMatch(tag,/\bevent=\{event\}/,name+' gets the whole record');
 }
});

// Every file the event page's client components import (relative imports, followed).
function clientGraph(){
 const roots=['event-card-media','event-picture','online-join','event-venue-favorite','event-quick-actions']
  .map(n=>path.join(ROOT,'app/components',n+'.jsx'));
 const seen=new Set();
 const walk=file=>{
  if(seen.has(file))return;seen.add(file);
  const src=fs.readFileSync(file,'utf8');
  for(const m of src.matchAll(/(?:import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g)){
   const rel=m[1]||m[2];if(/\.css$/.test(rel))continue;
   const base=path.resolve(path.dirname(file),rel);
   const found=[base,base+'.js',base+'.jsx'].find(c=>fs.existsSync(c)&&fs.statSync(c).isFile());
   if(found)walk(found);
  }
 };
 roots.forEach(walk);
 return [...seen];
}

test('no client component of the event page reads a server field',()=>{
 const files=clientGraph();
 assert.ok(files.length>10);
 for(const file of files){
  // Comments and field-name lists (strings) do not read anything: only property access,
  // destructuring and event['field'] count.
  const code=fs.readFileSync(file,'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:])\/\/.*$/gm,'$1');
  for(const f of SERVER_EVENT_FIELDS){
   const read=new RegExp(`(?<!['"\`\\w])${f}(?!['"\`\\w])|\\[\\s*['"\`]${f}['"\`]\\s*\\]`);
   assert.doesNotMatch(code,read,`${path.relative(ROOT,file)} reads ${f}`);
  }
 }
});
