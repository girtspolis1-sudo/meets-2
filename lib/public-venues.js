import 'server-only';
import {coverUrl} from './cover-fit.js';
import {hasEntries,readSchedule} from './venue-schedule.js';
const UUID=/^[a-f\d]{8}-([a-f\d]{4}-){3}[a-f\d]{12}$/i;
export const validVenueId=value=>typeof value==='string'&&UUID.test(value);
export async function publicVenue(id){
 if(!validVenueId(id))return null;
 const base=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!base||!key)throw Error('Venue catalogue configuration missing');
 const response=await fetch(base+'/rest/v1/rpc/meets_public_venue',{
  method:'POST',headers:{apikey:key,'Content-Type':'application/json'},
  body:JSON.stringify({p_id:id}),cache:'no-store',signal:AbortSignal.timeout(15000)
 });
 if(!response.ok)throw Error('Venue information unavailable');
 const value=await response.json();
 if(!value||!value.id)return null;
 return {...value,events:(Array.isArray(value.events)?value.events:[]).map(e=>{
  return {...e,image_url:coverUrl(base,e.cover_image_path)||null};
 })};
}
// The published class schedule of a venue ("Nodarbību grafiks"), or null: none, an empty
// one, or the database could not answer. The venue page works without it.
export async function publicVenueSchedule(id){
 const base=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!validVenueId(id)||!base||!key)return null;
 try{
  const response=await fetch(base+'/rest/v1/rpc/meets_public_venue_schedule',{
   method:'POST',headers:{apikey:key,'Content-Type':'application/json'},
   body:JSON.stringify({p_id:id}),cache:'no-store',signal:AbortSignal.timeout(8000)
  });
  if(!response.ok)throw Error('status '+response.status);
  const schedule=readSchedule(await response.json());
  return hasEntries(schedule)?schedule:null;
 }catch(error){
  console.error('venue_schedule_failed',{message:error?.message});
  return null;
 }
}
