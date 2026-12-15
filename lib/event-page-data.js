import 'server-only';
import {peekEventsCached,readEventNeighbours,readEventsCached,readSiteIndex} from './events-server.js';
import {eventMoreLinks,relatedEvents,teamGames} from './event-listings.js';
import {eventGroup} from './home-category-filters.js';

// What an event page lists besides the event: other events that day, the teams' games,
// links to its listing pages and whether its league has a page. From the catalogue copy
// when this server holds one. Without one (a new instance, often under a crawler), from the
// rows the event was read with (findEventForPage: same municipality that day, the teams'
// games) and the site's indexable pages (/api/site-index). The same pure functions pick
// from them, so the page is the same; when the rows cannot be enough, the catalogue is read.

// An ended event's page reads its municipality's first events: a few, then more when those
// are not enough, then the catalogue.
const NEIGHBOURS=[40,400];

// Whether an ended event's related events from the first events of its municipality are
// the ones the whole catalogue gives: six of the event's interest are already there (six of
// any interest when it has none, or when it is a council sitting, which the list leaves out).
export function settled(event,related){
 const group=eventGroup(event);
 const same=group&&group!=='civic'?related.filter(e=>eventGroup(e)===group):related;
 return same.length>=6;
}

export function fromCatalogue(event,ended,all,today){
 return {
  related:relatedEvents(event,all,ended,today),
  more:eventMoreLinks(event,all,today),
  games:ended?[]:teamGames(event,all,today),
  hasLeague:Boolean(event.competition_name)&&all.some(e=>e.competition_name===event.competition_name)
 };
}

// From the page's own rows. Null when they cannot give the same answer as the catalogue.
export function fromRows(event,ended,{day=[],teams=[],town=null,townMore=false},index,today){
 if(!index)return null;
 let related;
 if(ended){
  if(!town)return null;
  related=relatedEvents(event,town,true,today);
  if(townMore&&!settled(event,related))return null;
 }else{
  related=relatedEvents(event,day,false,today);
 }
 return {
  related,
  more:eventMoreLinks(event,null,today,{indexable:(_params,path)=>index.listings.has(path)}),
  games:ended?[]:teamGames(event,teams,today),
  hasLeague:Boolean(event.competition_name)&&index.competitions.has(event.competition_name)
 };
}

export async function eventPageData({event,ended,context},today){
 if(context&&!peekEventsCached()){
  const index=await readSiteIndex();
  if(index&&!ended){
   const data=fromRows(event,false,context,index,today);
   if(data)return data;
  }
  for(const limit of index&&ended?NEIGHBOURS:[]){
   const near=await readEventNeighbours(event.municipality??null,limit);
   const data=near&&fromRows(event,true,{town:near.town,townMore:near.more},index,today);
   if(data)return data;
   if(!near)break;
  }
 }
 const {events}=await readEventsCached();
 return fromCatalogue(event,ended,events,today);
}
