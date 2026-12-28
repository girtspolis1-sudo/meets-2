// Google Analytics 4 for meets.lv, only with the visitor's consent.
// Nothing is loaded and nothing is sent to Google until "Pieņemt" is chosen;
// preview and local addresses never load it. No personal data in events.
import {isEmbedPath} from './nav-sections.js';
import {demoActive} from './demo/state.js';

export const GA_ID='G-35QTLEMNLP';
export const CONSENT_KEY='meets_analytics_consent_v1';
export const CONSENT_EVENT='meets-consent-open';
const HOSTS=new Set(['meets.lv','www.meets.lv']);

export function analyticsHost(host){return HOSTS.has(String(host||'').toLowerCase());}
// Pages that are never measured: the admin area and what other websites show in an iframe.
export function trackedPath(path){return !String(path||'').startsWith('/admin')&&!isEmbedPath(path);}

export function readConsent(){
 try{const value=localStorage.getItem(CONSENT_KEY);return value==='granted'||value==='denied'?value:'';}catch{return '';}
}
export function saveConsent(value){
 try{localStorage.setItem(CONSENT_KEY,value);}catch{}
}

// Event parameters: short text and numbers only; e-mail-like values are dropped.
const EMAIL=/[^\s@]+@[^\s@]+\.[^\s@]+/;
export function cleanParams(params={}){
 const out={};
 for(const [key,value] of Object.entries(params||{})){
  if(value===undefined||value===null||value==='')continue;
  if(typeof value==='number'||typeof value==='boolean'){out[key]=value;continue;}
  const text=String(value).slice(0,100);
  if(EMAIL.test(text))continue;
  out[key]=text;
 }
 return out;
}

// Share links are private: their token never goes to Google, and only a few
// harmless query parameters are kept.
// A tournament's token opens the tournament; the court secretary's (/rezultati) also writes
// results. The sample tournament (/turniri/paraugs) is public and keeps its address.
const TOKEN_PATH=/^\/(ielugums|sludinajums|saraksts|rezultati|turniri(?!\/paraugs(?:[/?#]|$)))\/[^/?#]+/;
const KEEP_PARAMS=['view','period','category'];
export function maskPath(path){return String(path||'').replace(TOKEN_PATH,'/$1/:token');}
export function pageLocation(href){
 let url;try{url=new URL(href);}catch{return '';}
 url.pathname=maskPath(url.pathname);
 const kept=new URLSearchParams();
 for(const key of KEEP_PARAMS)if(url.searchParams.get(key))kept.set(key,url.searchParams.get(key));
 url.search=kept.toString();url.hash='';
 return url.toString();
}
// The page the visitor came from. Google reads document.referrer by itself, and a full page
// load from one of our token pages would hand it the token, so ours is sent masked instead.
// Other websites' addresses stay as the browser gives them.
export function pageReferrer(referrer){
 let url;try{url=new URL(referrer);}catch{return '';}
 return analyticsHost(url.hostname)?pageLocation(referrer):String(referrer);
}
// Titles of shared pages name a private event or a tournament, so they are replaced.
const SHARED_TITLES={ielugums:'Kopīgots pasākums',sludinajums:'Sludinājums drukai',saraksts:'Kopīgots saraksts',turniri:'Turnīrs',rezultati:'Rezultātu ievade'};
export function pageTitle(path,title){
 const m=String(path||'').match(TOKEN_PATH);
 if(!m)return String(title||'').slice(0,100);
 return SHARED_TITLES[m[1]];
}

// Sends one event when analytics is on; events sent before the script is
// ready wait in a short queue.
export function track(name,params){
 if(typeof window==='undefined'||readConsent()!=='granted')return;
 // What is tried in the test account is not an organizer's step.
 try{if(demoActive(window.localStorage))return;}catch{}
 const clean=cleanParams(params);
 if(typeof window.gtag==='function')window.gtag('event',name,clean);
 else (window.__meetsAnalyticsQueue=window.__meetsAnalyticsQueue||[]).push([name,clean]);
}

// The steps of organizers and tournament makers, from the door page to the published
// tournament (claude/prompt_durvis.md). Each step has its parameters and their allowed
// values written here, and nothing else is ever sent: no names, tokens or typed text.
export const DOORS=['turniri','rikotajiem','vietam'];
export const STEPS={
 door_open:{door:DOORS},
 door_start:{door:DOORS,action:['create','sample','search','add_event','demo','demo_trainings']},
 venue_search:{found:[true,false]},
 tournament_save:{first:[true,false]},
 tournament_publish:{},
 org_create:{from:['profile','event','tournament','claim','venue']},
 claim_submit:{}
};
export function stepParams(name,params={}){
 const out={};
 for(const [key,allowed] of Object.entries(STEPS[name]||{}))if(allowed.includes(params?.[key]))out[key]=params[key];
 return out;
}
export function trackStep(name,params){
 if(Object.hasOwn(STEPS,name))track(name,stepParams(name,params));
}
