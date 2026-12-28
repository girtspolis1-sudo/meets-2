'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {HOME_WINDOW_DAYS,decodeCatalog,mergeCatalogs} from './catalog-wire.js';
const REFRESH_MS=5*60*1000;
// A failed load (the server could not read the catalogue in time) is tried again
// after a few seconds, twice, before the page shows the error and waits for the
// visitor or the next five-minute refresh.
const RETRY_MS=[3000,10000];
const FAILED='Pasākumus pašlaik neizdevās ielādēt. Mēģini vēlreiz.';
// The public list is two files: Latvia, and the events abroad, which are read only by pages
// that need them (lib/abroad.js, lib/catalog-area.js). The home page has a part of its own:
// the coming days of both (/api/events?window=8).
const LATVIA={key:'lv',url:'/api/events?area=lv',stored:'meets_catalog_lv_v1'};
const ABROAD={key:'abroad',url:'/api/events?area=abroad',stored:'meets_catalog_abroad_v1'};
const WINDOW={key:'window'+HOME_WINDOW_DAYS,url:'/api/events?window='+HOME_WINDOW_DAYS,stored:''};
// The last copies stay in memory across client navigation, so moving
// between pages shows events at once instead of reloading them every time.
const cache={};
// They are also kept in the browser, so a returning visitor sees
// the map at once while the fresh copy loads in the background.
// Each is stored as the very text the server sent (the compact list form in
// lib/catalog-wire.js), so saving it costs no second JSON.stringify.
const OLD_KEYS=['meets_catalog_v1','meets_catalog_v2','meets_catalog_v3','meets_catalog_v3_at'],STORED_MAX_AGE=6*60*60*1000;
const atKey=file=>file.stored+'_at';
function readStored(file){
 try{
  for(const old of OLD_KEYS)localStorage.removeItem(old);
  const at=Number(localStorage.getItem(atKey(file)));
  if(!at||Date.now()-at>=STORED_MAX_AGE)return null;
  const text=localStorage.getItem(file.stored);
  const data=text?decodeCatalog(JSON.parse(text)):null;
  return data?{data,at,etag:''}:null;
 }
 catch{return null;}
}
// Saving a few megabytes blocks the page for a moment, so it waits until the
// browser is idle, and happens only when the catalogue really changed.
function writeStored(file,text,at){
 const save=()=>{try{localStorage.setItem(file.stored,text);localStorage.setItem(atKey(file),String(at));}catch{try{localStorage.removeItem(file.stored);localStorage.removeItem(atKey(file));}catch{}/* Full or disabled storage: memory cache only. */}};
 if(typeof window!=='undefined'&&window.requestIdleCallback)window.requestIdleCallback(save,{timeout:5000});else setTimeout(save,1500);
}
function writeStoredAt(file,at){try{if(localStorage.getItem(file.stored))localStorage.setItem(atKey(file),String(at));}catch{}}
// Both files as one list: made once for each pair of copies.
let merged={};
function wholeOf(latvia,abroad){
 if(!latvia||!abroad)return null;
 if(merged.latvia!==latvia||merged.abroad!==abroad)merged={latvia,abroad,data:mergeCatalogs(latvia,abroad)};
 return merged.data;
}
// For the home page's part: both files, when they are already in memory, hold the same events and more.
const standIn=file=>file===WINDOW?wholeOf(cache.lv?.data,cache.abroad?.data):null;
const shownOf=file=>cache[file.key]?.data||standIn(file);

// One file, kept fresh while it is enabled.
function useEventFile(file,enabled){
 const [data,setData]=useState(()=>shownOf(file)),[loading,setLoading]=useState(()=>!shownOf(file)),[error,setError]=useState('');
 const active=useRef(null),retries=useRef(0),retryTimer=useRef(null);
 const refresh=useCallback(async()=>{
  clearTimeout(retryTimer.current);
  active.current?.abort();const controller=new AbortController();active.current=controller;
  // Background refreshes keep showing the current events instead of a loading state.
  if(!shownOf(file))setLoading(true);setError('');
  let retrying=false;
  try {
   // "no-cache" asks the server every time but lets it answer "not changed" (304)
   // from the catalogue's ETag, so an unchanged catalogue is not downloaded again.
   const response=await fetch(file.url,{cache:'no-cache',signal:controller.signal});
   if(!response.ok)throw new Error(FAILED);
   const etag=response.headers.get('etag')||'';
   const now=Date.now();
   // Same catalogue as the one on screen: keep it, so nothing on the page is redrawn.
   if(etag&&cache[file.key]?.etag===etag){cache[file.key].at=now;if(file.stored)writeStoredAt(file,now);return;}
   const text=await response.text();const result=decodeCatalog(JSON.parse(text));
   if(!result)throw new Error(FAILED);
   // The same version as on screen (for the part: the whole catalogue may be on screen) stays.
   const shown=shownOf(file);
   const same=shown?.fetchedAt&&shown.fetchedAt===result.fetchedAt;
   cache[file.key]={data:same?shown:result,at:now,etag};
   if(file.stored)same?writeStoredAt(file,now):writeStored(file,text,now);
   retries.current=0;
   if(!controller.signal.aborted&&!same)setData(result);
  }catch(e){
   if(controller.signal.aborted)return;
   // Still loading while a retry is due, so the page does not say "0 events" meanwhile.
   const wait=RETRY_MS[retries.current];
   if(wait!==undefined){retries.current++;retrying=true;retryTimer.current=setTimeout(()=>refresh(),wait);return;}
   retries.current=0;
   setError(FAILED);
  }
  finally{if(!controller.signal.aborted&&!retrying)setLoading(false);}
 },[file]);
 // The catalogue changes a few times a day: refresh every 5 minutes while visible,
 // and once when a tab that has been hidden longer than that becomes visible again.
 // A copy the browser kept (no etag) is shown, but read again at once.
 const freshAt=()=>cache[file.key]?.etag?cache[file.key].at:0;
 const loadedAt=useRef(0);
 useEffect(()=>{
  if(!enabled)return;
  // Another page may have read it, or the browser kept it.
  if(!shownOf(file))for(const f of file===WINDOW?[LATVIA,ABROAD]:[file]){const stored=cache[f.key]?null:readStored(f);if(stored)cache[f.key]=stored;}
  const known=shownOf(file);
  if(known){setData(known);setLoading(false);}
  loadedAt.current=freshAt();
  const reload=()=>{loadedAt.current=Date.now();refresh();};
  const stale=()=>Date.now()-loadedAt.current>=REFRESH_MS;
  const onVisible=()=>{if(document.visibilityState==='visible'&&stale())reload();};
  if(stale())reload();
  const timer=setInterval(()=>{if(document.visibilityState==='visible')reload();},REFRESH_MS);
  document.addEventListener('visibilitychange',onVisible);
  return()=>{clearInterval(timer);clearTimeout(retryTimer.current);document.removeEventListener('visibilitychange',onVisible);active.current?.abort();};
 },[refresh,enabled]);
 return {data:enabled?data:null,loading:enabled&&loading,error:enabled?error:'',refresh};
}

// days (the home page: HOME_WINDOW_DAYS in lib/catalog-wire.js): only the coming days'
// part of the catalogue, all countries.
// abroad: Estonia and Lithuania too. Latvia is shown at once, the rest joins it when it comes;
// until then `loading` is true. data.abroad says where the events abroad are (lib/abroad.js).
export function useEvents({days=0,abroad=false}={}) {
 const main=useEventFile(days?WINDOW:LATVIA,true),more=useEventFile(ABROAD,abroad&&!days);
 const data=useMemo(()=>more.data?wholeOf(main.data,more.data):main.data,[main.data,more.data]);
 const refreshMain=main.refresh,refreshMore=more.refresh,both=abroad&&!days;
 const refresh=useCallback(()=>{refreshMain();if(both)refreshMore();},[refreshMain,refreshMore,both]);
 return {data,loading:main.loading||more.loading,error:main.error||more.error,refresh};
}
