'use client';
import {useEffect,useRef,useState} from 'react';
import {loadLeaflet} from '../../../lib/leaflet-runtime.js';

export default function PublicVenueMap({latitude,longitude,name}){
 const ref=useRef(null),[failed,setFailed]=useState(false);
 const lat=Number(latitude),lon=Number(longitude),valid=Number.isFinite(lat)&&Number.isFinite(lon)&&lat>=-90&&lat<=90&&lon>=-180&&lon<=180;
 useEffect(()=>{if(!valid)return;let disposed=false,map,sizes;(async()=>{try{
  const L=await loadLeaflet();if(disposed||!ref.current)return;
  map=L.map(ref.current,{scrollWheelZoom:false}).setView([lat,lon],15);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(map);
  L.circleMarker([lat,lon],{radius:9,color:'#fff',weight:3,fillColor:'#c33e4b',fillOpacity:1}).addTo(map).bindTooltip(name||'Norises vieta');
  requestAnimationFrame(()=>map?.invalidateSize());
  // In a closed tab the map has no size; it is laid out when the tab opens.
  let wide=ref.current.clientWidth>0;
  sizes=new ResizeObserver(([entry])=>{const now=entry.contentRect.width>0;if(now&&!wide){map.invalidateSize({pan:false});map.setView([lat,lon],15,{animate:false});}wide=now;});
  sizes.observe(ref.current);
 }catch{if(!disposed)setFailed(true);}})();return()=>{disposed=true;sizes?.disconnect();map?.remove();};},[valid,lat,lon,name]);
 if(!valid)return null;
 return <div className="public-venue-map-wrap"><div ref={ref} className="public-venue-map" aria-label={'Karte: '+(name||'norises vieta')}/>{failed&&<p className="meets-muted">Karti pašlaik neizdevās ielādēt.</p>}</div>;
}
