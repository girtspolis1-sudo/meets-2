import {eventPath} from './seo.js';
// Stable, public event link: never include filters, GPS coordinates, or account details.
export function eventSharePath(event){
 return eventPath(event);
}
export function eventShareUrl(event,origin='https://meets.lv'){
 let base;
 try{base=new URL(origin);}catch{base=new URL('https://meets.lv');}
 return base.origin+eventSharePath(event);
}
// The fields the calendar, share and copy-link buttons of a list row read (EventListActions:
// icsContent, calendarDescription, eventPath). A row passes only these to the browser, not
// the whole event: on a listing page that is most of the page's RSC payload.
export const LIST_ACTION_FIELDS=['id','title','date_from','date_to','time_from','time_to','venue_name','address_raw','description','description_more','municipality','settlement'];
export function listActionEvent(event){
 const out={};
 for(const key of LIST_ACTION_FIELDS)if(event?.[key]!=null&&event[key]!=='')out[key]=event[key];
 return out;
}
export function eventShareTargets(event,url){
 const link=String(url||eventShareUrl(event));
 const text=String(event?.title||'meets.lv pasākums').trim().slice(0,200);
 const message=[text,link].filter(Boolean).join(' ');
 return {
  whatsapp:'https://wa.me/?text='+encodeURIComponent(message),
  messenger:'fb-messenger://share/?link='+encodeURIComponent(link),
  telegram:'https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent(text),
  facebook:'https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(link),
  x:'https://twitter.com/intent/tweet?url='+encodeURIComponent(link)+'&text='+encodeURIComponent(text)
 };
}
export function officialEventUrl(event){
 const link=(event?.sources||[]).find(source=>/^https?:\/\//i.test(source?.url||''))?.url;
 return link||null;
}

// The map centred on the event's place with a circle around it ("Kartē · 20 km
// apkārtnē"). Null for an event without a map point (online events too).
export const NEARBY_MAP_RADIUS=20;
export function nearbyMapPath(event,radius=NEARBY_MAP_RADIUS){
 const lat=Number(event?.latitude),lon=Number(event?.longitude);
 if(event?.latitude==null||event?.longitude==null||!Number.isFinite(lat)||!Number.isFinite(lon)||event?.attendance_mode==='online')return null;
 const params=new URLSearchParams({lat:lat.toFixed(5),lon:lon.toFixed(5),radius:String(radius)});
 return '/karte?'+params.toString();
}
