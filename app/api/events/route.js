import {readCatalogDetails,readEventsCached} from '../../../lib/events-server.js';
import {HOME_WINDOW_DAYS,catalogWindow,encodeCatalog,catalogEtag,sameEtag} from '../../../lib/catalog-wire.js';
import {rigaTodayIso} from '../../../lib/event-date.js';
import {CATALOG_AREAS,catalogArea} from '../../../lib/catalog-area.js';

export const dynamic='force-dynamic';

// The light list form is built and turned into JSON text once per server copy of the
// catalogue (and of the export details), not on every request: about 2.5 MB of JSON.
const encoded=new WeakMap();
function payloadText(catalog,full){
 if(!encoded.has(catalog))encoded.set(catalog,JSON.stringify(full?catalog:encodeCatalog(catalog)));
 return encoded.get(catalog);
}
// The home page's part (?window=8, lib/catalog-wire.js): once per catalogue copy and day.
const parts=new WeakMap();
function partOf(catalog,today){
 const kept=parts.get(catalog);
 if(kept?.today===today)return kept.part;
 const part=catalogWindow(catalog,today,HOME_WINDOW_DAYS);
 parts.set(catalog,{today,part});
 return part;
}
// Latvia and the rest apart (?area=lv, ?area=abroad, lib/catalog-area.js): once per catalogue copy.
const areas=new WeakMap();
function areaOf(catalog,area){
 if(!areas.has(catalog))areas.set(catalog,{});
 const kept=areas.get(catalog);
 return kept[area]||=catalogArea(catalog,area);
}

export async function GET(request){
 try{
  // ?full=1 returns, by event id, every public field the list leaves out (Excel export:
  // the browser merges it into the rows it shows); the default is the light list.
  const params=new URL(request.url).searchParams;
  const full=params.get('full')==='1';
  // ?window=8: only the coming 8 days, for the home page (about a fifth of the list).
  // Any other value is refused, so the CDN keeps one copy of it.
  const days=params.get('window');
  if(days!==null&&(days!==String(HOME_WINDOW_DAYS)||full))
   return Response.json({error:'window var būt tikai '+HOME_WINDOW_DAYS+'.'},{status:400,headers:{'Cache-Control':'public, max-age=3600'}});
  // ?area=lv: what the map and the list need first; ?area=abroad: Estonia and Lithuania, read when
  // the visitor looks there. Without it, everything (one file, as before).
  const area=params.get('area');
  if(area!==null&&(!CATALOG_AREAS.includes(area)||full||days!==null))
   return Response.json({error:'area var būt tikai '+CATALOG_AREAS.join(' vai ')+'.'},{status:400,headers:{'Cache-Control':'public, max-age=3600'}});
  const whole=full?await readCatalogDetails():await readEventsCached();
  const catalog=days?partOf(whole,rigaTodayIso()):area?areaOf(whole,area):whole;
  // Public data: the CDN may answer for a minute, and for up to an hour after that it
  // answers at once from its last copy while it fetches a fresh one in the background.
  // So a visitor does not wait for a server instance that has to read the whole
  // catalogue from Supabase first (1-3 s, and sometimes over 20 s when it is busy).
  const headers={'Cache-Control':'public, max-age=0, s-maxage=60, stale-while-revalidate=3600'};
  // The catalogue's build time names its version: a browser that already has it
  // gets "not changed" (304) instead of the whole list again.
  const etag=catalogEtag(catalog,full);
  if(etag){
   headers.ETag=etag;
   if(sameEtag(request.headers.get('if-none-match'),etag))return new Response(null,{status:304,headers});
  }
  return new Response(payloadText(catalog,full),{headers:{...headers,'Content-Type':'application/json'}});
 }catch(error){
  console.error('catalogue_read_failed',{name:error?.name||'Error'});
  return Response.json(
   {error:'Pasākumu datus neizdevās ielādēt. Lūdzu, mēģini vēlreiz.'},
   {status:503,headers:{'Cache-Control':'no-store'}}
  );
 }
}
