import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {AppState,Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {decodeCatalog} from '../../lib/catalog-wire.js';
import {rigaClockMinutes,rigaTodayIso} from '../../lib/event-date.js';
import {parseLocationChoice,serializeLocationChoice} from '../../lib/location-choice.js';
import {addDays} from '../../lib/map-nearby.js';
import snapshot from '../data/snapshot.json';

export const SITE='https://meets.lv';
const SAVED_KEY='meets_saved_v1',PLACE_KEY='meets_place_v1',CACHE_KEY='meets_week_v1';
// How long the bundled events stay useful: they reach two weeks past the day they were read.
const SNAPSHOT_DAYS=7;

const Store=createContext(null);
export const useStore=()=>useContext(Store);

async function getJson(path){
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),20000);
 try{
  const response=await fetch(SITE+path,{signal:abort.signal,headers:{Accept:'application/json'}});
  if(!response.ok)throw new Error('HTTP '+response.status);
  return await response.json();
 }finally{clearTimeout(timer);}
}
async function readStored(key){try{return JSON.parse(await AsyncStorage.getItem(key));}catch{return null;}}
const keep=(key,value)=>AsyncStorage.setItem(key,typeof value==='string'?value:JSON.stringify(value)).catch(()=>{});

const bundled=()=>({...decodeCatalog(snapshot),source:'demo'});

export function StoreProvider({children}){
 const [catalog,setCatalog]=useState(null),[loading,setLoading]=useState(true);
 const [saved,setSaved]=useState({}),[choice,setChoiceState]=useState(null),[now,setNow]=useState(()=>new Date());
 const running=useRef(false);

 // The coming week first (the site's own ?window=8, about a fifth of the list), then every
 // event. Without a connection: the last week kept on this phone, else the bundled demo data.
 // The web demo has no access to other sites, so it always shows the bundled data.
 const load=useCallback(async()=>{
  if(running.current)return;
  running.current=true;setLoading(true);
  try{
   if(Platform.OS==='web'){setCatalog(bundled());return;}
   let week=null;
   try{
    const payload=await getJson('/api/events?window=8');
    week=decodeCatalog(payload);
    if(!week)throw new Error('Unknown catalogue form');
    setCatalog(old=>old?.source==='live'?old:{...week,source:'live'});
    keep(CACHE_KEY,payload);
   }catch{
    const kept=decodeCatalog(await readStored(CACHE_KEY));
    setCatalog(old=>old||(kept?{...kept,source:'saved'}:bundled()));
   }
   if(week)try{
    const all=decodeCatalog(await getJson('/api/events'));
    if(all)setCatalog({...all,source:'live'});
   }catch{/* the week already shown stays */}
  }finally{running.current=false;setLoading(false);}
 },[]);

 useEffect(()=>{
  load();
  readStored(SAVED_KEY).then(value=>{if(value&&typeof value==='object')setSaved(old=>({...value,...old}));});
  AsyncStorage.getItem(PLACE_KEY).then(value=>{if(value)setChoiceState(parseLocationChoice(value));}).catch(()=>{});
  const timer=setInterval(()=>setNow(new Date()),60000);
  const watch=AppState.addEventListener('change',state=>{if(state==='active')setNow(new Date());});
  return()=>{clearInterval(timer);watch.remove();};
 },[load]);

 const setChoice=useCallback(next=>{setChoiceState(next);
  if(next){const value=serializeLocationChoice(next);keep(PLACE_KEY,value);}else AsyncStorage.removeItem(PLACE_KEY).catch(()=>{});},[]);
 const toggleSaved=useCallback(event=>setSaved(old=>{
  const next={...old},id=String(event.id);
  if(next[id])delete next[id];else next[id]=event;
  keep(SAVED_KEY,next);
  return next;
 }),[]);

 // Demo data that is more than a week old is shown as on the day it was read.
 const real=rigaTodayIso(now),read=String(catalog?.fetchedAt||'').slice(0,10);
 const frozen=catalog?.source==='demo'&&Boolean(read)&&real>addDays(read,SNAPSHOT_DAYS);
 const today=frozen?read:real;
 const clock=frozen?0:rigaClockMinutes(now);
 const events=catalog?.events||null;
 const byId=useMemo(()=>new Map((events||[]).map(e=>[String(e.id),e])),[events]);

 const value=useMemo(()=>({events,byId,source:catalog?.source||'',fetchedDay:read,loading,reload:load,today,clock,choice,setChoice,saved,toggleSaved}),
  [events,byId,catalog?.source,read,loading,load,today,clock,choice,setChoice,saved,toggleSaved]);
 return <Store.Provider value={value}>{children}</Store.Provider>;
}

// The full record of one event (the list cuts long descriptions).
export async function fetchFullEvent(id){
 if(Platform.OS==='web')return null;
 return (await getJson('/api/events/'+encodeURIComponent(id)))?.event||null;
}
