// The event as the event page hands it to its client components (EventCardMedia,
// EventPicture, OnlineJoin, EventVenueFavorite, EventQuickActions). React writes a client
// component's props into the page (its RSC payload, also inlined in the HTML), so a field
// there that no client component reads still makes Vercel store the page again when it
// changes. updated_at changes whenever a writer touches the row, without any change a
// visitor could see. Server components keep the whole record.
// tests/client-event.test.js checks that the client components never read these fields.
export const SERVER_EVENT_FIELDS=Object.freeze([
 'updated_at','timezone','schedule_type','time_type','record_type','currency',
 'alternative_address','location_note','competition_key','competition_season','source_match_id'
]);
const HIDDEN=new Set(SERVER_EVENT_FIELDS);

export function clientEvent(event){
 if(!event||typeof event!=='object')return event;
 const out={};
 for(const [key,value] of Object.entries(event))if(!HIDDEN.has(key))out[key]=value;
 return out;
}
