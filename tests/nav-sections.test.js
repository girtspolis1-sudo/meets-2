import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DOCK_ITEMS,HEADER_ITEMS,SPORTS_PATH,isEmbedPath,navSection} from '../lib/nav-sections.js';

test('the dock has Sākums, Karte, Pasākumi, Sports and Profils; saved events are in the profile',()=>{
 assert.deepEqual(DOCK_ITEMS.map(i=>i.label),['Sākums','Karte','Pasākumi','Sports','Profils']);
 assert.equal(DOCK_ITEMS.length,5);
 assert.ok(!DOCK_ITEMS.some(i=>i.href==='/mani-pasakumi'));
 assert.deepEqual(HEADER_ITEMS.map(i=>i.label),['Karte','Pasākumi','Sports','Mans profils']);
 // Header and dock send "Sports" to the same address.
 assert.equal(DOCK_ITEMS.find(i=>i.key==='sport').href,SPORTS_PATH);
 assert.equal(HEADER_ITEMS.find(i=>i.key==='sport').href,SPORTS_PATH);
});

test('one section is marked for each page',()=>{
 assert.equal(navSection('/'),'home');
 assert.equal(navSection('/karte'),'map');
 assert.equal(navSection('/karte?category=sport'),'map');
 assert.equal(navSection('/pasakumi'),'events');
 assert.equal(navSection('/pasakumi/riga/brivdienas'),'events');
 assert.equal(navSection('/pasakumi/k/muzika'),'events');
 assert.equal(navSection('/pasakumi/k/sports'),'sport');
 assert.equal(navSection('/pasakumi/k/sports/riga'),'sport');
 assert.equal(navSection('/pasakumi/sports/optibet-hokeja-liga'),'sport');
 assert.equal(navSection('/turniri/abc'),'sport');
 assert.equal(navSection('/turniri'),'sport');
 assert.equal(navSection('/rikotajiem'),'profile');
 assert.equal(navSection('/vietam'),'profile');
 assert.equal(navSection('/mani-pasakumi'),'profile');
 assert.equal(navSection('/sekosana'),'profile');
 assert.equal(navSection('/organizators/pieteikt'),'profile');
 assert.equal(navSection('/privatums'),null);
 assert.equal(navSection('/pasakumiX'),null);
});

// UX audit 24.12.2026 (round 7, variant A): every dock item shows its name, 12 px, under
// the icon, at every width; the visible name names the link, so no aria-label repeats it.
test('every dock item shows its name, and the name is the link\'s name',()=>{
 const jsx=fs.readFileSync(new URL('../app/mobile-bottom-nav.jsx',import.meta.url),'utf8');
 const css=fs.readFileSync(new URL('../app/mobile-bottom-nav.css',import.meta.url),'utf8');
 assert.doesNotMatch(jsx,/aria-label=\{item\.label\}/);
 assert.match(jsx,/<span className="meets-dock-label">\{item\.label\}<\/span>/);
 assert.match(jsx,/<span className="meets-dock-map-label">\{MAP\.label\}<\/span>/);
 assert.match(css,/\.meets-dock-label\{[^}]*font-size:12px/);
 // No width (narrow phones included) hides or shrinks a name.
 assert.doesNotMatch(css,/meets-dock-label[^{]*\{[^}]*(max-width:0|opacity:0|font-size:(?!12px)\d+px)/);
});

test('pages shown in an iframe on other websites have no menu',()=>{
 for(const path of ['/iegult/11111111-2222-3333-4444-555555555555','/iegult-vietu/11111111-2222-3333-4444-555555555555'])assert.equal(isEmbedPath(path),true,path);
 for(const path of ['/','/iegult','/iegult-vietu','/vietas/x','/pasakumi/iegult','',null])assert.equal(isEmbedPath(path),false,String(path));
 const dock=fs.readFileSync(new URL('../app/mobile-bottom-nav.jsx',import.meta.url),'utf8');
 assert.match(dock,/isEmbedPath\(pathname\)/);
});
