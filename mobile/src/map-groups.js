import {cardLocation} from '../../lib/discovery-card.js';
import {strongestTone} from './map-tone.js';

// Longitude degrees are about 0.545 as long as latitude degrees at 57° north.
const LON=.545;

// Pins that would lie on top of each other become one. `gap` is the least distance between
// two pins, in degrees of latitude. Events at one place are joined first, then the largest
// pins take in those closer than `gap`, until no two pins are that close.
export function mapGroups(events,today,gap){
 // Each pin keeps the order of the list it was given.
 const places=new Map(),rank=new Map(events.map((e,i)=>[e,i]));
 for(const e of events){
  const lat=Number(e.latitude),lon=Number(e.longitude),key=lat.toFixed(4)+':'+lon.toFixed(4);
  if(!places.has(key))places.set(key,{key,lat,lon,events:[]});
  places.get(key).events.push(e);
 }
 let groups=[...places.values()],merged=true;
 while(merged){
  merged=false;
  const kept=[];
  for(const g of groups.sort((a,b)=>b.events.length-a.events.length||a.key.localeCompare(b.key))){
   const near=kept.find(k=>Math.hypot(k.lat-g.lat,(k.lon-g.lon)*LON)<gap);
   if(!near){kept.push({...g});continue;}
   const n=near.events.length,m=g.events.length;
   near.lat=(near.lat*n+g.lat*m)/(n+m);near.lon=(near.lon*n+g.lon*m)/(n+m);
   near.events=[...near.events,...g.events];near.spread=true;merged=true;
  }
  groups=kept;
 }
 return groups.map(g=>{
  const names=new Set(g.events.map(cardLocation)),towns=[...new Set(g.events.map(e=>e.settlement||e.municipality).filter(Boolean))];
  return {...g,spread:Boolean(g.spread),tone:strongestTone(g.events,today),
   events:[...g.events].sort((a,b)=>rank.get(a)-rank.get(b)),
   title:names.size===1?[...names][0]:towns.slice(0,2).join(', ')+(towns.length>2?' un citur':'')};
 }).sort((a,b)=>a.events.length-b.events.length);
}
