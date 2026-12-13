import {readCatalogDetails,readEventsCached} from '../../../lib/events-server.js';
import {encodeCatalog,catalogEtag,sameEtag} from '../../../lib/catalog-wire.js';

export const dynamic='force-dynamic';

// The light list form is built and turned into JSON text once per server copy of the
// catalogue (and of the export details), not on every request: about 2.5 MB of JSON.
const encoded=new WeakMap();
function payloadText(catalog,full){
 if(!encoded.has(catalog))encoded.set(catalog,JSON.stringify(full?catalog:encodeCatalog(catalog)));
 return encoded.get(catalog);
}

export async function GET(request){
 try{
  // ?full=1 returns, by event id, every public field the list leaves out (Excel export:
  // the browser merges it into the rows it shows); the default is the light list.
  const full=new URL(request.url).searchParams.get('full')==='1';
  const catalog=full?await readCatalogDetails():await readEventsCached();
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
