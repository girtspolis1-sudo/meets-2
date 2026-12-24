// The English pages (/en) and the Latvian pages they stand for. Pure; the header, the phone
// menu, metadata, the sitemap and next.config.mjs all read the addresses from here.
// Tests: tests/en.test.js.
import {eventPath,isUuid,municipalitySlug,parseEventParam} from '../seo.js';

// address → [the municipality in the catalogue, the town's name on the English pages]
export const EN_PLACES={
 riga:['Rīgas valstspilsēta','Rīga'],
 jurmala:['Jūrmalas valstspilsēta','Jūrmala'],
 liepaja:['Liepājas valstspilsēta','Liepāja'],
 ventspils:['Ventspils valstspilsēta','Ventspils'],
 jelgava:['Jelgavas valstspilsēta','Jelgava'],
 daugavpils:['Daugavpils valstspilsēta','Daugavpils'],
 rezekne:['Rēzeknes valstspilsēta','Rēzekne'],
 valmiera:['Valmieras novads','Valmiera'],
 cesis:['Cēsu novads','Cēsis'],
 sigulda:['Siguldas novads','Sigulda'],
 kuldiga:['Kuldīgas novads','Kuldīga']
};
// Only these addresses reach the cached route (next.config.mjs), so /en/anything-else is a
// plain 404 and never a stored page.
export const EN_PLACE_PATTERN=Object.keys(EN_PLACES).join('|');

const BY_LV_SLUG=new Map(Object.entries(EN_PLACES).map(([slug,[name]])=>[municipalitySlug(name),slug]));
const parts=path=>String(path||'/').split(/[?#]/)[0].split('/').filter(Boolean);
const own=(object,key)=>Object.hasOwn(object,key);

export function isEnPath(path){return parts(path)[0]==='en';}

// The English page of a Latvian one; the English start page when there is none.
// A static page is rendered under its inner address (/pasakumi/novads/riga), the browser
// sees the public one (/pasakumi/riga): both give the same answer.
export function enPath(path){
 let p=parts(path);
 if(p[0]!=='pasakumi')return '/en';
 if(p[1]==='novads')p=[p[0],...p.slice(2)];
 const place=BY_LV_SLUG.get(p[1]);
 if(place)return '/en/'+place;
 if(p.length===2){
  let kind='';try{kind=parseEventParam(p[1]).kind;}catch{}
  if(kind==='uuid'||kind==='key')return '/en/events/'+p[1];
 }
 return '/en';
}

// The Latvian page of an English one; the start page when there is none.
export function lvPath(path){
 let p=parts(path);
 if(p[0]!=='en')return '/';
 if(p[1]==='places')p=[p[0],...p.slice(2)];
 if(p.length===2&&p[1]==='weekend')return '/pasakumi?period=weekend';
 if(p.length===2&&own(EN_PLACES,p[1]))return '/pasakumi/'+municipalitySlug(EN_PLACES[p[1]][0]);
 if(p.length===3&&p[1]==='events')return '/pasakumi/'+p[2];
 return '/';
}

// hreflang for a page that exists in both languages; null for every other page. Event pages
// have none: the English one is only a translated frame and stays out of search.
export function languageAlternates(path){
 const p=parts(path);
 let lv='',en='';
 if(!p.length||p.length===1&&p[0]==='en'){lv='/';en='/en';}
 else if(p.length===2&&p[0]==='pasakumi'&&BY_LV_SLUG.has(p[1])){lv='/pasakumi/'+p[1];en='/en/'+BY_LV_SLUG.get(p[1]);}
 else if(p.length===2&&p[0]==='en'&&own(EN_PLACES,p[1])){en='/en/'+p[1];lv=lvPath(en);}
 return lv?{lv,en,'x-default':lv}:null;
}

// "/en/events/<slug>-<8 characters>": the same key as the Latvian address.
export function enEventPath(event){
 return isUuid(event?.id)?eventPath(event).replace(/^\/pasakumi\//,'/en/events/'):'/en';
}
