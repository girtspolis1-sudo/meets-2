import {readLightCatalogueText} from '../../../lib/events-server.js';
import {CATALOGUE_CDN_CACHE,catalogueBuiltAt} from '../../../lib/catalog-cdn.js';

// The light catalogue (form v2) for new server instances of this site: they read it here,
// through the CDN, and catch up with the changes since (lib/events-server.js), so Supabase
// sends the whole catalogue a few times a day instead of once per instance. The text is
// passed on as Supabase sends it. An address with a query string is not answered (each one
// would be a separate CDN entry and a Supabase read). Not built in advance; errors not cached.
export const dynamic='force-dynamic';

const answer=(body,status,cache)=>new Response(body,{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':cache}});

export async function GET(request){
 if(new URL(request.url).search)return answer('{"error":"not_found"}',404,'public, max-age=0, s-maxage=86400');
 try{
  const text=await readLightCatalogueText();
  if(catalogueBuiltAt(text)===null)throw new Error('Light catalogue without build time');
  return answer(text,200,CATALOGUE_CDN_CACHE);
 }catch(error){
  console.error('catalogue_light_failed',{name:error?.name||'Error'});
  return answer('{"error":"unavailable"}',503,'no-store');
 }
}
