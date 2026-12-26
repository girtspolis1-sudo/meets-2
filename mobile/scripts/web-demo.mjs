// Turns `expo export --platform web` (dist/web) into a page that runs from any address:
// a preview page does not live at the root of a domain, so file addresses become relative.
// Usage: node scripts/web-demo.mjs   → dist/demo
import {cpSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
const root=new URL('../dist/',import.meta.url),from=new URL('web/',root),to=new URL('demo/',root);
rmSync(to,{recursive:true,force:true});mkdirSync(new URL('fonts/',to),{recursive:true});
const js=new URL('_expo/static/js/web/',from),entry=readdirSync(js).filter(f=>f.endsWith('.js'));
if(entry.length!==1)throw new Error('Expected one bundle, found '+entry.length);
const fonts=new URL('assets/assets/fonts/',from);
for(const f of readdirSync(fonts))cpSync(new URL(f,fonts),new URL('fonts/'+f,to));
const code=readFileSync(new URL(entry[0],js),'utf8');
const out=code.replaceAll('"/assets/assets/fonts/','globalThis.__demoBase+"fonts/');
if(out===code)throw new Error('No font addresses found in the bundle');
writeFileSync(new URL('app.js',to),out);
writeFileSync(new URL('index.html',to),`<!DOCTYPE html>
<html lang="lv"><head><meta charset="utf-8"><title>meets.lv lietotnes demo</title>
<meta name="claude:search" content="Interactive demo of the meets.lv phone app: events in Latvia by day, theme and place, a map, sports games and saved events. Navy and crimson phone interface in Latvian. Event finder, event calendar app prototype.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{height:100%;margin:0;background:#dfe4ea}body{overflow:hidden}
#root{display:flex;height:100%;max-width:480px;margin:0 auto;background:#f7f7f2;position:relative;overflow:hidden;transform:translateZ(0)}
#wait{margin:auto;font:600 16px system-ui,sans-serif;color:#1b2430}input{outline:none}div:has(>input:focus){border-color:#9e3039!important}
*{scrollbar-width:none}</style></head>
<body><div id="root"><p id="wait">Ielādējam demo…</p></div>
<script>globalThis.__demoBase=new URL('.',location.href).href;
// The address stays the page's own, so a reload opens the demo again and not a missing path.
for(const name of ['pushState','replaceState']){const real=history[name].bind(history);history[name]=(state,title)=>real(state,title);}</script>
<script src="app.js"></script></body></html>
`);
console.log('dist/demo ready');
