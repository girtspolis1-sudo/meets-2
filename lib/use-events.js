'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {decodeCatalog} from './catalog-wire.js';
const REFRESH_MS=5*60*1000;
// A failed load (the server could not read the catalogue in time) is tried again
// after a few seconds, twice, before the page shows the error and waits for the
// visitor or the next five-minute refresh.
const RETRY_MS=[3000,10000];
// The last catalogue stays in memory across client navigation, so moving
// between pages shows events at once instead of reloading them every time.
const cache={};
// The public catalogue is also kept in the browser, so a returning visitor sees
// the map at once while the fresh copy loads in the background.
// It is stored as the very text the server sent (the compact list form in
// lib/catalog-wire.js), so saving it costs no second JSON.stringify.
const STORED_KEY='meets_catalog_v3',STORED_AT_KEY='meets_catalog_v3_at',OLD_KEYS=['meets_catalog_v1','meets_catalog_v2'],STORED_MAX_AGE=6*60*60*1000;
function readStored(){
 try{
  for(const old of OLD_KEYS)localStorage.removeItem(old);
  const at=Number(localStorage.getItem(STORED_AT_KEY));
  if(!at||Date.now()-at>=STORED_MAX_AGE)return null;
  const text=localStorage.getItem(STORED_KEY);
  const data=text?decodeCatalog(JSON.parse(text)):null;
  return data?{data,at,etag:''}:null;
 }
 catch{return null;}
}
// Saving a few megabytes blocks the page for a moment, so it waits until the
// browser is idle, and happens only when the catalogue really changed.
function writeStored(text,at){
 const save=()=>{try{localStorage.setItem(STORED_KEY,text);localStorage.setItem(STORED_AT_KEY,String(at));}catch{try{localStorage.removeItem(STORED_KEY);localStorage.removeItem(STORED_AT_KEY);}catch{}/* Full or disabled storage: memory cache only. */}};
 if(typeof window!=='undefined'&&window.requestIdleCallback)window.requestIdleCallback(save,{timeout:5000});else setTimeout(save,1500);
}
function writeStoredAt(at){try{if(localStorage.getItem(STORED_KEY))localStorage.setItem(STORED_AT_KEY,String(at));}catch{}}
// days (the home page: HOME_WINDOW_DAYS in lib/catalog-wire.js): only the coming days'
// part of the catalogue (/api/events?window=8). The whole catalogue, when it is already
// in memory or in the browser, stands in for it: it holds the same events and more.
// The part is never stored as the whole catalogue.
export function useEvents({includePending=false,days=0}={}) {
 const key=includePending?'pending':days?'window'+days:'public';
 const whole=()=>days?cache.public:null;
 const [data,setData]=useState(()=>(cache[key]||whole())?.data||null),[loading,setLoading]=useState(()=>!(cache[key]||whole())),[error,setError]=useState('');
 const active=useRef(null),retries=useRef(0),retryTimer=useRef(null);
 const refresh=useCallback(async()=>{
  clearTimeout(retryTimer.current);
  active.current?.abort();const controller=new AbortController();active.current=controller;
  // Background refreshes keep showing the current events instead of a loading state.
  if(!cache[key]&&!whole())setLoading(true);setError('');
  let retrying=false;
  try {
   const url=includePending?'/api/events?includePending=1':days?'/api/events?window='+days:'/api/events';
   // "no-cache" asks the server every time but lets it answer "not changed" (304)
   // from the catalogue's ETag, so an unchanged catalogue is not downloaded again.
   const response=await fetch(url,{cache:'no-cache',signal:controller.signal});
   if(!response.ok)throw new Error('Pasākumus pašlaik neizdevās ielādēt. Mēģini vēlreiz.');
   const etag=response.headers.get('etag')||'';
   const now=Date.now();
   // Same catalogue as the one on screen: keep it, so nothing on the page is redrawn.
   if(etag&&cache[key]?.etag===etag){cache[key].at=now;if(key==='public')writeStoredAt(now);return;}
   const text=await response.text();const result=decodeCatalog(JSON.parse(text));
   if(!result)throw new Error('Pasākumus pašlaik neizdevās ielādēt. Mēģini vēlreiz.');
   // The same version as on screen (for the part: the whole catalogue may be on screen) stays.
   const shown=cache[key]?.data||whole()?.data;
   const same=shown?.fetchedAt&&shown.fetchedAt===result.fetchedAt;
   cache[key]={data:same?shown:result,at:now,etag};
   if(key==='public')same?writeStoredAt(now):writeStored(text,now);
   retries.current=0;
   if(!controller.signal.aborted&&!same)setData(result);
  }catch(e){
   if(controller.signal.aborted)return;
   // Still loading while a retry is due, so the page does not say "0 events" meanwhile.
   const wait=RETRY_MS[retries.current];
   if(wait!==undefined){retries.current++;retrying=true;retryTimer.current=setTimeout(()=>refresh(),wait);return;}
   retries.current=0;
   setError('Pasākumus pašlaik neizdevās ielādēt. Mēģini vēlreiz.');
  }
  finally{if(!controller.signal.aborted&&!retrying)setLoading(false);}
 },[includePending,key]);
 // The catalogue changes a few times a day: refresh every 5 minutes while visible,
 // and once when a tab that has been hidden longer than that becomes visible again.
 const loadedAt=useRef(cache[key]?.at||0);
 useEffect(()=>{
  if(!includePending&&!cache[key]&&!whole()){
   // The whole catalogue kept in the browser; for the part it stands in until the part comes.
   const stored=readStored();
   if(stored){cache[days?'public':key]=stored;setData(stored.data);setLoading(false);}
  }
  const reload=()=>{loadedAt.current=Date.now();refresh();};
  const stale=()=>Date.now()-loadedAt.current>=REFRESH_MS;
  const onVisible=()=>{if(document.visibilityState==='visible'&&stale())reload();};
  if(stale())reload();
  const timer=setInterval(()=>{if(document.visibilityState==='visible')reload();},REFRESH_MS);
  document.addEventListener('visibilitychange',onVisible);
  return()=>{clearInterval(timer);clearTimeout(retryTimer.current);document.removeEventListener('visibilitychange',onVisible);active.current?.abort();};
 },[refresh]);
 return {data,loading,error,refresh};
}
