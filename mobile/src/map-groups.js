import {cardLocation} from '../../lib/discovery-card.js';
import {strongestTone} from './map-tone.js';

// Pins that would lie on top of each other become one: `cell` is the size of a grid cell in
// degrees of latitude (longitude is about half as long at 57° north).
export function mapGroups(events,today,cell){
 const cells=new Map();
 for(const e of events){
  const lat=Number(e.latitude),lon=Number(e.longitude);
  const key=Math.round(lat/cell)+':'+Math.round(lon/(cell*1.83));
  if(!cells.has(key))cells.set(key,{key,events:[],lat:0,lon:0});
  const g=cells.get(key);g.events.push(e);g.lat+=lat;g.lon+=lon;
 }
 return [...cells.values()].map(g=>{
  const n=g.events.length,places=new Set(g.events.map(cardLocation)),towns=new Set(g.events.map(e=>e.settlement||e.municipality).filter(Boolean));
  return {...g,lat:g.lat/n,lon:g.lon/n,tone:strongestTone(g.events,today),
   title:places.size===1?[...places][0]:towns.size===1?[...towns][0]:[...towns].slice(0,2).join(', ')+(towns.size>2?' un citur':'')};
 }).sort((a,b)=>a.events.length-b.events.length);
}
