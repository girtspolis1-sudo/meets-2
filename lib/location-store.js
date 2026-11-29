'use client';
// The visitor's place in the browser, shared by the home page, the catalogue and
// the map (lib/location-choice.js has the rules). Kept in localStorage under the
// key the map has always used, so a place chosen before still holds.
import {useMemo,useSyncExternalStore} from 'react';
import {LOCATION_CHOICE_KEY,LOCATION_RECENT_KEY,parseLocationChoice,pushRecent,serializeLocationChoice} from './location-choice.js';

const CHANGED='meets-location-changed';

function readRaw(key){try{return localStorage.getItem(key)||'';}catch{return '';}}
function subscribe(callback){
 window.addEventListener(CHANGED,callback);
 window.addEventListener('storage',callback);
 return()=>{window.removeEventListener(CHANGED,callback);window.removeEventListener('storage',callback);};
}

export function readLocationChoice(){return parseLocationChoice(readRaw(LOCATION_CHOICE_KEY));}
export function readRecentPlaces(){
 try{const list=JSON.parse(readRaw(LOCATION_RECENT_KEY)||'[]');return pushRecent(list,null);}catch{return [];}
}

// Stores the choice (null forgets it) and adds it to the recent places.
export function saveLocationChoice(choice){
 try{
  const text=serializeLocationChoice(choice);
  if(text)localStorage.setItem(LOCATION_CHOICE_KEY,text);else localStorage.removeItem(LOCATION_CHOICE_KEY);
  if(choice)localStorage.setItem(LOCATION_RECENT_KEY,JSON.stringify(pushRecent(readRecentPlaces(),choice)));
 }catch{/* Storage can be disabled: the choice then lasts for this page only. */}
 window.dispatchEvent(new Event(CHANGED));
}

// choice: undefined while unknown (server render, hydration), null when nothing is chosen yet.
export function useLocationChoice(){
 const raw=useSyncExternalStore(subscribe,()=>readRaw(LOCATION_CHOICE_KEY),()=>null);
 const recentRaw=useSyncExternalStore(subscribe,()=>readRaw(LOCATION_RECENT_KEY),()=>null);
 const choice=useMemo(()=>raw===null?undefined:parseLocationChoice(raw),[raw]);
 const recent=useMemo(()=>{
  if(!recentRaw)return [];
  try{return pushRecent(JSON.parse(recentRaw),null);}catch{return [];}
 },[recentRaw]);
 return {choice,recent,setChoice:saveLocationChoice};
}
