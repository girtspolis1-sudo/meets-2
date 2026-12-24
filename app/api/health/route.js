import { peekEventsCached, readCatalogVersion } from '../../../lib/events-server.js';

export const dynamic='force-dynamic';

export async function GET() {
 try {
  // The catalogue's build time is a few bytes: a stream of health checks, also on a
  // fresh server instance, must not read the whole catalogue. The event count comes
  // from the copy this instance already holds (none on a fresh one).
  await readCatalogVersion();
  const copy=peekEventsCached();
  return Response.json(
   {application:'meets 2',status:'ok',database:'connected',...(copy?{events:copy.total}:{})},
   {headers:{'Cache-Control':'no-store'}}
  );
 } catch(error) {
  console.error(JSON.stringify({
   event:'health_check_failed',
   level:'error',
   message:String(error?.message||'Catalogue health check failed').replace(/[\r\n\t]+/g,' ').slice(0,300),
   deployment:process.env.VERCEL_GIT_COMMIT_SHA||null
  }));
  return Response.json(
   {application:'meets 2',status:'degraded',database:'unavailable'},
   {status:503,headers:{'Cache-Control':'no-store'}}
  );
 }
}
