// Builds data/snapshot.json, the events the demo shows when meets.lv cannot be reached.
// Input: a JSON file {rows, fetched_at} with rows of the light catalogue
// (meets_public_catalog_light, columns in LIGHT_FIELDS order).
// Usage: node scripts/make-snapshot.mjs <rows.json>
import {readFileSync,writeFileSync} from 'node:fs';
import {LIGHT_FIELDS,encodeCatalog} from '../../lib/catalog-wire.js';
import {coverUrl} from '../../lib/cover-fit.js';

const SUPABASE_URL='https://qplvmhtwkjiyjmgpjzzz.supabase.co';
const {rows,fetched_at}=JSON.parse(readFileSync(process.argv[2],'utf8'));
const events=rows.map(row=>{
 const e=Object.fromEntries(LIGHT_FIELDS.map((key,i)=>[key,row[i]??null]));
 return {...e,cover_image_url:coverUrl(SUPABASE_URL,e.cover_image_path)||null};
}).filter(e=>e.status==='published'&&e.map_visible!==false&&e.date_from);
const out=encodeCatalog({events,competitions:[],fetchedAt:fetched_at,window:null});
writeFileSync(new URL('../data/snapshot.json',import.meta.url),JSON.stringify(out));
console.log(out.total+' events, '+fetched_at);
