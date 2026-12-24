import 'server-only';
import {unstable_rethrow} from 'next/navigation';
import {readEventsCached} from '../events-server.js';

// The catalogue for /en and /en/weekend, which the build makes too. A build that cannot read
// it (CI has no database) gets pages without events, like the home page; later a failed
// rebuild throws, so the CDN keeps the last good page.
export async function enEvents(){
 try{return (await readEventsCached()).events;}
 catch(error){
  unstable_rethrow(error);
  if(process.env.NEXT_PHASE!=='phase-production-build')throw error;
  console.error('english_page_without_events',{name:error?.name||'Error'});
  return [];
 }
}
